const CACHE_NAME = "usta-shell-v55";
const APP_SHELL = ["./", "./index.html?v=54", "./usta-market.css?v=54", "./usta-auth.css?v=54", "./usta-redesign.css?v=54", "./usta-visual-v2.css?v=54", "./usta-blue-theme.css?v=54", "./usta-features.css?v=54", "./usta-glass.css?v=54", "./usta-pro.css?v=54", "./usta-listing-gallery.css?v=54", "./usta-social.css?v=54", "./usta-reference-redesign.css?v=54", "./usta-v38-glass-social.css?v=54", "./config.js?v=54", "./usta-auth.js?v=54", "./usta-market.js?v=54", "./usta-social.js?v=54", "./manifest.webmanifest?v=54", "./icon.svg?v=54", "./privacy-policy.html?v=54", "./assets/categories/cement.svg?v=54", "./assets/categories/bricks.svg?v=54", "./assets/categories/tools.svg?v=54", "./assets/categories/furniture.svg?v=54"];
self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=54") : Response.error()))));
});
