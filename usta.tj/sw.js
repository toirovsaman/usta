const CACHE_NAME = "usta-shell-v29";
const APP_SHELL = ["./", "./index.html?v=29", "./usta-market.css?v=29", "./usta-auth.css?v=29", "./usta-redesign.css?v=29", "./usta-visual-v2.css?v=29", "./usta-blue-theme.css?v=29", "./usta-features.css?v=29", "./usta-glass.css?v=29", "./usta-pro.css?v=29", "./usta-listing-gallery.css?v=29", "./usta-social.css?v=29", "./usta-reference-redesign.css?v=29", "./config.js?v=29", "./usta-auth.js?v=29", "./usta-market.js?v=29", "./usta-social.js?v=29", "./manifest.webmanifest?v=29", "./icon.svg?v=29", "./privacy-policy.html?v=29", "./assets/categories/cement.svg?v=29", "./assets/categories/bricks.svg?v=29", "./assets/categories/tools.svg?v=29", "./assets/categories/furniture.svg?v=29"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=29") : Response.error()))));
});
