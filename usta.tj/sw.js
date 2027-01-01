const CACHE_NAME = "usta-shell-v34";
const APP_SHELL = ["./", "./index.html?v=34", "./usta-market.css?v=34", "./usta-auth.css?v=34", "./usta-redesign.css?v=34", "./usta-visual-v2.css?v=34", "./usta-blue-theme.css?v=34", "./usta-features.css?v=34", "./usta-glass.css?v=34", "./usta-pro.css?v=34", "./usta-listing-gallery.css?v=34", "./usta-social.css?v=34", "./usta-reference-redesign.css?v=34", "./config.js?v=34", "./usta-auth.js?v=34", "./usta-market.js?v=34", "./usta-social.js?v=34", "./manifest.webmanifest?v=34", "./icon.svg?v=34", "./privacy-policy.html?v=34", "./assets/categories/cement.svg?v=34", "./assets/categories/bricks.svg?v=34", "./assets/categories/tools.svg?v=34", "./assets/categories/furniture.svg?v=34"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=34") : Response.error()))));
});
