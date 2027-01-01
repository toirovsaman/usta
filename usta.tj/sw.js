const CACHE_NAME = "usta-shell-v36";
const APP_SHELL = ["./", "./index.html?v=36", "./usta-market.css?v=36", "./usta-auth.css?v=36", "./usta-redesign.css?v=36", "./usta-visual-v2.css?v=36", "./usta-blue-theme.css?v=36", "./usta-features.css?v=36", "./usta-glass.css?v=36", "./usta-pro.css?v=36", "./usta-listing-gallery.css?v=36", "./usta-social.css?v=36", "./usta-reference-redesign.css?v=36", "./config.js?v=36", "./usta-auth.js?v=36", "./usta-market.js?v=36", "./usta-social.js?v=36", "./manifest.webmanifest?v=36", "./icon.svg?v=36", "./privacy-policy.html?v=36", "./assets/categories/cement.svg?v=36", "./assets/categories/bricks.svg?v=36", "./assets/categories/tools.svg?v=36", "./assets/categories/furniture.svg?v=36"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=36") : Response.error()))));
});
