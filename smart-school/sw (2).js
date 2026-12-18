/* Smart School service worker: fast repeat visits + offline fallback.
   Never caches the API, uploads, Firebase or exam traffic (always live). */
const VERSION = 'ss-v5';
const SHELL = ['./', 'index.html', 'offline.html', 'assets/theme.css', 'assets/core.js', 'assets/db-client.js', 'assets/i18n.js', 'assets/i18n-pages.js', 'assets/bg-engine.js', 'assets/nour.js', 'assets/icons/icon-192.png'];
const CDN = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin === location.origin && (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/'))) return;   // always live
  if (req.mode === 'navigate') {                                   // pages: network first, cached copy if offline
    e.respondWith(fetch(req).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return r; })
      .catch(() => caches.match(req).then(m => m || caches.match('offline.html'))));
    return;
  }
  if (url.origin === location.origin || CDN.includes(url.hostname)) {   // static assets: stale-while-revalidate
    e.respondWith(caches.match(req).then(hit => {
      const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return r; }).catch(() => hit);
      return hit || net;
    }));
  }
});
