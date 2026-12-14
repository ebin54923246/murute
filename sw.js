/* MyRoute 3D v2.0 service worker (experimental prototype): keeps the app, map style, fonts and map tiles
   so the map can still show (as far as possible) when the internet drops. */
const APP = 'mr-app-v2.0', MAP = 'mr-map-v1';
const LIBS = ['https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js',
              'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css',
              'https://tiles.openfreemap.org/styles/liberty'];
const MAP_HOSTS = ['tiles.openfreemap.org', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(Promise.all([
    caches.open(APP).then(c => c.addAll(['./', './index.html', './manifest.json']).catch(() => {})),
    caches.open(MAP).then(c => Promise.all(LIBS.map(u => fetch(u).then(r => r.ok && c.put(u, r)).catch(() => {}))))
  ]));
  self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mr-app-') && k !== APP).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // app page: network first, fall back to saved copy when offline
  if (url.origin === self.location.origin) {
    e.respondWith(fetch(req).then(r => {
      const copy = r.clone(); caches.open(APP).then(c => c.put(req, copy)); return r;
    }).catch(() => caches.match(req).then(r => r || caches.match('./index.html'))));
    return;
  }

  // map tiles, style, fonts, library: saved copy first, then network (and save it)
  if (MAP_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.open(MAP).then(c => c.match(req.url).then(hit => hit ||
      fetch(req).then(r => { if (r.ok) c.put(req.url, r.clone()); return r; }))));
  }
  // routing / search servers are never cached: they need live internet
});
