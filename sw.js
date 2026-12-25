/* Keeps the booth page and its helper libraries on the iPad so it still opens without internet. */
var CACHE = 'photobooth-v4';

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      /* add each file on its own so one missing file does not stop the rest */
      return Promise.all(['./', './index.html', './manifest.webmanifest', './apple-touch-icon.png', './design-balloons.png', './design-greengold.png'].map(function (u) {
        return c.add(u).catch(function () {});
      }));
    }).catch(function () {})
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  var own = url.origin === self.location.origin;
  var cdn = url.hostname === 'cdn.jsdelivr.net';
  if (!own && !cdn) return;

  e.respondWith((async function () {
    var cache = await caches.open(CACHE);
    if (cdn) {
      /* libraries never change at these addresses: use the saved copy first */
      var hit = await cache.match(url.href);
      if (hit) return hit;
      var res = await fetch(new Request(url.href, { mode: 'cors', credentials: 'omit' }));
      if (res.ok) cache.put(url.href, res.clone());
      return res;
    }
    /* our own files: newest copy when online, saved copy when offline */
    try {
      var net = await fetch(req);
      if (net.ok) cache.put(req, net.clone());
      return net;
    } catch (err) {
      var saved = await cache.match(req, { ignoreSearch: true });
      if (!saved && req.mode === 'navigate') saved = await cache.match('./index.html');
      if (saved) return saved;
      throw err;
    }
  })());
});
