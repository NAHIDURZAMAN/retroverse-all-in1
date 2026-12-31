/* One person in a room with only computer players: every game must start and
   the computer must take its turn. node tools/test/bots.js [id ...] */
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..', '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'platform/party/list.js'), 'utf8'), context);
const only = process.argv.slice(2);
let passed = 0, failed = 0;
const check = (ok, name) => { if (ok) passed++; else { failed++; console.log(`✗ ${name}`); } };

const PAGE = `<!DOCTYPE html><body style="margin:0"><script>
window.open1 = (src, names) => {
  document.body.innerHTML = '';
  const f = Object.assign(document.createElement('iframe'), { name: 'p0', style: 'width:390px;height:700px;border:0' });
  window.onmessage = (e) => {
    if (e.source === f.contentWindow && e.data.t === 'loaded') {
      f.contentWindow.postMessage({ rv: 1, t: 'start', host: true, seat: 0, room: { code: 'RV-SOLO1', seats: names.map((name, i) => ({ name, bot: i > 0 })) } }, location.origin);
    }
  };
  f.src = src;
  document.body.appendChild(f);
};
</script>`;
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/solo.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(PAGE); return; }
  fs.readFile(path.join(root, path.normalize(url)), (err, data) => {
    res.writeHead(err ? 404 : 200, { 'content-type': types[path.extname(url)] || 'application/octet-stream' });
    res.end(data);
  });
});


/* global roll, scoreRow */
const SHARED = ['mancala', 'teahouse-checkers', 'clubhouse-pool', 'village-football', 'pebble-flip', 'five-stones', 'ink-boxes', 'mill-masters',
  'sunset-backgammon', 'carrom-club', 'lucky-pips', 'glow-trails', 'frost-puck', 'tavern-darts', 'shuttle-court'];
const folder = (id) => fs.readdirSync(path.join(root, 'games')).find((d) => d.replace(/^\d+-/, '') === id);
const want = (id) => !only.length || only.includes(id);

server.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 700 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const open = async (src, count) => {
    errors.length = 0;
    await page.goto(`http://127.0.0.1:${server.address().port}/solo.html`);
    await page.evaluate(([s, n]) => window.open1(s, ['Asha', 'Computer 1', 'Computer 2'].slice(0, n)), [src, count]);
    await sleep(900);
    return page.frame('p0');
  };
  const run = async (id, body) => {
    if (!want(id)) return;
    try { await body(); } catch (e) { check(false, `${id}: ${e.message.split('\n')[0]}`); }
    check(!errors.length, `${id}: no errors ${errors.slice(0, 3).join(' | ')}`);
  };

  for (const g of context.window.PARTY_GAMES.filter((x) => !x.url)) {
    await run(g.id, async () => {
      const f = await open(`platform/party/play.html?g=${g.id}&embedded=1`, Math.max(2, g.min));
      await f.waitForFunction(() => window.Arena && window.Arena.debug);
      const ended = await f.evaluate(() => {
        const host = window.Arena.debug, over = () => host.state.winner !== undefined && host.state.winner !== null;
        for (let i = 0; i < 40 && !over(); i++) host.run(30);
        return over();
      });
      check(ended, `${g.id}: a match against the computer ends`);
    });
  }
  await run('colour-clash', async () => {
    const f = await open('platform/party/cards.html?embedded=1', 2);
    for (let i = 0; i < 4; i++) {
      await f.evaluate(() => { const d = document.getElementById('draw'), p = document.getElementById('pass'); if (!p.hidden) p.click(); else if (!d.disabled) d.click(); });
      await sleep(400);
    }
    await f.waitForFunction(() => document.getElementById('title').textContent === 'Your turn' || document.getElementById('title').textContent.includes('win'), null, { timeout: 15000 });
    check(/Computer/.test(await f.textContent('#now')), 'colour-clash: the computer plays');
  });
  await run('tic-tac-toe', async () => {
    const f = await open(`games/${folder('tic-tac-toe')}/index.html?embedded=1`, 2);
    await f.evaluate(() => window.handleHumanMove(0));
    await f.waitForFunction(() => state.board.filter((x) => x !== null).length === 2, null, { timeout: 8000 });
    check(true, 'tic-tac-toe: the computer answers');
  });
  await run('four-in-a-row', async () => {
    const f = await open(`games/${folder('four-in-a-row')}/index.html?embedded=1`, 2);
    await f.waitForFunction(() => state.phase === 'playing');
    await f.evaluate(() => window.humanDrop(3));
    await f.waitForFunction(() => state.board.cells.flat().filter(Boolean).length === 2, null, { timeout: 12000 });
    check(true, 'four-in-a-row: the computer answers');
  });
  await run('royal-courtyard', async () => {
    const f = await open(`games/${folder('royal-courtyard')}/index.html?embedded=1`, 2);
    await f.evaluate(() => { const m = S.legal[0]; window.tryMove(m.from, m.to, m.promo || 0); });
    await f.waitForFunction(() => S.pos.turn === 1 && S.pos.full === 2, null, { timeout: 15000 });
    check(true, 'royal-courtyard: the computer answers');
  });
  for (const id of SHARED) {
    await run(id, async () => {
      const f = await open(`games/${folder(id)}/index.html?embedded=1`, 2);
      await f.waitForFunction(() => game.state === 'playing' && !!S, null, { timeout: 15000 });
      if (id === 'lucky-pips') {
        await f.evaluate(() => { roll(); });
        await sleep(700);
        await f.evaluate(() => scoreRow(S.level.rows[0]));
        await f.waitForFunction(() => S.turn === 0 && Object.keys(S.cards[1]).length === 1, null, { timeout: 15000 });
        check(true, `${id}: the computer takes its turn`);
      } else check(await f.evaluate(() => !S.level.two), `${id}: starts against the computer`);
    });
  }
  await run('courtyard-ludo', async () => {
    const f = await open(`games/${folder('courtyard-ludo')}/index.html?embedded=1`, 2);
    await f.waitForFunction(() => game.state === 'playing' && !!S, null, { timeout: 15000 });
    check(await f.evaluate(() => S.seats.filter((s) => s === 'ai').length === 1), 'ludo: one computer player');
  });
  await run('draw-and-guess', async () => {
    const f = await open('platform/party/draw.html?embedded=1', 2);
    // I draw first and the computer guesses (not every time); then the computer draws.
    await f.waitForFunction(() => document.getElementById('title').textContent.includes('Computer 1 is drawing'), null, { timeout: 90000 });
    await sleep(3000);
    check(await f.evaluate(() => document.getElementById('board').getContext('2d').getImageData(0, 0, 600, 600).data.some((v, i) => i % 4 === 3 && v > 0)), 'draw-and-guess: the computer draws');
  });

  await browser.close();
  server.close();
  console.log(`${failed ? '✗' : '✓'} ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
});
