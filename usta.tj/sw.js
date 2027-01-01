const CACHE_NAME = "usta-shell-v60";
const APP_SHELL = ["./", "./index.html?v=60", "./usta-market.css?v=60", "./usta-auth.css?v=60", "./usta-redesign.css?v=60", "./usta-visual-v2.css?v=60", "./usta-blue-theme.css?v=60", "./usta-features.css?v=60", "./usta-glass.css?v=60", "./usta-pro.css?v=60", "./usta-listing-gallery.css?v=60", "./usta-social.css?v=60", "./usta-reference-redesign.css?v=60", "./usta-v38-glass-social.css?v=60", "./config.js?v=60", "./usta-auth.js?v=60", "./usta-market.js?v=60", "./usta-social.js?v=60", "./manifest.webmanifest?v=60", "./icon.svg?v=60", "./privacy-policy.html?v=60", "./assets/categories/cement.svg?v=60", "./assets/categories/bricks.svg?v=60", "./assets/categories/tools.svg?v=60", "./assets/categories/furniture.svg?v=60"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=60") : Response.error()))));
});
