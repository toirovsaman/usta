const CACHE_NAME = "usta-shell-v59";
const APP_SHELL = ["./", "./index.html?v=58", "./usta-market.css?v=58", "./usta-auth.css?v=58", "./usta-redesign.css?v=58", "./usta-visual-v2.css?v=58", "./usta-blue-theme.css?v=58", "./usta-features.css?v=58", "./usta-glass.css?v=58", "./usta-pro.css?v=58", "./usta-listing-gallery.css?v=58", "./usta-social.css?v=58", "./usta-reference-redesign.css?v=58", "./usta-v38-glass-social.css?v=58", "./config.js?v=58", "./usta-auth.js?v=58", "./usta-market.js?v=58", "./usta-social.js?v=58", "./manifest.webmanifest?v=58", "./icon.svg?v=58", "./privacy-policy.html?v=58", "./assets/categories/cement.svg?v=58", "./assets/categories/bricks.svg?v=58", "./assets/categories/tools.svg?v=58", "./assets/categories/furniture.svg?v=58"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=58") : Response.error()))));
});
