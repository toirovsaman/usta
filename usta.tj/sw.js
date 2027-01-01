const CACHE_NAME = "usta-shell-v38";
const APP_SHELL = ["./", "./index.html?v=38", "./usta-market.css?v=38", "./usta-auth.css?v=38", "./usta-redesign.css?v=38", "./usta-visual-v2.css?v=38", "./usta-blue-theme.css?v=38", "./usta-features.css?v=38", "./usta-glass.css?v=38", "./usta-pro.css?v=38", "./usta-listing-gallery.css?v=38", "./usta-social.css?v=38", "./usta-reference-redesign.css?v=38", "./usta-instagram-feed.css?v=38", "./config.js?v=38", "./usta-auth.js?v=38", "./usta-market.js?v=38", "./usta-social.js?v=38", "./manifest.webmanifest?v=38", "./icon.svg?v=38", "./privacy-policy.html?v=38", "./assets/categories/cement.svg?v=38", "./assets/categories/bricks.svg?v=38", "./assets/categories/tools.svg?v=38", "./assets/categories/furniture.svg?v=38"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=38") : Response.error()))));
});
