/**
 * ChargeShare India — Static Map Tile & Config Cache Service Worker
 * Caches ONLY static map tiles and Leaflet assets.
 * NEVER caches dynamic application data (/api/db/*, /api/chargers/*, /api/bookings*, HTML).
 */
const MAP_CACHE_NAME = 'cs-map-tiles-v1';
const CACHEABLE_HOSTS = [
  'server.arcgisonline.com',
  'tile.openstreetmap.fr',
  'a.tile.openstreetmap.fr',
  'b.tile.openstreetmap.fr',
  'c.tile.openstreetmap.fr',
  'unpkg.com'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== MAP_CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let reqUrl;
  try {
    reqUrl = new URL(req.url);
  } catch (_) {
    return;
  }

  // Strictly bypass dynamic APIs and HTML documents
  if (
    reqUrl.pathname.startsWith('/api/db/') ||
    reqUrl.pathname.startsWith('/api/chargers') ||
    reqUrl.pathname.startsWith('/api/bookings') ||
    reqUrl.pathname.startsWith('/api/notifications') ||
    req.destination === 'document'
  ) {
    return;
  }

  const isCacheableMapAsset =
    CACHEABLE_HOSTS.includes(reqUrl.hostname) ||
    reqUrl.pathname === '/api/map-config';

  if (!isCacheableMapAsset) return;

  event.respondWith(
    caches.open(MAP_CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req);
      if (cached) {
        // Revalidate /api/map-config in background so style updates propagate
        if (reqUrl.pathname === '/api/map-config') {
          fetch(req).then((fresh) => {
            if (fresh && fresh.ok) cache.put(req, fresh.clone());
          }).catch(() => {});
        }
        return cached;
      }

      const networkRes = await fetch(req);
      if (networkRes && (networkRes.ok || networkRes.type === 'opaque')) {
        cache.put(req, networkRes.clone());
      }
      return networkRes;
    })
  );
});
