const CACHE_NAME = "usta-shell-v35";
const APP_SHELL = ["./", "./index.html?v=35", "./usta-market.css?v=35", "./usta-auth.css?v=35", "./usta-redesign.css?v=35", "./usta-visual-v2.css?v=35", "./usta-blue-theme.css?v=35", "./usta-features.css?v=35", "./usta-glass.css?v=35", "./usta-pro.css?v=35", "./usta-listing-gallery.css?v=35", "./usta-social.css?v=35", "./usta-reference-redesign.css?v=35", "./config.js?v=35", "./usta-auth.js?v=35", "./usta-market.js?v=35", "./usta-social.js?v=35", "./manifest.webmanifest?v=35", "./icon.svg?v=35", "./privacy-policy.html?v=35", "./assets/categories/cement.svg?v=35", "./assets/categories/bricks.svg?v=35", "./assets/categories/tools.svg?v=35", "./assets/categories/furniture.svg?v=35"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=35") : Response.error()))));
});
