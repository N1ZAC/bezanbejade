/* شتاب — service worker (offline cache, network-first for HTML) */
const VERSION = 'shtab-v6.6.0';
const ASSETS = [
  './',
  './index.html',
  './css/style.css?v=11',
  './js/core.js?v=11',
  './js/eitaa.js?v=11',
  './js/audio.js?v=11',
  './js/art.js?v=11',
  './js/vendor/three.min.js?v=11',
  './js/world-models.js?v=11',
  './js/garage3d.js?v=11',
  './js/world.js?v=11',
  './js/game.js?v=11',
  './js/ui.js?v=11',
  './js/boot.js?v=11',
  './manifest.json?v=11',
  './Shabnam.woff2?v=11',
  './assets/niline.png?v=11'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSION).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // network-first for everything (so new builds show up on the very next open), cache fallback offline
  e.respondWith(
    fetch(req).then((res) => {
      if (res && res.status === 200) {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(req).then((r) => r ||
      (req.mode === 'navigate' ? caches.match('./index.html') : caches.match(req, { ignoreSearch: true }))
    ).then((r) => r || new Response('', { status: 504, statusText: 'offline' })))
  );
});
