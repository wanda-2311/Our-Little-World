/* Cila Cakeland Service Worker — Offline App Shell & Static Caching */
var CACHE_NAME = 'cila-cakeland-v17';
var SHELL_ASSETS = [
  '/',
  '/index.html',
  '/admin.html',
  '/manifest.json',
  '/manifest-admin.json',
  '/config.js',
  '/css/tokens.css',
  '/css/main.css',
  '/css/receipt.css',
  '/css/admin.css',
  '/js/icons.js',
  '/js/utils.js',
  '/js/store.js',
  '/js/api.js',
  '/js/receipt.js',
  '/js/storefront.js',
  '/js/checkout.js',
  '/js/admin.js',
  '/js/admin-app.js',
  '/js/app.js',
  '/assets/logo.jpg'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(SHELL_ASSETS).catch(function () {
        return null;
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return null;
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  // Jangan cache request API Google Apps Script
  if (url.hostname.indexOf('script.google.com') !== -1 || url.hostname.indexOf('googleusercontent.com') !== -1) {
    return;
  }

  // Network-first untuk HTML & config.js agar selalu dapat update terbaru
  if (req.mode === 'navigate' || url.pathname === '/config.js') {
    event.respondWith(
      fetch(req)
        .then(function (res) {
          var clone = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, clone);
          });
          return res;
        })
        .catch(function () {
          return caches.match(req).then(function (cached) {
            return cached || caches.match('/index.html');
          });
        })
    );
    return;
  }

  // Stale-while-revalidate untuk aset statis
  event.respondWith(
    caches.match(req).then(function (cached) {
      var networkPromise = fetch(req)
        .then(function (res) {
          if (res && res.status === 200 && url.origin === self.location.origin) {
            var clone = res.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(req, clone);
            });
          }
          return res;
        })
        .catch(function () {
          return cached;
        });
      return cached || networkPromise;
    })
  );
});
