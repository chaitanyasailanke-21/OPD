// Government Hospital TriageIQ — Service Worker (V10 PWA offline)
// Cache-first strategy for static assets; network-first for API calls.
// Offline: serve cached pages with staleness indicator.

const CACHE_NAME = 'triageiq-v1';
const CACHE_ASSETS = [
  '/',
  '/index.html',
  '/offline',
  '/manifest.webmanifest',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CACHE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Skip non-GET, non-HTTP(S), and API calls (network-only)
  if (event.request.method !== 'GET') return;
  if (!url.protocol.startsWith('http')) return;
  if (url.pathname.startsWith('/api/') || url.hostname.includes('firebaseio') || url.hostname.includes('googleapis')) return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      const networkFetch = fetch(event.request).then(response => {
        if (response.ok) {
          caches.open(CACHE_NAME).then(c => c.put(event.request, response.clone()));
        }
        return response;
      });
      return cached ?? networkFetch;
    }).catch(() => caches.match('/offline'))
  );
});