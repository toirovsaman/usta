const CACHE_NAME = "usta-shell-v89";
const APP_SHELL = [
  "./", "./index.html?v=79&rev=89", "./privacy-policy.html?v=79",
  "./usta-market.css?v=79&rev=89", "./usta-auth.css?v=79&rev=89",
  "./usta-chat-screen.css?v=79",
  "./usta-redesign.css?v=79&rev=89", "./usta-visual-v2.css?v=79&rev=89",
  "./usta-blue-theme.css?v=79&rev=89", "./usta-features.css?v=79&rev=89",
  "./usta-glass.css?v=79&rev=89", "./usta-pro.css?v=79&rev=89",
  "./usta-listing-gallery.css?v=79&rev=89", "./usta-social.css?v=79&rev=89",
  "./usta-reference-redesign.css?v=79&rev=89", "./usta-v38-glass-social.css?v=79&rev=89",
  "./config.js?v=79&rev=89", "./usta-auth.js?v=79&rev=89",
  "./usta-market.js?v=79&rev=89", "./usta-social.js?v=79&rev=89",
  "./manifest.webmanifest?v=79", "./icon.svg?v=79",
  "./assets/categories/cement.svg?v=79", "./assets/categories/bricks.svg?v=79",
  "./assets/categories/tools.svg?v=79", "./assets/categories/furniture.svg?v=79"
];
self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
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
    const network = fetch(new Request(request, {cache: "no-store"})).then(response => {
      if (response && response.ok) return caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone())).then(() => response);
      return response;
    });
    event.waitUntil(network.then(() => undefined).catch(() => undefined));
    event.respondWith(caches.match(request).then(cached =>
      cached || network.catch(() => caches.match("./index.html?v=79&rev=89")).then(fallback => fallback || Response.error())
    ));
    return;
  }
  if (!["style","script","image","font"].includes(request.destination)) return;
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response && response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
    }
    return response;
  })));
});
