/* Head-to-head games: a host frame and a guest frame joined by a stand-in for
   the room, so each game can be checked quickly. */
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const only = process.env.ONLY;

const TURN = ['mancala', 'teahouse-checkers', 'clubhouse-pool', 'pebble-flip', 'five-stones', 'ink-boxes', 'mill-masters', 'sunset-backgammon', 'carrom-club', 'lucky-pips', 'tavern-darts'];
const LIVE = ['village-football', 'glow-trails', 'frost-puck', 'shuttle-court'];
let passed = 0, failed = 0;
const check = (ok, name) => { if (ok) { passed++; console.log('✓ ' + name); } else { failed++; console.log('✗ ' + name); } };

const PAGE = `<!DOCTYPE html><body style="margin:0;display:flex"><script>
window.open2 = (dir) => new Promise((done) => {
  document.body.innerHTML = '';
  const frames = [0, 1].map((seat) => Object.assign(document.createElement('iframe'), { name: 'p' + seat, style: 'width:390px;height:720px;border:0' }));
  let loaded = 0;
  window.statuses = ['', ''];
  window.onmessage = (e) => {
    const seat = frames.findIndex((f) => f.contentWindow === e.source);
    const m = e.data;
    if (seat < 0) return;
    if (m.t === 'loaded' && ++loaded === 2) {
      for (const s of [0, 1]) frames[s].contentWindow.postMessage({ rv: 1, t: 'start', host: s === 0, seat: s, room: { code: 'RV-TEST1', seats: [{ name: 'Asha' }, { name: 'Babu' }] } }, location.origin);
      done();
    } else if (m.t === 'send') {
      const data = JSON.parse(JSON.stringify(m.data));
      frames[1 - seat].contentWindow.postMessage(seat === 0 ? { rv: 1, t: 'receive', data } : { rv: 1, t: 'receive-host', seat, data }, location.origin);
    } else if (m.t === 'status') window.statuses[seat] = m.text;
  };
  for (const f of frames) { f.src = 'games/' + dir + '/index.html?embedded=1'; document.body.appendChild(f); }
});
</script>`;

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/two.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(PAGE); return; }
  fs.readFile(path.join(root, path.normalize(url)), (err, data) => {
    res.writeHead(err ? 404 : 200, { 'content-type': types[path.extname(url)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 780, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const dirs = fs.readdirSync(path.join(root, 'games'));
  for (const id of [...TURN, ...LIVE].filter((g) => !only || only.split(',').includes(g))) {
    const dir = dirs.find((d) => d.replace(/^\d+-/, '') === id);
    errors.length = 0;
    try {
      await page.goto(`http://127.0.0.1:${server.address().port}/two.html`);
      await page.evaluate((d) => window.open2(d), dir);
      const [host, guest] = [page.frame('p0'), page.frame('p1')];
      for (const f of [host, guest]) await f.waitForFunction(() => game.state === 'playing' && !!S, null, { timeout: 15000 });
      await sleep(700);
      const look = (f) => f.evaluate(() => JSON.stringify(S, (k, v) => (typeof v === 'number' ? Math.round(v) : v)));
      if (TURN.includes(id)) {
        check((await look(host)).length === (await look(guest)).length, `${id}: both see the same board`);
        const turn = () => host.evaluate(() => ({ 'mill-masters': () => S.state.turn, 'tavern-darts': () => S.match.p, 'teahouse-checkers': () => (S.turn === 1 ? 0 : 1), 'pebble-flip': () => (S.turn === 1 ? 0 : 1) }[location.pathname.split('/')[2].replace(/^\d+-/, '')] || (() => S.turn))());
        // Tap around the board from whichever phone has the turn, until the turn
        // has passed to the other player and back.
        const taken = [0, 0];
        const until = Date.now() + 70000;
        let n = 0, before = await turn();
        while (Date.now() < until && !(taken[0] && taken[1])) {
          const now = await turn();
          if (now !== before) { taken[before]++; before = now; }
          await (now === 0 ? host : guest).evaluate((i) => {
            /* global legalMoves, squareCenter */
            // Checkers has too few legal squares to find by chance, so tap a real move.
            if (location.pathname.includes('teahouse-checkers')) {
              for (const sq of legalMoves(S.board, S.turn)[0].path) { const at = squareCenter(sq); onPointer('down', at.x, at.y, 'touch', 1); }
              return;
            }
            const x = Math.random() * W, y = Math.random() * H;
            onPointer('down', x, y, 'touch', 1);
            onPointer('move', x, Math.min(H - 5, y + 70), 'touch', 1);
            onPointer('up', x, Math.min(H - 5, y + 70), 'touch', 1);
            if (i % 7 === 0) onPress('fire');
            if (i % 11 === 0) onKey(String(1 + (i % 6)));
          }, ++n);
          await sleep(45);
        }
        check(taken[0] > 0 && taken[1] > 0, `${id}: both players can take a turn (${taken.join('/')} in ${n} taps)`);
        await sleep(2500);
        const same = await host.evaluate(() => S.message);
        check(same === await guest.evaluate(() => S.message), `${id}: the guest follows the host`);
      } else {
        const state = () => host.evaluate(() => JSON.stringify(S.ctl ? S.ctl[1] : S.players ? S.players[1] : S.mallets ? S.mallets[1] : S.cycles[1]));
        const before = await state();
        if (id === 'village-football') await guest.evaluate(() => { keys.left = true; });
        else if (id === 'glow-trails') await guest.evaluate(() => { onPress('left'); });
        else if (id === 'frost-puck') await guest.evaluate(() => { onPointer('down', 90, H * 0.2, 'touch', 1); });
        else await guest.evaluate(() => { onPointer('down', W - 60, H * 0.5, 'touch', 1); });
        await sleep(900);
        check(before !== await state(), `${id}: the guest moves player 2 on the host`);
        const x = () => guest.evaluate(() => JSON.stringify(S));
        const a = await x();
        await sleep(1200);
        check(a.length > 20 && await host.evaluate(() => game.state) !== 'paused', `${id}: the guest receives the game`);
      }
      if (shots) await page.screenshot({ path: `${shots}/two-${id}.png` });
      check(!errors.length, `${id}: no errors ${errors.slice(0, 2).join(' | ')}`);
    } catch (e) {
      check(false, `${id}: ${e.message.split('\n')[0]} ${errors.slice(0, 2).join(' | ')}`);
    }
  }
  await browser.close();
  server.close();
  console.log(`${failed ? '✗' : '✓'} ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
});
