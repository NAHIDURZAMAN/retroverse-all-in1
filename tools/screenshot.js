#!/usr/bin/env node
/* =========================================================
   Takes a screenshot of a page in headless Chrome
   ---------------------------------------------------------
   Serves the repository locally, opens the page, optionally
   runs some JavaScript in it first (e.g. start a level),
   and saves a PNG. Used for the README screenshots.

   Usage:
     node tools/screenshot.js <page> <out.png> [options]

     <page>         path inside the repo, e.g. games/06-rock-paper-scissors/
     --width 1000   window width   (default 1000)
     --height 760   window height  (default 760)
     --mobile       phone emulation (touch, 2× pixels)
     --js "code"    JavaScript to run in the page before the shot
     --wait 600     milliseconds to wait after the code (default 600)

   Example:
     node tools/screenshot.js games/02-snake-game/ assets/screenshots/02-snake-game.png --js "startGame()" --wait 1500
   ========================================================= */

'use strict';

const path = require('path');
const { createServer } = require('./serve');
const { findBrowser, screenshotChromium } = require('./test/browsers');

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : fallback;
};
const positional = args.filter((a, i) => !a.startsWith('--') && !['--width', '--height', '--js', '--wait'].includes(args[i - 1]));
const [page, out] = positional;

if (!page || !out) {
  console.error('Usage: node tools/screenshot.js <page> <out.png> [--width N] [--height N] [--mobile] [--js "code"] [--wait ms]');
  process.exit(1);
}

(async () => {
  const binary = findBrowser('chrome') || findBrowser('edge');
  if (!binary) { console.error('Chrome or Edge is needed for screenshots.'); process.exit(1); }
  const root = path.resolve(__dirname, '..');
  const server = createServer({ root });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/${page.replace(/^\/+/, '')}`;
  try {
    await screenshotChromium(binary, url, path.resolve(out), {
      width: Number(option('width', 1000)),
      height: Number(option('height', 760)),
      mobile: args.includes('--mobile'),
      script: option('js', ''),
      waitMs: Number(option('wait', 600)),
    });
    console.log('Saved', out);
  } catch (e) {
    console.error('Screenshot failed:', e.message);
    process.exitCode = 1;
  } finally {
    server.close();
  }
})();
