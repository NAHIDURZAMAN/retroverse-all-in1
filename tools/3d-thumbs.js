/* Makes the picture for each 3D game: node tools/3d-thumbs.js
   (the Night Shield picture was then replaced by a warehouse crop). */
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'platform/3d/list.js'), 'utf8'), context);
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  fs.readFile(path.join(root, path.normalize(url)), (err, data) => {
    res.writeHead(err ? 404 : 200, { 'content-type': types[path.extname(url)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
  for (const g of context.window.GAMES3D) {
    await page.goto(`http://127.0.0.1:${server.address().port}/platform/3d/${g.url}`);
    await page.waitForFunction('window.GAME3D', null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    await page.evaluate(() => { window.GAME3D.start(); window.GAME3D.step(2); });
    await page.waitForTimeout(2500);
    // Only the 3D view, without the buttons and text over it.
    await page.addStyleTag({ content: 'body * { visibility: hidden !important; } canvas.thumb-view { visibility: visible !important; }' });
    await page.evaluate(() => [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0].classList.add('thumb-view'));
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(root, 'assets/thumbs', `3d-${g.id}.jpg`), type: 'jpeg', quality: 82 });
  }
  console.log(`${context.window.GAMES3D.length} pictures`);
  await browser.close();
  server.close();
});
