const CACHE_NAME = "usta-shell-v30";
const APP_SHELL = ["./", "./index.html?v=30", "./usta-market.css?v=30", "./usta-auth.css?v=30", "./usta-redesign.css?v=30", "./usta-visual-v2.css?v=30", "./usta-blue-theme.css?v=30", "./usta-features.css?v=30", "./usta-glass.css?v=30", "./usta-pro.css?v=30", "./usta-listing-gallery.css?v=30", "./usta-social.css?v=30", "./usta-reference-redesign.css?v=30", "./config.js?v=30", "./usta-auth.js?v=30", "./usta-market.js?v=30", "./usta-social.js?v=30", "./manifest.webmanifest?v=30", "./icon.svg?v=30", "./privacy-policy.html?v=30", "./assets/categories/cement.svg?v=30", "./assets/categories/bricks.svg?v=30", "./assets/categories/tools.svg?v=30", "./assets/categories/furniture.svg?v=30"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=30") : Response.error()))));
});
