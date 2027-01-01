const CACHE_NAME = "usta-shell-v33";
const APP_SHELL = ["./", "./index.html?v=33", "./usta-market.css?v=33", "./usta-auth.css?v=33", "./usta-redesign.css?v=33", "./usta-visual-v2.css?v=33", "./usta-blue-theme.css?v=33", "./usta-features.css?v=33", "./usta-glass.css?v=33", "./usta-pro.css?v=33", "./usta-listing-gallery.css?v=33", "./usta-social.css?v=33", "./usta-reference-redesign.css?v=33", "./config.js?v=33", "./usta-auth.js?v=33", "./usta-market.js?v=33", "./usta-social.js?v=33", "./manifest.webmanifest?v=33", "./icon.svg?v=33", "./privacy-policy.html?v=33", "./assets/categories/cement.svg?v=33", "./assets/categories/bricks.svg?v=33", "./assets/categories/tools.svg?v=33", "./assets/categories/furniture.svg?v=33"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=33") : Response.error()))));
});
