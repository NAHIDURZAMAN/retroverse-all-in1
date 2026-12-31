/* Party games: three player frames joined by a stand-in for the room. */
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
let passed = 0, failed = 0;
const check = (ok, name) => { if (ok) passed++; else failed++; console.log(`${ok ? '✓' : '✗'} ${name}`); };

const PAGE = `<!DOCTYPE html><body style="margin:0;display:flex"><script>
window.open3 = (game) => new Promise((done) => {
  document.body.innerHTML = '';
  const frames = [0, 1, 2].map((seat) => Object.assign(document.createElement('iframe'), { name: 'p' + seat, style: 'width:360px;height:700px;border:0' }));
  let loaded = 0;
  window.seen = [[], [], []];
  const give = (s, msg) => { if (msg.t === 'receive') window.seen[s].push(msg.data); frames[s].contentWindow.postMessage(Object.assign({ rv: 1 }, msg), location.origin); };
  window.onmessage = (e) => {
    const seat = frames.findIndex((f) => f.contentWindow === e.source), m = e.data;
    if (seat < 0) return;
    if (m.t === 'loaded' && ++loaded === 3) {
      for (const s of [0, 1, 2]) give(s, { t: 'start', host: s === 0, seat: s, room: { code: 'RV-TEST1', seats: [{ name: 'Asha' }, { name: 'Babu' }, { name: 'Chitra' }] } });
      done();
    } else if (m.t === 'send') {
      const data = JSON.parse(JSON.stringify(m.data));
      if (seat !== 0) give(0, { t: 'receive-host', seat, data });
      else for (const s of [1, 2]) if (m.to === undefined || m.to === null || m.to === s) give(s, { t: 'receive', data });
    }
  };
  for (const f of frames) { f.src = 'platform/party/' + game + '.html?embedded=1'; document.body.appendChild(f); }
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
  const start = async (game) => {
    await page.goto(`http://127.0.0.1:${server.address().port}/three.html`);
    await page.evaluate((g) => window.open3(g), game);
    await sleep(600);
    return [0, 1, 2].map((s) => page.frame(`p${s}`));
  };
  const text = (f, sel) => f.textContent(sel);
  try {
    let [a, b, c] = await start('draw');
    const word = (await text(a, '#title')).match(/Draw: (\S+)/)[1];
    check((await text(b, '#title')).includes('Asha is drawing') && !(await text(b, '#title')).includes(word), 'draw: only the drawer sees the word');
    check(await page.evaluate((w) => !JSON.stringify(window.seen.slice(1)).includes(`"${w}"`), word), 'draw: the word is not sent to guessers');
    const box = await (await a.$('canvas')).boundingBox();
    await page.mouse.move(box.x + 40, box.y + 40);
    await page.mouse.down();
    await page.mouse.move(box.x + 200, box.y + 200, { steps: 20 });
    await page.mouse.up();
    await sleep(300);
    const inked = (f) => f.evaluate(() => document.querySelector('canvas').getContext('2d').getImageData(0, 0, 600, 600).data.some((v, i) => i % 4 === 3 && v > 0));
    check(await inked(b) && await inked(c), 'draw: the picture reaches the others');
    await b.fill('#guess', 'zzz');
    await b.click('#say button');
    await c.fill('#guess', word.toUpperCase());
    await c.click('#say button');
    await sleep(300);
    check((await text(a, '#log')).includes('Babu: zzz') && (await text(b, '#log')).includes('Chitra guessed it!'), 'draw: wrong guesses show, a right one is announced');
    if (shots) await page.screenshot({ path: `${shots}/party-draw.png` });
    await b.fill('#guess', word);
    await b.click('#say button');
    await a.waitForFunction(() => document.querySelector('#title').textContent.includes('Babu is drawing'), null, { timeout: 8000 });
    check(true, 'draw: when all have guessed, the next player draws');

    [a, b, c] = await start('cards');
    const frames = [a, b, c];
    for (const f of frames) check(await f.locator('#hand .card').count() === 7, 'cards: each player gets 7 cards');
    check(await page.evaluate(() => window.seen[1].filter((m) => m.k === 'hand').length > 0 && !window.seen[1].some((m) => m.hands || m.pile)), 'cards: a player is sent only their own hand');
    if (shots) await page.screenshot({ path: `${shots}/party-cards.png` });
    let winner = false, moves = 0;
    while (!winner && moves < 600) {
      let acted = false;
      for (const f of frames) {
        // Look and tap in one step, so the turn cannot move on in between.
        const did = await f.evaluate(() => {
          const button = ['#choose:not([hidden]) button', '#hand .card:not([disabled])', '#pass:not([hidden])', '#draw:not([disabled])']
            .map((q) => document.querySelector(q)).find(Boolean);
          if (button) button.click();
          return !!button;
        });
        if (!did) continue;
        acted = true;
        moves++;
        break;
      }
      if (!acted) await sleep(100);
      await sleep(5);
      winner = (await text(a, '#title')).includes('🏆');
    }
    check(winner, `cards: a game can be played to the end (${moves} moves)`);
    await a.click('#again');
    await sleep(300);
    check(await c.locator('#hand .card').count() === 7, 'cards: play again deals a new hand');
  } catch (e) {
    check(false, e.message.split('\n')[0]);
  }
  check(!errors.length, `no page errors ${errors.slice(0, 3).join(' | ')}`);
  await browser.close();
  server.close();
  console.log(`${failed ? '✗' : '✓'} ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
});
