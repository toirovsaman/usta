const CACHE_NAME = "usta-shell-v52";
const APP_SHELL = ["./", "./index.html?v=52", "./usta-market.css?v=52", "./usta-auth.css?v=52", "./usta-redesign.css?v=52", "./usta-visual-v2.css?v=52", "./usta-blue-theme.css?v=52", "./usta-features.css?v=52", "./usta-glass.css?v=52", "./usta-pro.css?v=52", "./usta-listing-gallery.css?v=52", "./usta-social.css?v=52", "./usta-reference-redesign.css?v=52", "./usta-v38-glass-social.css?v=52", "./config.js?v=52", "./usta-auth.js?v=52", "./usta-market.js?v=52", "./usta-social.js?v=52", "./manifest.webmanifest?v=52", "./icon.svg?v=52", "./privacy-policy.html?v=52", "./assets/categories/cement.svg?v=52", "./assets/categories/bricks.svg?v=52", "./assets/categories/tools.svg?v=52", "./assets/categories/furniture.svg?v=52"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(request).then(response => {
    if (response && response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
    }
    return response;
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=52") : Response.error()))));
});

self.addEventListener("message", event => { if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting(); });
