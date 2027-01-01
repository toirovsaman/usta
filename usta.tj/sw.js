const CACHE_NAME = "usta-shell-v39";
const APP_SHELL = ["./", "./index.html?v=39", "./usta-market.css?v=39", "./usta-auth.css?v=39", "./usta-redesign.css?v=39", "./usta-visual-v2.css?v=39", "./usta-blue-theme.css?v=39", "./usta-features.css?v=39", "./usta-glass.css?v=39", "./usta-pro.css?v=39", "./usta-listing-gallery.css?v=39", "./usta-social.css?v=39", "./usta-reference-redesign.css?v=39", "./usta-instagram-feed.css?v=39", "./config.js?v=39", "./usta-auth.js?v=39", "./usta-market.js?v=39", "./usta-social.js?v=39", "./manifest.webmanifest?v=39", "./icon.svg?v=39", "./privacy-policy.html?v=39", "./assets/categories/cement.svg?v=39", "./assets/categories/bricks.svg?v=39", "./assets/categories/tools.svg?v=39", "./assets/categories/furniture.svg?v=39"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=39") : Response.error()))));
});
