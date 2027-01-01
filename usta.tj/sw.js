const CACHE_NAME = "usta-shell-v51";
const APP_SHELL = ["./", "./index.html?v=51", "./usta-market.css?v=51", "./usta-auth.css?v=51", "./usta-redesign.css?v=51", "./usta-visual-v2.css?v=51", "./usta-blue-theme.css?v=51", "./usta-features.css?v=51", "./usta-glass.css?v=51", "./usta-pro.css?v=51", "./usta-listing-gallery.css?v=51", "./usta-social.css?v=51", "./usta-reference-redesign.css?v=51", "./usta-v38-glass-social.css?v=51", "./config.js?v=51", "./usta-auth.js?v=51", "./usta-market.js?v=51", "./usta-social.js?v=51", "./manifest.webmanifest?v=51", "./icon.svg?v=51", "./privacy-policy.html?v=51", "./assets/categories/cement.svg?v=51", "./assets/categories/bricks.svg?v=51", "./assets/categories/tools.svg?v=51", "./assets/categories/furniture.svg?v=51"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=51") : Response.error()))));
});
