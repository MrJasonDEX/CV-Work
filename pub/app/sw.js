const CACHE_NAME = "businessos-shell-p2-inventory";
const APP_ROOT = new URL("./", self.location.href);
const DEXIE_URL = "https://cdn.jsdelivr.net/npm/dexie@4.0.11/dist/dexie.min.js";
const SUPABASE_URL = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.0/dist/umd/supabase.min.js";
const QR_URL = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js";
const CORE_FILES = [
  DEXIE_URL,
  SUPABASE_URL,
  QR_URL,
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./businessos-icon.svg",
  "../assets/css/auth.css",
  "../assets/css/base.css",
  "../assets/css/components.css",
  "../assets/css/invoices-waste.css",
  "../assets/css/layout.css",
  "../assets/css/onboarding.css",
  "../assets/css/recipes.css",
  "../assets/css/sales.css",
  "../assets/css/cellar.css",
  "../assets/css/people.css",
  "../assets/css/operations.css",
  "../assets/css/compliance.css",
  "../assets/css/reports.css",
  "../assets/css/calendar.css",
  "../assets/css/notifications.css",
  "../assets/css/platform.css",
  "../assets/css/menu-admin.css",
  "../assets/css/stock.css",
  "../assets/css/team.css",
  "../assets/css/tokens.css",
  "../assets/css/transfers.css",
  "../assets/css/workspace.css",
  "../assets/css/shared.css",
  "./src/core/config.js",
  "./src/core/events.js",
  "./src/core/permissions.js",
  "./src/core/router.js",
  "./src/core/supabase.js",
  "./src/data/repositories/base-repository.js",
  "./src/data/repositories/company-repository.js",
  "./src/data/repositories/venue-repository.js",
  "./src/data/services/auth-service.js",
  "./src/data/services/workspace-service.js",
  "./src/main.js",
  "./src/modules/catalog/uk-pub-catalogue.js",
  "./src/modules/compliance/index.js",
  "./src/modules/imports/csv-import.js",
  "./src/modules/operations/index.js",
  "./src/modules/recipes/costing.js",
  "./src/modules/reports/index.js",
  "./src/modules/settings/index.js",
  "./src/modules/stock/index.js",
  "./src/modules/offline/stocktake-offline.js",
  "./src/modules/team/index.js",
  "./src/pages/auth/auth-page.js",
  "./src/pages/cellar/cellar-page.js",
  "./src/pages/team/people-planning-page.js",
  "./src/pages/operations/operations-page.js",
  "./src/pages/compliance/compliance-page.js",
  "./src/pages/reports/reports-page.js",
  "./src/pages/reports/calendar-page.js",
  "./src/pages/notifications/notifications-page.js",
  "./src/pages/platform/platform-admin-page.js",
  "./src/pages/menu/menu-admin-page.js",
  "./src/pages/dashboard/dashboard.js",
  "./src/pages/business-hub/business-hub-page.js",
  "./src/pages/business-inventory/business-inventory-page.js",
  "./src/pages/intelligence/invoices-waste-page.js",
  "./src/pages/onboarding/onboarding-page.js",
  "./src/pages/recipes/recipes-page.js",
  "./src/pages/sales/sales-page.js",
  "./src/pages/stock/stock-page.js",
  "./src/pages/team/invitation-page.js",
  "./src/pages/team/team-page.js",
  "./src/pages/team/team-row.js",
  "./src/pages/transfers/transfers-page.js",
  "./src/pages/workspace/workspace-page.js",
  "./src/shared/page-heading.js",
  "./src/shared/placeholder-page.js",
  "./src/shell/app-shell.js",
  "./src/shell/sidebar.js",
  "./src/shell/topbar.js",
];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => (key.startsWith("tavernstack-shell-") || key.startsWith("businessos-shell-")) && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.href === DEXIE_URL || url.href === SUPABASE_URL || url.href === QR_URL) {
    event.respondWith(caches.open(CACHE_NAME).then(async cache => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    }));
    return;
  }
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
