const CACHE_NAME = "usta-shell-v67";
const APP_SHELL = ["./", "./index.html?v=67", "./usta-market.css?v=67", "./usta-auth.css?v=67", "./usta-redesign.css?v=67", "./usta-visual-v2.css?v=67", "./usta-blue-theme.css?v=67", "./usta-features.css?v=67", "./usta-glass.css?v=67", "./usta-pro.css?v=67", "./usta-listing-gallery.css?v=67", "./usta-social.css?v=67", "./usta-reference-redesign.css?v=67", "./usta-v38-glass-social.css?v=67", "./config.js?v=67", "./usta-auth.js?v=67", "./usta-market.js?v=67", "./usta-social.js?v=67", "./manifest.webmanifest?v=67", "./icon.svg?v=67", "./privacy-policy.html?v=67", "./assets/categories/cement.svg?v=67", "./assets/categories/bricks.svg?v=67", "./assets/categories/tools.svg?v=67", "./assets/categories/furniture.svg?v=67"];
self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  const networkRequest = request.mode === "navigate" ? new Request(request, { cache: "no-store" }) : request;
  event.respondWith(fetch(networkRequest).then(response => {
    if (response && response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
    }
    return response;
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=67") : Response.error()))));
});
