const CACHE_NAME = "usta-shell-v88";
const APP_SHELL = [
  "./", "./index.html?v=78&rev=88", "./privacy-policy.html?v=78",
  "./usta-market.css?v=78&rev=88", "./usta-auth.css?v=78&rev=88",
  "./usta-redesign.css?v=78&rev=88", "./usta-visual-v2.css?v=78&rev=88",
  "./usta-blue-theme.css?v=78&rev=88", "./usta-features.css?v=78&rev=88",
  "./usta-glass.css?v=78&rev=88", "./usta-pro.css?v=78&rev=88",
  "./usta-listing-gallery.css?v=78&rev=88", "./usta-social.css?v=78&rev=88",
  "./usta-reference-redesign.css?v=78&rev=88", "./usta-v38-glass-social.css?v=78&rev=88",
  "./usta-chat-screen.css?v=78&rev=88",
  "./config.js?v=78&rev=88", "./usta-auth.js?v=78&rev=88",
  "./usta-market.js?v=78&rev=88", "./usta-social.js?v=78&rev=88",
  "./manifest.webmanifest?v=78", "./icon.svg?v=78",
  "./assets/categories/cement.svg?v=78", "./assets/categories/bricks.svg?v=78",
  "./assets/categories/tools.svg?v=78", "./assets/categories/furniture.svg?v=78"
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
      cached || network.catch(() => caches.match("./index.html?v=78&rev=88")).then(fallback => fallback || Response.error())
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
