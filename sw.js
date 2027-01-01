/* Makes RetroVerse installable. Always asks the network first, so updates show
   at once; the saved copy is only used when there is no connection. */
'use strict';
const CACHE = 'retroverse-v1';
const SHELL = ['./', 'index.html', 'platform/app.css', 'platform/catalog.js', 'platform/store.js', 'platform/app.js', 'platform/install.js', 'platform/music.js', 'assets/icons/icon-192.png', 'assets/icons/logo.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(req).then((res) => {
    if (res.status === 200) {
      const copy = res.clone();
      e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)));
    }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || Response.error())));
});
