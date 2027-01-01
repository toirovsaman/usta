const CACHE_NAME = "usta-shell-v49";
const APP_SHELL = ["./", "./index.html?v=49", "./usta-market.css?v=49", "./usta-auth.css?v=49", "./usta-redesign.css?v=49", "./usta-visual-v2.css?v=49", "./usta-blue-theme.css?v=49", "./usta-features.css?v=49", "./usta-glass.css?v=49", "./usta-pro.css?v=49", "./usta-listing-gallery.css?v=49", "./usta-social.css?v=49", "./usta-reference-redesign.css?v=49", "./usta-v38-glass-social.css?v=49", "./config.js?v=49", "./usta-auth.js?v=49", "./usta-market.js?v=49", "./usta-social.js?v=49", "./manifest.webmanifest?v=49", "./icon.svg?v=49", "./privacy-policy.html?v=49", "./assets/categories/cement.svg?v=49", "./assets/categories/bricks.svg?v=49", "./assets/categories/tools.svg?v=49", "./assets/categories/furniture.svg?v=49"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=49") : Response.error()))));
});
