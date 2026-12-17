const CACHE = 'mycoach-workout-v12';
const ASSETS = [
  './', './index.html', './app.js?v=10', './reorder.js?v=6',
  './manifest.webmanifest?v=10', './workout.json', './icon-clock-192.png', './icon-clock-512.png'
];
const entries = new Set(ASSETS.slice(0, 2).map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(path => new Request(new URL(path, self.registration.scope), {cache: 'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('mycoach-workout-') && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && entries.has(url.origin + url.pathname)) {
    event.respondWith(fetch(request, {cache: 'no-cache'}).catch(() => caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(request).then(response => response || fetch(request)));
});
