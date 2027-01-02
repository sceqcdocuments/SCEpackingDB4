/* Southern Coast Exports (Pvt) Ltd - Offline-First Service Worker */
const CACHE_NAME = 'sce-packing-v15';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './vendor/dexie.min.js',
  './vendor/tailwindcss.js',
  './assets/logo.jpg',
  './assets/background.jpg',
  './js/utils.js',
  './js/inspection-matrix.js',
  './js/auth.js',
  './js/db.js',
  './js/sync.js',
  './js/print.js',
  './js/modules/dashboard.js',
  './js/modules/po.js',
  './js/modules/grn.js',
  './js/modules/issue.js',
  './js/modules/returns.js',
  './js/modules/traceback.js',
  './js/modules/masterdata.js',
  './js/modules/users.js',
  './js/modules/settings.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  // Never cache live Cloud Sync API calls or cross-origin requests
  if (reqUrl.origin !== self.location.origin || reqUrl.pathname.startsWith('/api/')) {
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((resp) => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return resp;
      }).catch(() => cached);
    })
  );
});
