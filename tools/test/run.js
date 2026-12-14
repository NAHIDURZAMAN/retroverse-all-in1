#!/usr/bin/env node
/* =========================================================
   Automated game tests in real browsers
   ---------------------------------------------------------
   For every games/<folder>/ that has a test file in
   tools/test/games/<folder>.test.js, this script:
     1. checks game.js for syntax errors,
     2. builds a test page: the game's own index.html plus
        common.js and the game's test file,
     3. opens it in headless Chrome, Firefox and Edge
        (whichever are installed) and collects the results.

   Usage:
     node tools/test/run.js                  all games, all browsers
     node tools/test/run.js snake pong       only games whose folder matches
     node tools/test/run.js --browser firefox
     node tools/test/run.js --verbose        print every PASS line too
   ========================================================= */

'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { createServer } = require('../serve');
const { findBrowser, RUNNERS } = require('./browsers');

const ROOT = path.resolve(__dirname, '..', '..');
const TESTS_DIR = path.join(__dirname, 'games');

// ---------- Command-line options ----------
const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const browserIndex = args.indexOf('--browser');
const onlyBrowser = browserIndex >= 0 ? args[browserIndex + 1] : null;
const filters = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--browser');

// ---------- Which games have tests ----------
const games = fs
  .readdirSync(TESTS_DIR)
  .filter((f) => f.endsWith('.test.js'))
  .map((f) => f.replace(/\.test\.js$/, ''))
  .filter((name) => fs.existsSync(path.join(ROOT, 'games', name, 'index.html')))
  .filter((name) => filters.length === 0 || filters.some((f) => name.includes(f)))
  .sort();

if (games.length === 0) {
  console.error('No matching games with tests found.');
  process.exit(1);
}

// ---------- 1. Syntax check ----------
let syntaxErrors = 0;
for (const name of games) {
  try {
    execFileSync(process.execPath, ['--check', path.join(ROOT, 'games', name, 'game.js')], { stdio: 'pipe' });
  } catch (e) {
    syntaxErrors++;
    console.error(`✗ ${name}/game.js has a syntax error:\n${e.stderr}`);
  }
}
if (syntaxErrors) process.exit(1);

// ---------- 2. Test pages ----------
// Captures errors so every test can check "no console errors"
const ERROR_CAPTURE = `<script>window.__errors=[];addEventListener('error',e=>__errors.push(e.message));` +
  `addEventListener('unhandledrejection',e=>__errors.push('Unhandled: '+e.reason));` +
  `const __ce=console.error;console.error=(...a)=>{__errors.push(a.join(' '));__ce(...a)};</script>`;

function buildTestPage(name) {
  let html = fs.readFileSync(path.join(ROOT, 'games', name, 'index.html'), 'utf8');
  if (!html.includes('<script src="game.js"></script>')) {
    throw new Error(`${name}/index.html must load the game with <script src="game.js"></script>`);
  }
  html = html.replace(/<head>/i, `<head><base href="/games/${name}/">${ERROR_CAPTURE}`);
  html = html.replace('<script src="game.js"></script>',
    `<script src="game.js"></script><script src="/tools/test/common.js"></script><script src="/tools/test/games/${name}.test.js"></script>`);
  return html;
}

// The local server answers /__test__/<game>.html with the test page
function extraRoute(req, res) {
  const match = /^\/__test__\/([\w-]+)\.html$/.exec(req.url.split('?')[0]);
  if (!match || !games.includes(match[1])) return false;
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(buildTestPage(match[1]));
  return true;
}

// ---------- 3. Run in each browser ----------
(async () => {
  const server = createServer({ root: ROOT, extraRoute });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const urls = games.map((g) => `${base}/__test__/${g}.html`);

  const kinds = onlyBrowser ? [onlyBrowser] : ['chrome', 'firefox', 'edge'];
  let totalPassed = 0, totalFailed = 0, browsersRun = 0;

  for (const kind of kinds) {
    if (!RUNNERS[kind]) { console.error(`Unknown browser "${kind}" (use chrome, firefox or edge)`); process.exit(1); }
    const binary = findBrowser(kind);
    if (!binary) { console.log(`\n– ${kind}: not installed, skipped`); continue; }

    console.log(`\n▶ ${kind}  (${binary})`);
    browsersRun++;
    let results;
    try {
      // 3D games (test file marked "@webgl") run in their own browser with WebGL switched on
      const needsGl = games.map((g) => fs.readFileSync(path.join(ROOT, 'tools', 'test', 'games', g + '.test.js'), 'utf8').includes('@webgl'));
      const plain = urls.filter((u, i) => !needsGl[i]);
      const gl = urls.filter((u, i) => needsGl[i]);
      const plainResults = plain.length ? await RUNNERS[kind](binary, plain) : [];
      const glResults = gl.length ? await RUNNERS[kind](binary, gl, { webgl: true }) : [];
      results = needsGl.map((g) => (g ? glResults : plainResults).shift());
    } catch (e) {
      console.log(`  ✗ could not run ${kind}: ${e.message}`);
      totalFailed++;
      continue;
    }

    results.forEach((text, i) => {
      const lines = text.split('\n');
      const passed = lines.filter((l) => l.startsWith('PASS')).length;
      const failed = lines.filter((l) => l.startsWith('FAIL')).length;
      const info = lines.filter((l) => !l.startsWith('PASS') && !l.startsWith('FAIL') && !l.startsWith('SUMMARY') && l.trim());
      totalPassed += passed;
      totalFailed += failed;
      console.log(`  ${failed ? '✗' : '✓'} ${games[i].padEnd(22)} ${passed} passed${failed ? `, ${failed} FAILED` : ''}`);
      for (const l of lines) {
        if (l.startsWith('FAIL') || (verbose && l.startsWith('PASS'))) console.log('      ' + l);
      }
      if (verbose) info.forEach((l) => console.log('      ' + l));
    });
  }

  server.close();
  if (browsersRun === 0) {
    console.error('\nNo supported browser found. Install Chrome, Firefox or Edge, or set CHROME_PATH / FIREFOX_PATH.');
    process.exit(1);
  }
  console.log(`\n${totalFailed ? '✗' : '✓'} ${totalPassed} checks passed, ${totalFailed} failed (${games.length} games × ${browsersRun} browsers)\n`);
  process.exit(totalFailed ? 1 : 0);
})();
