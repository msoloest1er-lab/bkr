// BKR service worker v7: app files = network first (updates show right away), cached copy when offline.
// Face-tracking library and model (jsdelivr + Google storage) = cache first, so tracking also works offline after the first load.
// API calls (POST) and all other sites are never cached.
const CACHE = 'bkr-v7';
const LIBS = 'bkr-libs-1';
const FILES = ['./', './index.html', './vision.js', './vision-worker.js', './plus.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const LIB_HOSTS = ['https://cdn.jsdelivr.net/npm/@mediapipe/', 'https://cdn.jsdelivr.net/npm/@vladmandic/', 'https://storage.googleapis.com/mediapipe-models/'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== LIBS).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (LIB_HOSTS.some(h => req.url.startsWith(h))){
    e.respondWith(caches.open(LIBS).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }))));
    return;
  }
  if (new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(()=>{}); return res; })
    .catch(() => caches.match(req).then(r => r || caches.match('./index.html'))));
});
