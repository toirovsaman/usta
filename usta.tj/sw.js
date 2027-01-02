const CACHE_NAME = "usta-shell-v78";
const APP_SHELL = [
  "./", "./index.html?v=77&rev=78",
  "./usta-market.css?v=77&rev=78", "./usta-auth.css?v=77&rev=78",
  "./usta-redesign.css?v=77&rev=78", "./usta-visual-v2.css?v=77&rev=78",
  "./usta-blue-theme.css?v=77&rev=78", "./usta-features.css?v=77&rev=78",
  "./usta-glass.css?v=77&rev=78", "./usta-pro.css?v=77&rev=78",
  "./usta-listing-gallery.css?v=77&rev=78", "./usta-social.css?v=77&rev=78",
  "./usta-reference-redesign.css?v=77&rev=78", "./usta-v38-glass-social.css?v=77&rev=78",
  "./config.js?v=77&rev=78", "./usta-auth.js?v=77&rev=78",
  "./usta-market.js?v=77&rev=78", "./usta-social.js?v=77&rev=78",
  "./manifest.webmanifest?v=77", "./icon.svg?v=77"
];
self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith("usta-shell-") && key !== CACHE_NAME).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      const refresh = fetch(new Request(request, {cache:"no-store"})).then(response => {
        if (response && response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
        return response;
      }).catch(() => cached || caches.match("./index.html?v=77&rev=78") || Response.error());
      if (cached) {
        event.waitUntil(refresh.then(() => undefined));
        return cached;
      }
      return refresh;
    })());
    return;
  }
  if (!["style","script","image","font"].includes(request.destination)) return;
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) {
      event.waitUntil(fetch(request).then(response => {
        if (response && response.ok) return caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
      }).catch(() => {}));
      return cached;
    }
    const response = await fetch(request);
    if (response && response.ok) event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone())));
    return response;
  })());
});
