const CACHE_NAME = "usta-shell-v47";
const APP_SHELL = ["./", "./index.html?v=47", "./usta-market.css?v=37", "./usta-auth.css?v=37", "./usta-redesign.css?v=37", "./usta-visual-v2.css?v=37", "./usta-blue-theme.css?v=37", "./usta-features.css?v=37", "./usta-glass.css?v=37", "./usta-pro.css?v=37", "./usta-listing-gallery.css?v=37", "./usta-social.css?v=37", "./usta-reference-redesign.css?v=37", "./usta-v38-glass-social.css?v=47", "./config.js?v=37", "./usta-auth.js?v=47", "./usta-market.js?v=47", "./usta-social.js?v=47", "./manifest.webmanifest?v=37", "./icon.svg?v=37", "./privacy-policy.html?v=37", "./assets/categories/cement.svg?v=37", "./assets/categories/bricks.svg?v=37", "./assets/categories/tools.svg?v=37", "./assets/categories/furniture.svg?v=37"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=47") : Response.error()))));
});
