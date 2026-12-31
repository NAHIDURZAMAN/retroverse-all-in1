/* Makes the picture for each party game: node tools/party-thumbs.js */
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'platform/party/list.js'), 'utf8'), context);

const PAGE = `<!DOCTYPE html><body style="margin:0"><script>
window.open3 = (src, n) => {
  const seats = ['Mina', 'Rafi', 'Tuli'].slice(0, n).map((name) => ({ name }));
  const frames = seats.map((s, seat) => Object.assign(document.createElement('iframe'), { name: 'p' + seat, style: 'width:420px;height:640px;border:0;position:absolute;left:' + seat * 420 + 'px' }));
  let loaded = 0;
  const give = (s, msg) => frames[s].contentWindow.postMessage(Object.assign({ rv: 1 }, msg), location.origin);
  window.onmessage = (e) => {
    const seat = frames.findIndex((f) => f.contentWindow === e.source), m = e.data;
    if (seat < 0) return;
    if (m.t === 'loaded' && ++loaded === n) frames.forEach((f, s) => give(s, { t: 'start', host: s === 0, seat: s, room: { code: 'RV-THUMB', seats } }));
    else if (m.t === 'send') {
      const data = JSON.parse(JSON.stringify(m.data));
      if (seat !== 0) give(0, { t: 'receive-host', seat, data });
      else for (let s = 1; s < n; s++) if (m.to === undefined || m.to === null || m.to === s) give(s, { t: 'receive', data });
    }
  };
  for (const f of frames) { f.src = src; document.body.appendChild(f); }
};
</script>`;
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/thumbs.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(PAGE); return; }
  fs.readFile(path.join(root, path.normalize(url)), (err, data) => {
    res.writeHead(err ? 404 : 200, { 'content-type': types[path.extname(url)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1260, height: 640 } });
  for (const g of context.window.PARTY_GAMES) {
    await page.goto(`http://127.0.0.1:${server.address().port}/thumbs.html`);
    const src = g.url ? `${g.url}?embedded=1` : `platform/party/play.html?g=${g.id}&embedded=1`;
    await page.evaluate(([s, n]) => window.open3(s, n), [src, Math.max(g.min, 3) > g.max ? g.max : 3]);
    await page.waitForTimeout(2200);
    const frame = page.frame('p0');
    if (g.id === 'draw-and-guess') {
      const box = await (await frame.$('canvas')).boundingBox();
      const line = async (points) => {
        await page.mouse.move(box.x + points[0][0] * box.width, box.y + points[0][1] * box.height);
        await page.mouse.down();
        for (const [x, y] of points.slice(1)) await page.mouse.move(box.x + x * box.width, box.y + y * box.height, { steps: 6 });
        await page.mouse.up();
      };
      await line([[0.2, 0.55], [0.5, 0.25], [0.8, 0.55], [0.2, 0.55]]);
      await line([[0.27, 0.55], [0.27, 0.82], [0.73, 0.82], [0.73, 0.55]]);
      await line([[0.44, 0.82], [0.44, 0.66], [0.56, 0.66], [0.56, 0.82]]);
      await page.waitForTimeout(300);
    }
    const target = await frame.$(g.url ? (g.id === 'colour-clash' ? '.table' : 'canvas') : '.stage');
    const box = await target.boundingBox();
    const side = Math.min(box.width, box.height);
    await page.screenshot({ path: path.join(root, 'assets/thumbs', `party-${g.id}.jpg`), type: 'jpeg', quality: 82,
      clip: { x: box.x + (box.width - side) / 2, y: box.y + (box.height - side) / 2, width: side, height: side } });
  }
  console.log(`${context.window.PARTY_GAMES.length} pictures`);
  await browser.close();
  server.close();
});
