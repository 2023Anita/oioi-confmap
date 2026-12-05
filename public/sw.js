/* OiOi ConfMap service worker: app shell + assets cache-first, API network-first (offline fallback). */
const VERSION = 'confmap-v1';
const SCOPE = new URL(self.registration.scope).pathname;
const SHELL = [SCOPE, SCOPE + 'manifest.webmanifest', SCOPE + 'favicon.svg', SCOPE + 'geo/countries-110m.geojson', SCOPE + 'geo/lights.json', SCOPE + 'api/v1/meta.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isApi = url.pathname.includes('/api/');
  const isDoc = req.mode === 'navigate';
  if (isApi || isDoc) {
    // network-first, fall back to cache (and to the shell for navigations)
    e.respondWith(fetch(req).then((res) => {
      const copy = res.clone();
      if (res.ok) caches.open(VERSION).then((c) => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req).then((r) => r || (isDoc ? caches.match(SCOPE) : Response.error()))));
    return;
  }
  // cache-first for hashed assets, flags, geo
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok && (url.pathname.includes('/assets/') || url.pathname.includes('/flags/') || url.pathname.includes('/geo/') || url.pathname.includes('/icons/'))) {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(req, copy));
    }
    return res;
  })));
});
