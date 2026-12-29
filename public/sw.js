/* ScholarSAT service worker: keeps the app's files, and an offline practice page, available with no connection.
   It never caches API calls or signed-in pages, so nobody sees another person's data. */
const VERSION = "v2";
const STATIC = `ss-static-${VERSION}`;
const PAGES = `ss-pages-${VERSION}`;
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(PAGES).then((c) => c.add(new Request(OFFLINE_URL, { redirect: "error" }))).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("ss-") && k !== STATIC && k !== PAGES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // Built files never change under the same name, so serve them from the cache first.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/fonts/") || /\.(?:woff2?|png|webp|svg|ico)$/.test(url.pathname)) {
    event.respondWith(
      caches.open(STATIC).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  if (req.mode === "navigate") {
    // Only the offline page is kept for later. Every other page goes to the network, and falls back to /offline.
    event.respondWith(
      fetch(req).then(
        (res) => {
          if (url.pathname === OFFLINE_URL && res.ok && !res.redirected) { const copy = res.clone(); caches.open(PAGES).then((c) => c.put(OFFLINE_URL, copy)); }
          return res;
        },
        async () => (await caches.match(OFFLINE_URL, { cacheName: PAGES })) || Response.error(),
      ),
    );
  }
});
