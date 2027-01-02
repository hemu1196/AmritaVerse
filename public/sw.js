/* AmritaVerse v12.2.0 offline shell:
   - Network-first for HTML navigations (ensuring returning visitors get the latest release),
     falling back to the cached shell when offline.
   - Cache-first (with background refresh) for versioned static same-origin GET assets.
   - Never caches Overpass / Open-Meteo / external API responses. */
const CACHE = 'amritaverse-v12.2.1-r2';
const CORE_ASSETS = ['./', './manifest.webmanifest', './icons/amritaverse-192.png', './icons/amritaverse-mark.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for document navigations so new deployments reach returning visitors immediately
  if (event.request.mode === 'navigate' || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put('./', copy));
          }
          return res;
        })
        .catch(() => caches.match(event.request).then((hit) => hit || caches.match('./'))),
    );
    return;
  }

  // Cache-first with stale-while-revalidate for versioned static assets
  event.respondWith(
    caches.match(event.request).then((hit) => {
      const network = fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || network;
    }),
  );
});
