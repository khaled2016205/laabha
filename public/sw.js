// LAABHA PWA service worker — app-shell cache + offline fallback.
// Strategy:
//  - navigation requests: network-first, fallback to cached page (or /offline)
//  - static assets (_next/static, /qimg, icons, manifest): stale-while-revalidate
//  - never intercept Socket.IO (/socket.io/) or API POSTs
const VERSION = "laabha-v1";
const SHELL = [
  "/",
  "/local",
  "/create",
  "/join",
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-512.png",
  "/apple-touch-icon.png",
  "/offline",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => Promise.allSettled(SHELL.map((u) => cache.add(new Request(u, { cache: "reload" }))))).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

function isStatic(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/qimg/") || /\.(png|svg|ico|css|js|webmanifest|woff2?)$/.test(url.pathname);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // never touch socket.io / api POSTs
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // let external requests pass
  if (url.pathname.startsWith("/socket.io")) return;

  // navigation → network first, cached fallback
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => { });
        return res;
      }).catch(() => caches.match(req).then((hit) => hit || caches.match("/offline") || caches.match("/")))
    );
    return;
  }

  // static assets → stale-while-revalidate
  if (isStatic(url)) {
    event.respondWith(
      caches.match(req).then((hit) => {
        const net = fetch(req).then((res) => {
          if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => { }); }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }

  // other same-origin GET (RSC payloads etc.) → network first, cache fallback
  event.respondWith(
    fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => { });
      return res;
    }).catch(() => caches.match(req))
  );
});
