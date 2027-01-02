const CACHE_NAME = "usta-shell-v65";
const APP_SHELL = ["./", "./index.html?v=65", "./usta-market.css?v=65", "./usta-auth.css?v=65", "./usta-redesign.css?v=65", "./usta-visual-v2.css?v=65", "./usta-blue-theme.css?v=65", "./usta-features.css?v=65", "./usta-glass.css?v=65", "./usta-pro.css?v=65", "./usta-listing-gallery.css?v=65", "./usta-social.css?v=65", "./usta-reference-redesign.css?v=65", "./usta-v38-glass-social.css?v=65", "./config.js?v=65", "./usta-auth.js?v=65", "./usta-market.js?v=65", "./usta-social.js?v=65", "./manifest.webmanifest?v=65", "./icon.svg?v=65", "./privacy-policy.html?v=65", "./assets/categories/cement.svg?v=65", "./assets/categories/bricks.svg?v=65", "./assets/categories/tools.svg?v=65", "./assets/categories/furniture.svg?v=65"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=65") : Response.error()))));
});
