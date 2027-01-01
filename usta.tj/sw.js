const CACHE_NAME = "usta-shell-v22";
const APP_SHELL = ["./", "./index.html", "./usta-market.css", "./usta-auth.css", "./usta-redesign.css", "./usta-visual-v2.css", "./usta-blue-theme.css", "./usta-features.css", "./usta-glass.css", "./usta-pro.css", "./usta-listing-gallery.css", "./usta-social.css", "./usta-reference-redesign.css", "./config.js", "./usta-auth.js", "./usta-market.js", "./usta-social.js", "./manifest.webmanifest", "./icon.svg", "./privacy-policy.html", "./assets/categories/cement.svg", "./assets/categories/bricks.svg", "./assets/categories/tools.svg", "./assets/categories/furniture.svg"];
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
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html") : Response.error()))));
});
