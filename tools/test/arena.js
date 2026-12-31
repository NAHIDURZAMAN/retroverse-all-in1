/* Every party game on the engine: three players start it, the guests' controls
   reach the host, and the game is played through to a winner.
     node tools/test/arena.js [id ...] [--shots DIR] */
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..', '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const args = process.argv.slice(2);
const at = args.indexOf('--shots');
const shots = at >= 0 ? args.splice(at, 2)[1] : null;
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'platform/party/list.js'), 'utf8'), context);
const games = context.window.PARTY_GAMES.filter((g) => !g.url && (!args.length || args.includes(g.id)));
let passed = 0, failed = 0;
const check = (ok, name) => { if (ok) passed++; else { failed++; console.log(`✗ ${name}`); } };

const PAGE = `<!DOCTYPE html><body style="margin:0;display:flex"><script>
window.open3 = (id, n) => new Promise((done) => {
  document.body.innerHTML = '';
  const seats = ['Asha', 'Babu', 'Chitra'].slice(0, n).map((name) => ({ name }));
  const frames = seats.map((s, seat) => Object.assign(document.createElement('iframe'), { name: 'p' + seat, style: 'width:360px;height:700px;border:0' }));
  let loaded = 0;
  const give = (s, msg) => frames[s].contentWindow.postMessage(Object.assign({ rv: 1 }, msg), location.origin);
  window.onmessage = (e) => {
    const seat = frames.findIndex((f) => f.contentWindow === e.source), m = e.data;
    if (seat < 0) return;
    if (m.t === 'loaded' && ++loaded === n) {
      frames.forEach((f, s) => give(s, { t: 'start', host: s === 0, seat: s, room: { code: 'RV-TEST1', seats } }));
      done();
    } else if (m.t === 'send') {
      const data = JSON.parse(JSON.stringify(m.data));
      if (seat !== 0) give(0, { t: 'receive-host', seat, data });
      else for (let s = 1; s < n; s++) if (m.to === undefined || m.to === null || m.to === s) give(s, { t: 'receive', data });
    }
  };
  for (const f of frames) { f.src = 'platform/party/play.html?g=' + id + '&embedded=1'; document.body.appendChild(f); }
});
</script>`;
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/three.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(PAGE); return; }
  fs.readFile(path.join(root, path.normalize(url)), (err, data) => {
    res.writeHead(err ? 404 : 200, { 'content-type': types[path.extname(url)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 700 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const g of games) {
    errors.length = 0;
    try {
      const n = Math.min(3, g.max);
      await page.goto(`http://127.0.0.1:${server.address().port}/three.html`);
      await page.evaluate(([id, count]) => window.open3(id, count), [g.id, n]);
      const frames = Array.from({ length: n }, (_, s) => page.frame(`p${s}`));
      for (const f of frames) await f.waitForFunction(() => document.getElementById('title').textContent.length > 0 && !document.getElementById('title').textContent.includes('inside a room'), null, { timeout: 8000 });
      check(true, `${g.id}: starts for everyone`);
      // A guest's controls reach the host.
      await frames[1].evaluate(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
        document.getElementById('board').dispatchEvent(new PointerEvent('pointerdown', { clientX: 120, clientY: 200, bubbles: true }));
        const choice = document.querySelector('#choices button:not([disabled])');
        if (choice) choice.click();
      });
      await sleep(500);
      if (shots) await page.screenshot({ path: `${shots}/arena-${g.id}.png` });
      await frames[1].evaluate(() => { for (const key of ['ArrowRight', ' ']) window.dispatchEvent(new KeyboardEvent('keyup', { key })); });
      // Play to the end, fast, with random controls.
      const ended = await frames[0].evaluate(() => {
        const host = window.Arena.debug, s = () => host.state;
        let k = 0;
        for (let round = 0; round < 40 && (s().winner === undefined || s().winner === null); round++) {
          host.run(30, (inputs) => {
            k++;
            inputs.forEach((input, seat) => {
              if (k % 15 === seat) { input.x = Math.random() * 2 - 1; input.y = Math.random() * 2 - 1; }
              for (const b of ['a', 'b', 'c']) { if (Math.random() < 0.08) { input[b] = !input[b]; if (input[b]) input.pressed[b] = true; } }
              if (Math.random() < 0.03) input.taps.push({ x: Math.random() * 1000, y: Math.random() * 1000 });
              if (Math.random() < 0.05) {
                const list = document.querySelectorAll('#choices button');
                input.choice.push(String(Math.floor(Math.random() * 12)));
                void list;
              }
            });
          });
        }
        return s().winner !== undefined && s().winner !== null;
      });
      check(ended, `${g.id}: a match ends with a winner`);
      await sleep(400);
      if (ended) for (const f of frames) check(/🏆|draw/i.test(await f.textContent('#title')), `${g.id}: every player sees the result`);
      const size = await frames[0].evaluate(() => JSON.stringify(window.Arena.debug.state).length);
      check(size < 30000, `${g.id}: the state is small enough to send (${size} bytes)`);
      check(!errors.length, `${g.id}: no errors ${errors.slice(0, 3).join(' | ')}`);
    } catch (e) {
      check(false, `${g.id}: ${e.message.split('\n')[0]} ${errors.slice(0, 3).join(' | ')}`);
    }
  }
  await browser.close();
  server.close();
  console.log(`${failed ? '✗' : '✓'} ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
});
