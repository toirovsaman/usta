const CACHE_NAME = "usta-shell-v53";
const APP_SHELL = ["./", "./index.html?v=53", "./usta-market.css?v=53", "./usta-auth.css?v=53", "./usta-redesign.css?v=53", "./usta-visual-v2.css?v=53", "./usta-blue-theme.css?v=53", "./usta-features.css?v=53", "./usta-glass.css?v=53", "./usta-pro.css?v=53", "./usta-listing-gallery.css?v=53", "./usta-social.css?v=53", "./usta-reference-redesign.css?v=53", "./usta-v38-glass-social.css?v=53", "./config.js?v=53", "./usta-auth.js?v=53", "./usta-market.js?v=53", "./usta-social.js?v=53", "./manifest.webmanifest?v=53", "./icon.svg?v=53", "./privacy-policy.html?v=53", "./assets/categories/cement.svg?v=53", "./assets/categories/bricks.svg?v=53", "./assets/categories/tools.svg?v=53", "./assets/categories/furniture.svg?v=53"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=53") : Response.error()))));
});

self.addEventListener("message", event => { if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting(); });
