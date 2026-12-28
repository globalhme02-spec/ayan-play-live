/* Ayan Play service worker.
   Intentionally conservative: API/auth traffic is NEVER cached, navigations are
   network-first (so a new deploy shows up immediately), and only same-origin
   static assets (icons, fonts, hashed JS/CSS) use stale-while-revalidate.
   The site stays fully usable in the browser with or without this worker. */
const CACHE = "ayanplay-static-v1";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Never intercept API or auth traffic.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/__manus")) return;

  // Page navigations: network-first, fall back to the cached shell when offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE);
        const cached = await cache.match("/");
        if (cached) return cached;
        throw new Error("offline");
      }),
    );
    return;
  }

  // Same-origin static assets: stale-while-revalidate.
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const network = fetch(request)
          .then((response) => {
            if (response && response.ok) cache.put(request, response.clone());
            return response;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
  }
});
