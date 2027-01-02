const CACHE_NAME = "usta-shell-v73";
const APP_SHELL = ["./", "./index.html?v=73", "./usta-market.css?v=73", "./usta-auth.css?v=73", "./usta-redesign.css?v=73", "./usta-visual-v2.css?v=73", "./usta-blue-theme.css?v=73", "./usta-features.css?v=73", "./usta-glass.css?v=73", "./usta-pro.css?v=73", "./usta-listing-gallery.css?v=73", "./usta-social.css?v=73", "./usta-reference-redesign.css?v=73", "./usta-v38-glass-social.css?v=73", "./config.js?v=73", "./usta-auth.js?v=73", "./usta-market.js?v=73", "./usta-social.js?v=73", "./manifest.webmanifest?v=73", "./icon.svg?v=73", "./privacy-policy.html?v=73", "./assets/categories/cement.svg?v=73", "./assets/categories/bricks.svg?v=73", "./assets/categories/tools.svg?v=73", "./assets/categories/furniture.svg?v=73"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=73") : Response.error()))));
});
