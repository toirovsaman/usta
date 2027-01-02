const CACHE_NAME = "usta-shell-v71";
const APP_SHELL = ["./", "./index.html?v=71", "./usta-market.css?v=71", "./usta-auth.css?v=71", "./usta-redesign.css?v=71", "./usta-visual-v2.css?v=71", "./usta-blue-theme.css?v=71", "./usta-features.css?v=71", "./usta-glass.css?v=71", "./usta-pro.css?v=71", "./usta-listing-gallery.css?v=71", "./usta-social.css?v=71", "./usta-reference-redesign.css?v=71", "./usta-v38-glass-social.css?v=71", "./config.js?v=71", "./usta-auth.js?v=71", "./usta-market.js?v=71", "./usta-social.js?v=71", "./manifest.webmanifest?v=71", "./icon.svg?v=71", "./privacy-policy.html?v=71", "./assets/categories/cement.svg?v=71", "./assets/categories/bricks.svg?v=71", "./assets/categories/tools.svg?v=71", "./assets/categories/furniture.svg?v=71"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=71") : Response.error()))));
});
