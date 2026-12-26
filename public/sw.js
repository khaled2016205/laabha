// LAABHA PWA service worker — app-shell cache + offline fallback.
// Strategy:
//  - navigation requests: network-first, fallback to cached page (or /offline)
//  - static assets (_next/static, /qimg, icons, manifest): stale-while-revalidate
//  - never intercept Socket.IO (/socket.io/) or API POSTs
const VERSION = "laabha-v3";
// Critical pages first (cached before install resolves), then the rest in the background.
const SHELL_CRITICAL = ["/", "/local", "/offline"];
const SHELL_EXTRA = ["/create", "/join", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png", "/icon-maskable-512.png", "/apple-touch-icon.png"];

// fetch with a couple of retries (quick tunnels can return transient 5xx)
async function fetchRetry(url, tries = 3) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(new Request(url, { cache: "reload" }));
      if (res && res.ok) return res;
      lastErr = new Error("status " + (res && res.status));
    } catch (e) { lastErr = e; }
    await new Promise((r) => setTimeout(r, 600 * (i + 1)));
  }
  throw lastErr || new Error("fetch failed");
}

async function cacheUrls(cache, urls) {
  await Promise.allSettled(urls.map(async (u) => {
    try { const res = await fetchRetry(u); await cache.put(u, res.clone()); } catch (e) { /* skip */ }
  }));
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cacheUrls(cache, SHELL_CRITICAL);   // must be ready for offline /local
    void cacheUrls(cache, SHELL_EXTRA);     // best-effort extras in the background
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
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
        if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => { }); }
        return res;
      }).catch(async () => {
        const hit = await caches.match(req);
        if (hit) return hit;
        const bare = await caches.match(url.pathname);
        if (bare) return bare;
        return (await caches.match("/offline")) || (await caches.match("/")) || new Response("offline", { status: 503 });
      })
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
      if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => { }); }
      return res;
    }).catch(() => caches.match(req))
  );
});
