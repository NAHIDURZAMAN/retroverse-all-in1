/* =========================================================
   Finds and drives real browsers in headless mode
   ---------------------------------------------------------
   - Chrome / Edge:  Chrome DevTools Protocol (CDP)
   - Firefox:        WebDriver BiDi
   Works on Windows and Linux. Override a browser's location
   with CHROME_PATH, EDGE_PATH or FIREFOX_PATH.
   ========================================================= */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn, execFileSync } = require('child_process');
const { connect } = require('./ws');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isWindows = process.platform === 'win32';

const CANDIDATES = {
  chrome: {
    env: 'CHROME_PATH',
    linux: ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'],
    win32: ['%PROGRAMFILES%\\Google\\Chrome\\Application\\chrome.exe', '%PROGRAMFILES(X86)%\\Google\\Chrome\\Application\\chrome.exe', '%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe'],
    darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'],
  },
  edge: {
    env: 'EDGE_PATH',
    linux: ['microsoft-edge', 'microsoft-edge-stable'],
    win32: ['%PROGRAMFILES(X86)%\\Microsoft\\Edge\\Application\\msedge.exe', '%PROGRAMFILES%\\Microsoft\\Edge\\Application\\msedge.exe'],
    darwin: ['/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'],
  },
  firefox: {
    env: 'FIREFOX_PATH',
    linux: ['firefox'],
    win32: ['%PROGRAMFILES%\\Mozilla Firefox\\firefox.exe', '%PROGRAMFILES(X86)%\\Mozilla Firefox\\firefox.exe'],
    darwin: ['/Applications/Firefox.app/Contents/MacOS/firefox'],
  },
};

function onPath(name) {
  try {
    const out = execFileSync(isWindows ? 'where' : 'which', [name], { stdio: ['ignore', 'pipe', 'ignore'] });
    return out.toString().split(/\r?\n/)[0].trim() || null;
  } catch {
    return null;
  }
}

/** Returns the full path of a browser, or null if it isn't installed. */
function findBrowser(kind) {
  const info = CANDIDATES[kind];
  if (process.env[info.env]) return process.env[info.env];
  for (const candidate of info[process.platform] || []) {
    if (candidate.includes(path.sep) || candidate.includes('%')) {
      const full = candidate.replace(/%([^%]+)%/g, (_, v) => process.env[v] || '');
      if (fs.existsSync(full)) return full;
    } else {
      const found = onPath(candidate);
      if (found) return found;
    }
  }
  return null;
}

function freePort() {
  return new Promise((resolve) => {
    const srv = http.createServer().listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function getJson(port, urlPath) {
  return new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port, path: urlPath }, (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
        });
      })
      .on('error', reject);
  });
}

// JavaScript run inside each test page: waits for the <pre id="results"> the tests write
const WAIT_FOR_RESULTS = `(async () => {
  for (let i = 0; i < 480; i++) {
    const el = document.getElementById('results');
    if (el) return el.textContent;
    await new Promise(r => setTimeout(r, 250));
  }
  return 'FAIL TIMEOUT: the tests did not finish within 2 minutes';
})()`;

/* ---------- Chrome and Edge (CDP) ---------- */
// Software WebGL (SwiftShader) for 3D games: headless Chrome has no GPU.
// Only games whose test file says "@webgl" get it, because it changes how
// real-time animation frames run, which some 2D games' tests depend on.
const CHROME_GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const CHROME_NO_GL = ['--disable-gpu'];

async function runChromium(binary, urls, { width = 1200, height = 900, webgl = false } = {}) {
  const port = await freePort();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'retroverse-chrome-'));
  const proc = spawn(binary, [
    '--headless=new', ...(webgl ? CHROME_GL : CHROME_NO_GL), '--no-first-run', '--no-default-browser-check',
    '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required',
    ...(isWindows ? [] : ['--no-sandbox']),
    `--remote-debugging-port=${port}`, `--window-size=${width},${height}`,
    `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: 'ignore' });

  try {
    let page;
    for (let i = 0; i < 100 && !page; i++) {
      try { page = (await getJson(port, '/json/list')).find((t) => t.type === 'page'); } catch { /* not ready */ }
      if (!page) await sleep(200);
    }
    if (!page) throw new Error('Chrome did not start');
    const ws = new URL(page.webSocketDebuggerUrl);
    const cdp = await connect(ws.hostname, ws.port, ws.pathname);
    await cdp.send('Page.enable');

    const results = [];
    for (const url of urls) {
      await cdp.send('Page.navigate', { url });
      const reply = await cdp.send('Runtime.evaluate', { expression: WAIT_FOR_RESULTS, awaitPromise: true, returnByValue: true });
      results.push(reply.result && reply.result.result ? String(reply.result.result.value) : 'FAIL could not read results: ' + JSON.stringify(reply).slice(0, 300));
    }
    try { await cdp.send('Browser.close'); } catch { /* already closing */ }
    cdp.close();
    return results;
  } finally {
    await sleep(500);
    try { proc.kill(); } catch { /* already gone */ }
    await sleep(300);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
}

/* ---------- Firefox (WebDriver BiDi) ---------- */
async function runFirefox(binary, urls, { width = 1200, height = 900 } = {}) {
  const port = await freePort();
  // Ubuntu ships Firefox as a "snap": /usr/bin/firefox is only a small script
  // that hands over to /snap/bin/firefox, and a snap Firefox can only use
  // profiles inside ~/snap/firefox/common
  if (process.platform === 'linux' && !binary.includes('/snap/')) {
    try {
      if (fs.statSync(binary).size < 4096 && fs.readFileSync(binary, 'utf8').includes('/snap/bin/firefox')) {
        binary = '/snap/bin/firefox';
      }
    } catch { /* not a readable file: use it as it is */ }
  }
  const isSnap = binary.includes('/snap/');
  const profileBase = isSnap ? path.join(os.homedir(), 'snap', 'firefox', 'common') : os.tmpdir();
  const profile = fs.mkdtempSync(path.join(profileBase, 'retroverse-firefox-'));

  const proc = spawn(binary, [
    '--headless', '--no-remote', '--profile', profile,
    `--remote-debugging-port=${port}`, `--width=${width}`, `--height=${height}`, 'about:blank',
  ], { stdio: 'ignore' });

  try {
    let bidi;
    for (let i = 0; i < 120 && !bidi; i++) {
      try { bidi = await connect('127.0.0.1', port, '/session'); } catch { await sleep(250); }
    }
    if (!bidi) throw new Error('Firefox did not start');
    await bidi.send('session.new', { capabilities: {} });
    const tree = await bidi.send('browsingContext.getTree', {});
    const context = tree.result.contexts[0].context;

    const results = [];
    for (const url of urls) {
      await bidi.send('browsingContext.navigate', { context, url, wait: 'complete' });
      const reply = await bidi.send('script.evaluate', { expression: WAIT_FOR_RESULTS, target: { context }, awaitPromise: true });
      results.push(reply.result && reply.result.result ? String(reply.result.result.value) : 'FAIL could not read results: ' + JSON.stringify(reply).slice(0, 300));
    }
    // Close politely: a snap Firefox can't be killed from outside
    try { await bidi.send('browser.close', {}); } catch { /* closing */ }
    bidi.close();
    return results;
  } finally {
    await sleep(1500);
    try { proc.kill(); } catch { /* snap: not allowed, already closed by browser.close */ }
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
}

/* ---------- Screenshots (Chrome, real time) ---------- */
/**
 * Opens `url` in headless Chrome, optionally runs `script` in the page
 * (it may be async), waits `waitMs`, and saves a PNG to `outFile`.
 * `mobile: true` emulates a phone (touch, device pixel ratio 2).
 */
async function screenshotChromium(binary, url, outFile, { width = 1000, height = 760, mobile = false, script = '', waitMs = 600 } = {}) {
  const port = await freePort();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'retroverse-shot-'));
  const proc = spawn(binary, [
    '--headless=new', ...CHROME_GL, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
    ...(isWindows ? [] : ['--no-sandbox']),
    `--remote-debugging-port=${port}`, `--window-size=${width},${height}`, `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: 'ignore' });
  try {
    let page;
    for (let i = 0; i < 100 && !page; i++) {
      try { page = (await getJson(port, '/json/list')).find((t) => t.type === 'page'); } catch { /* not ready */ }
      if (!page) await sleep(200);
    }
    if (!page) throw new Error('Chrome did not start');
    const ws = new URL(page.webSocketDebuggerUrl);
    const cdp = await connect(ws.hostname, ws.port, ws.pathname);
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
    if (mobile) await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await cdp.send('Page.navigate', { url });
    await sleep(1200);
    const reply = await cdp.send('Runtime.evaluate', {
      expression: `(async () => { ${script}\n; await new Promise(r => setTimeout(r, ${Number(waitMs)})); return 'ok'; })()`,
      awaitPromise: true, returnByValue: true,
    });
    if (reply.result && reply.result.exceptionDetails) {
      throw new Error('script failed: ' + JSON.stringify(reply.result.exceptionDetails).slice(0, 500));
    }
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, Buffer.from(shot.result.data, 'base64'));
    try { await cdp.send('Browser.close'); } catch { /* closing */ }
    cdp.close();
  } finally {
    await sleep(500);
    try { proc.kill(); } catch { /* gone */ }
    await sleep(300);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
}

const RUNNERS = { chrome: runChromium, edge: runChromium, firefox: runFirefox };

module.exports = { findBrowser, RUNNERS, screenshotChromium };
