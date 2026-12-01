// Service worker: кэширует всё приложение при первом запуске,
// дальше игра открывается без интернета. Чтобы выкатить обновление,
// поменяй номер версии в CACHE.
const CACHE = 'constellations-v1';

const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Сначала кэш (мгновенно и офлайн), параллельно тихо обновляем копию из сети.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(handle(event, req));
});

async function handle(event, req) {
  const cached = await caches.match(req, { ignoreSearch: true });

  const refresh = fetch(req)
    .then((res) => {
      if (!res || !res.ok) return res;
      const copy = res.clone();
      return caches.open(CACHE).then((c) => c.put(req, copy)).then(() => res);
    })
    .catch(() => null);

  if (cached) {
    event.waitUntil(refresh);
    return cached;
  }
  const res = await refresh;
  if (res) return res;
  if (req.mode === 'navigate') {
    const page = await caches.match('./index.html');
    if (page) return page;
  }
  return Response.error();
}
