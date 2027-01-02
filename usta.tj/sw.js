const CACHE_NAME = "usta-shell-v77";
const APP_SHELL = ["./", "./index.html?v=77", "./usta-market.css?v=77", "./usta-auth.css?v=77", "./usta-redesign.css?v=77", "./usta-visual-v2.css?v=77", "./usta-blue-theme.css?v=77", "./usta-features.css?v=77", "./usta-glass.css?v=77", "./usta-pro.css?v=77", "./usta-listing-gallery.css?v=77", "./usta-social.css?v=77", "./usta-reference-redesign.css?v=77", "./usta-v38-glass-social.css?v=77", "./config.js?v=77", "./usta-auth.js?v=77", "./usta-market.js?v=77", "./usta-social.js?v=77", "./manifest.webmanifest?v=77", "./icon.svg?v=77", "./privacy-policy.html?v=77", "./assets/categories/cement.svg?v=77", "./assets/categories/bricks.svg?v=77", "./assets/categories/tools.svg?v=77", "./assets/categories/furniture.svg?v=77"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html?v=77") : Response.error()))));
});
