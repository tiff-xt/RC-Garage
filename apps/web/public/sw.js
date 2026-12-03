/*
 * RC Fleets service worker: lets pages that were opened before open again
 * with no signal.
 *
 * It is deliberately cautious. Every request goes to the network first, so
 * with a connection the site behaves exactly as it would without this file.
 * The saved copies are only used when the network fails. Nothing private is
 * saved here: garage data comes from another address and is never touched,
 * and the chat and shared-rig routes are left alone.
 */
const CACHE = "rc-fleets-pages-v1";

const OFFLINE_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline · RC Fleets</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#15171a;color:#f2f0eb;font-family:system-ui,sans-serif;padding:24px;box-sizing:border-box}
main{max-width:28rem}h1{font-size:1.75rem;margin:0 0 .75rem}p{line-height:1.5;color:#c9ccd1}a{color:#7c9cbf;font-weight:600}</style></head>
<body><main><h1>No connection</h1><p>This page has not been opened on this device before, so there is no saved copy of it.</p>
<p><a href="/garage">Open the garage</a>, or try again when you have signal.</p></main></body></html>`;

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/shared/")) {
    return;
  }

  event.respondWith(
    (async () => {
      try {
        const response = await fetch(request);
        if (response.ok && response.type === "basic") {
          const copy = response.clone();
          // Saving a copy must never hold up or break the real response.
          event.waitUntil(
            caches
              .open(CACHE)
              .then((cache) => cache.put(request, copy))
              .catch(() => undefined),
          );
        }
        return response;
      } catch (error) {
        const saved = await caches.match(request, { ignoreVary: true });
        if (saved) return saved;
        if (request.mode === "navigate") {
          return new Response(OFFLINE_PAGE, {
            status: 503,
            headers: { "content-type": "text/html; charset=utf-8" },
          });
        }
        throw error;
      }
    })(),
  );
});
