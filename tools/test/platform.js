/* Checks the RetroVerse pages in Chrome at phone, tablet and desktop sizes:
     node tools/test/platform.js            (pages + every game's layout)
     node tools/test/platform.js --shots DIR  also saves screenshots */
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { createServer } = require('../serve');

const ROOT = path.resolve(__dirname, '..', '..');
const SIZES = [[320, 568], [360, 800], [375, 812], [390, 844], [412, 915], [430, 932], [768, 1024], [1366, 768], [1920, 1080]];
const ROUTES = ['home', 'favourites', 'games', 'multiplayer', 'profile'];
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
let passed = 0;
const failures = [];
const check = (ok, name) => { if (ok) passed++; else failures.push(name); };

async function main() {
  const server = createServer({ root: ROOT });
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  const open = async (size) => {
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, hasTouch: size[0] < 1025 });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) errors.push(`${r.status()} ${r.url()}`); });
    return page;
  };

  for (const size of SIZES) {
    const page = await open(size);
    await page.goto(base);
    for (const route of ROUTES) {
      await page.goto(`${base}#/${route}`);
      const layout = await page.evaluate(() => {
        const nav = document.getElementById('nav').getBoundingClientRect();
        const cut = [...document.querySelectorAll('.card h3, .btn, #nav span, .tiles span')].filter((e) => e.scrollWidth > e.clientWidth + 1).length;
        const small = [...document.querySelectorAll('.btn, .heart, #nav a, select, input, .name, .tiles button, .chips button')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 43).length;
        return { overflow: document.documentElement.scrollWidth - window.innerWidth, navIn: nav.left >= 0 && nav.right <= window.innerWidth + 1 && nav.bottom <= window.innerHeight + 1, cut, small };
      });
      const at = `${route} ${size.join('x')}`;
      check(layout.overflow <= 0, `${at}: page is ${layout.overflow}px too wide`);
      check(layout.navIn, `${at}: navigation off screen`);
      check(!layout.cut, `${at}: ${layout.cut} cut-off labels`);
      check(!layout.small, `${at}: ${layout.small} controls under 43px tall`);
      if (shots && [320, 390, 1366].includes(size[0])) await page.screenshot({ path: `${shots}/${route}-${size[0]}.png` });
    }
    await page.close();
  }

  // What a visitor does
  const page = await open([390, 844]);
  await page.goto(base);
  await page.fill('#guest-name', 'Nahid');
  await page.click('.welcome [data-avatar="wizard"]');
  check(await page.inputValue('#guest-name') === 'Nahid', 'choosing an avatar keeps the typed name');
  await page.click('#guest button[type="submit"]');
  await page.reload();
  check(await page.locator('.welcome').count() === 0, 'a returning guest is not asked again');
  await page.goto(`${base}#/profile`);
  check(await page.inputValue('#nick') === 'Nahid' && await page.getAttribute('.avatar', 'data-shown') === 'wizard' && (await page.textContent('.profile')).includes('Guest'), 'profile shows the guest');
  await page.goto(`${base}#/games`);
  check(await page.locator('#results .card').count() === 24, 'game list shows 24 cards first');
  await page.click('[data-more]');
  check(await page.locator('#results .card').count() === 48, 'show more adds 24');
  await page.fill('[data-filter="q"]', 'ludo');
  check(await page.locator('#results .card').count() >= 1, 'search finds ludo');
  check(await page.evaluate(() => document.activeElement.dataset.filter === 'q'), 'search keeps focus while typing');
  await page.fill('[data-filter="q"]', '');
  await page.click('[data-chip="Racing"]');
  check((await page.locator('#results .card .meta').allTextContents()).length > 0, 'category filter returns games');
  await page.click('[data-chip="All"]');
  check(await page.locator('#results .card').count() === 24, 'the All chip brings every game back');
  await page.evaluate(() => localStorage.setItem('retroverse:rooms', JSON.stringify([{ code: 'RV-AAAA1', name: 'Old room', host: true }, { code: 'RV-BBBB2', name: 'Kept room' }])));
  await page.goto(`${base}#/multiplayer`);
  await page.reload();
  page.once('dialog', (d) => d.accept());
  await page.click('[data-forget="RV-AAAA1"]');
  check(await page.locator('[data-forget]').count() === 1 && (await page.textContent('#view, main, body')).includes('Kept room'), 'a room can be deleted from My rooms');
  page.once('dialog', (d) => d.accept());
  await page.click('[data-forget-all]');
  check(await page.locator('[data-forget]').count() === 0, 'all rooms can be deleted at once');
  await page.goto(base);
  await page.fill('#find-q', 'carr');
  check((await page.textContent('#found')).includes('Carrom Club') && !(await page.isVisible('#home-body')), 'searching on the home page shows results there');
  await page.fill('#find-q', '');
  check(await page.isVisible('#home-body'), 'clearing the search brings the home page back');
  await page.goto(`${base}#/games`);
  await page.locator('#results [data-fav="snake-game"]').click();
  await page.reload();
  await page.goto(`${base}#/favourites`);
  check(await page.locator('#results .card').count() === 1, 'favourite survives a reload');
  await page.locator('#results [data-fav="snake-game"]').click();
  check((await page.textContent('#view')).includes('No favourite games yet'), 'removing the last favourite shows the empty state');
  await page.goto(`${base}games/06-rock-paper-scissors/index.html`);
  await page.click('.rv-home');
  await page.waitForSelector('.hero');
  check((await page.textContent('#view')).includes('Continue playing'), 'a played game appears under Continue playing');

  // A game's saved stars show up, and the game's save is not changed
  const save = JSON.stringify({ version: 1, unlocked: 3, levels: { 1: { stars: 3 }, 2: { stars: 2 } } });
  await page.evaluate((s) => localStorage.setItem('retroverse:rock-paper-scissors', s), save);
  await page.goto(`${base}#/profile`);
  await page.reload();
  check((await page.textContent('.stats')).startsWith('5'), 'profile counts 5 stars');
  check(await page.evaluate(() => localStorage.getItem('retroverse:rock-paper-scissors')) === save, 'game save left untouched');
  await page.close();

  // Every game page: loads, has the way home, and is no wider than a phone
  const catalog = fs.readdirSync(path.join(ROOT, 'games')).filter((d) => /^\d+-/.test(d));
  const wide = {};
  for (const size of [[320, 568], [390, 844]]) {
    const gamePage = await open(size);
    for (const dir of catalog) {
      const before = errors.length;
      await gamePage.goto(`${base}games/${dir}/index.html`);
      const r = await gamePage.evaluate(() => ({ over: document.documentElement.scrollWidth - window.innerWidth, home: !!document.querySelector('.rv-home') }));
      if (r.over > 0) wide[dir] = `${r.over}px at ${size[0]}`;
      check(r.over <= 0, `${dir}: ${r.over}px too wide at ${size[0]}`);
      check(r.home, `${dir}: no home link`);
      check(errors.length === before, `${dir}: ${errors.slice(before).join('; ')}`);
    }
    await gamePage.close();
  }

  check(!errors.length, `page errors: ${errors.slice(0, 5).join('; ')}`);
  await browser.close();
  server.close();
  failures.forEach((f) => console.log('✗ ' + f));
  console.log(`${failures.length ? '✗' : '✓'} ${passed} checks passed, ${failures.length} failed`);
  process.exit(failures.length ? 1 : 0);
}
main();
