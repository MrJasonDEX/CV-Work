const CACHE_NAME = "bar-stock-ai-shell-v4";
const APP_SHELL = [
  "./",
  "./index.html",
  "./app.html",
  "./manifest.webmanifest",
  "./assets/brand/icon.svg",
  "./assets/css/main.css?v=27",
  "./assets/css/home.css?v=4",
  "./assets/js/app.js?v=52",
  "./modules/organisation/organisation.css?v=3",
  "./modules/events/events.js?v=3",
  "./modules/maintenance/maintenance.js?v=2",
  "./modules/shift-book/handover.js?v=4",
  "./modules/cellar/cellar.js?v=2",
  "./modules/compliance/compliance.js?v=2",
  "./modules/cleaning/cleaning.js?v=2",
  "./modules/audit/audit.js?v=3",
  "./modules/reports/operations.js?v=2",
  "./modules/orders/paste-import.js?v=1",
  "./modules/suppliers/suppliers.js?v=2",
  "./modules/stocktake/stocktake.js?v=7",
  "./modules/pricing/pricing.js?v=3",
  "./modules/sales/sales-import.js?v=5",
  "./modules/reports/stock-value.js?v=8",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2",
  "https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css",
  "https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css",
  "https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(APP_SHELL.map(async url => {
      try {
        const request = new Request(url, { mode: url.startsWith("http") ? "cors" : "same-origin" });
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response);
      } catch (_) {
        // An unavailable CDN must not prevent the app shell from installing.
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("bar-stock-ai-shell-") && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const approvedCdn = url.hostname === "cdn.jsdelivr.net";
  if (!sameOrigin && !approvedCdn) return;

  if (sameOrigin && request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch (_) {
        const cached = await caches.match(request);
        return cached || caches.match("./app.html") || caches.match("./index.html");
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch (_) {
      return cached || Response.error();
    }
  })());
});
