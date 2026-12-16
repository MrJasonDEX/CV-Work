const CACHE_NAME = "tavernstack-shell-p6-sales-2";
const APP_ROOT = new URL("./", self.location.href);
const CORE_FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "../assets/css/tokens.css",
  "../assets/css/base.css",
  "../assets/css/layout.css",
  "../assets/css/components.css",
  "../assets/css/auth.css",
  "../assets/css/onboarding.css",
  "../assets/css/team.css",
  "../assets/css/workspace.css",
  "../assets/css/stock.css",
  "../assets/css/recipes.css",
  "../assets/css/invoices-waste.css",
  "../assets/css/transfers.css",
  "../assets/css/sales.css",
  "./src/main.js",
  "./src/shell/app-shell.js",
  "./src/pages/dashboard/dashboard.js",
  "./src/pages/stock/stock-page.js",
  "./src/pages/recipes/recipes-page.js",
  "./src/pages/intelligence/invoices-waste-page.js",
  "./src/pages/transfers/transfers-page.js",
  "./src/pages/sales/sales-page.js",
  "./src/modules/imports/csv-import.js",
  "./src/modules/catalog/uk-pub-catalogue.js"
];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("tavernstack-shell-") && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.includes("/pub/app/")) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then(response => {
      if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put("./index.html", response.clone()));
      return response;
    }).catch(async () => (await caches.match("./index.html")) || Response.error()));
    return;
  }
  event.respondWith(caches.match(request).then(cached => {
    const network = fetch(request).then(response => {
      if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
      return response;
    });
    return cached || network;
  }));
});
