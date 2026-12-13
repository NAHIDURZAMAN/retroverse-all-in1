#!/usr/bin/env node
/* =========================================================
   Local web server for the whole collection
   ---------------------------------------------------------
   Serves this repository at http://localhost:8000 so every
   game shares one "origin" (needed later for the platform's
   total score) and features that need http:// work.

   No installs needed: only Node.js built-in modules.
   Works the same on Windows and Linux.

   Usage:
     node tools/serve.js            → http://localhost:8000
     node tools/serve.js --port 3000
     node tools/serve.js --lan      → also reachable from your
                                       phone on the same Wi-Fi
   ========================================================= */

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = path.resolve(__dirname, '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.webmanifest': 'application/manifest+json',
};

function escapeHtml(text) {
  return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

/** A simple clickable folder listing (used until the hub has an index.html). */
function sendListing(res, dir, urlPath) {
  const entries = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => !e.name.startsWith('.') && e.name !== 'node_modules')
    .sort((a, b) => b.isDirectory() - a.isDirectory() || a.name.localeCompare(b.name));
  const items = entries
    .map((e) => {
      const name = e.name + (e.isDirectory() ? '/' : '');
      return `<li><a href="${encodeURI(urlPath + name)}">${escapeHtml(name)}</a></li>`;
    })
    .join('\n');
  const up = urlPath !== '/' ? '<li><a href="../">../</a></li>' : '';
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(`<!DOCTYPE html><meta charset="utf-8"><title>${escapeHtml(urlPath)}</title>
<style>body{font:16px system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem}li{margin:.3rem 0}</style>
<h1>${escapeHtml(urlPath)}</h1><ul>${up}${items}</ul>`);
}

/**
 * Creates the server. `extraRoute(req, res)` may handle a request itself
 * and return true (the test runner uses this for its test pages).
 */
function createServer({ root = ROOT, extraRoute = null } = {}) {
  return http.createServer((req, res) => {
    if (extraRoute && extraRoute(req, res)) return;

    let urlPath;
    try {
      urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      res.writeHead(400).end('Bad request');
      return;
    }

    // Never serve anything outside the repository
    const filePath = path.resolve(root, '.' + urlPath);
    if (filePath !== root && !filePath.startsWith(root + path.sep)) {
      res.writeHead(403).end('Forbidden');
      return;
    }

    fs.stat(filePath, (err, stats) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404: not found');
        return;
      }
      if (stats.isDirectory()) {
        if (!urlPath.endsWith('/')) {
          res.writeHead(301, { Location: encodeURI(urlPath + '/') }).end();
          return;
        }
        const index = path.join(filePath, 'index.html');
        if (fs.existsSync(index)) {
          sendFile(res, index);
        } else {
          sendListing(res, filePath, urlPath);
        }
        return;
      }
      sendFile(res, filePath);
    });
  });
}

function sendFile(res, filePath) {
  const type = MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
  // no-store: you always see your latest change after a refresh
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  fs.createReadStream(filePath).pipe(res);
}

/** IPv4 addresses of this computer on the local network (for phones). */
function lanAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal)
    .map((a) => a.address);
}

module.exports = { createServer };

// ---------- Run from the command line ----------
if (require.main === module) {
  const args = process.argv.slice(2);
  const lan = args.includes('--lan');
  const portIndex = args.indexOf('--port');
  let port = portIndex >= 0 ? Number(args[portIndex + 1]) : 8000;
  const host = lan ? '0.0.0.0' : '127.0.0.1';
  const server = createServer();

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && port < 8100) {
      console.log(`Port ${port} is busy, trying ${port + 1}…`);
      port += 1;
      server.listen(port, host);
    } else {
      console.error(err.message);
      process.exit(1);
    }
  });

  server.on('listening', () => {
    console.log('\n  🕹️  My Game Collection is running\n');
    console.log(`  On this computer:  http://localhost:${port}/`);
    if (lan) {
      for (const ip of lanAddresses()) console.log(`  On your phone:     http://${ip}:${port}/   (same Wi-Fi)`);
    } else {
      console.log('  Phone testing:     run with --lan  (npm run serve:lan)');
    }
    console.log('\n  Press Ctrl+C to stop.\n');
  });

  server.listen(port, host);
}
