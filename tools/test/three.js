#!/usr/bin/env node
/* =========================================================
   Tests for the 3D games in platform/3d/
   ---------------------------------------------------------
   Reads the list from platform/3d/list.js, loads every game on a
   phone (390x740, touch) and a desktop (1280x720) screen, starts
   it, steps it, and checks: no page errors, a picture on the
   canvas, no sideways overflow. Then runs the game's own
   window.GAME3D.selfTest() on both screens.

   Usage:
     node tools/test/three.js               all 3D games
     node tools/test/three.js neon-harbor   only matching ids
     --shots <folder>   also save screenshots
     --verbose          print every PASS line
   Needs Playwright with Chromium.
   ========================================================= */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createServer } = require('../serve');

let playwright;
try {
  playwright = require('playwright');
} catch {
  console.error('This test needs Playwright: npm install -g playwright');
  process.exit(1);
}

const ROOT = path.resolve(__dirname, '..', '..');
const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const shotsAt = args.indexOf('--shots');
const shots = shotsAt >= 0 ? path.resolve(args[shotsAt + 1]) : null;
const filters = args.filter((a, i) => !a.startsWith('--') && (shotsAt < 0 || i !== shotsAt + 1));

const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'platform', '3d', 'list.js'), 'utf8'), context);
const games = context.window.GAMES3D.filter((g) => !filters.length || filters.some((f) => g.id.includes(f)));

const SCREENS = [
  { name: 'phone', viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true },
  { name: 'desktop', viewport: { width: 1280, height: 720 } },
];

async function main() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await playwright.chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let failed = 0, passed = 0;
  const check = (where, name, ok) => {
    if (ok) passed++;
    else failed++;
    if (!ok || verbose) console.log(`${ok ? 'PASS' : 'FAIL'}  ${where}: ${name}`);
  };
  if (shots) fs.mkdirSync(shots, { recursive: true });

  for (const game of games) {
    for (const screen of SCREENS) {
      const where = `${game.id} (${screen.name})`;
      const ctx = await browser.newContext({ viewport: screen.viewport, hasTouch: !!screen.hasTouch, isMobile: !!screen.isMobile });
      const page = await ctx.newPage();
      page.setDefaultTimeout(600000);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      try {
        await page.goto(`${base}/platform/3d/${game.url}`);
        await page.waitForFunction(() => !!window.GAME3D);
        await page.waitForTimeout(600);
        if (shots) await page.screenshot({ path: path.join(shots, `${game.id}-${screen.name}-title.png`) });
        await page.evaluate(() => {
          window.GAME3D.start();
          window.GAME3D.step(5);
        });
        await page.waitForTimeout(1200);
        check(where, 'starts', await page.evaluate(() => window.GAME3D.started === true));
        const png = await page.screenshot(shots ? { path: path.join(shots, `${game.id}-${screen.name}.png`) } : {});
        /* a blank or single-colour screen compresses to almost nothing */
        const colours = await page.evaluate(async (data) => {
          const img = new Image();
          img.src = 'data:image/png;base64,' + data;
          await img.decode();
          const c = document.createElement('canvas');
          c.width = c.height = 64;
          const g = c.getContext('2d');
          /* the middle of the screen, away from the HUD */
          g.drawImage(img, img.width * 0.2, img.height * 0.3, img.width * 0.6, img.height * 0.4, 0, 0, 64, 64);
          const d = g.getImageData(0, 0, 64, 64).data, seen = new Set();
          for (let i = 0; i < d.length; i += 4) seen.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4));
          return seen.size;
        }, png.toString('base64'));
        check(where, `canvas is not blank (${colours} colours)`, colours > 12);
        check(where, 'no sideways overflow', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.body.scrollWidth <= window.innerWidth));
        const results = await page.evaluate(() => (window.GAME3D.selfTest ? window.GAME3D.selfTest() : []));
        for (const r of results) check(where, r.name, r.ok);
        await page.waitForTimeout(300);
      } catch (e) {
        check(where, 'ran without crashing: ' + e.message, false);
      }
      check(where, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''), errors.length === 0);
      await ctx.close();
    }
  }
  await browser.close();
  server.close();
  console.log(`\n${passed} passed, ${failed} failed, ${games.length} 3D game(s).`);
  process.exit(failed ? 1 : 0);
}

main();
