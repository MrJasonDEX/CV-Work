import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };

const jsFiles = [
  "pub/assets/js/client.js",
  "pub/assets/js/dashboard.js",
  "pub/assets/js/login.js",
  "pub/assets/js/register.js",
  "pub/assets/js/reset.js",
  "pub/assets/js/supabase-client.js",
  "pub/assets/js/update-password.js"
];

for (const file of jsFiles) {
  try { new Function(read(file)); }
  catch (error) { failures.push(file + ": " + error.message); }
}

const htmlFiles = [
  "pub/index.html",
  "pub/login.html",
  "pub/register.html",
  "pub/forgot-password.html",
  "pub/update-password.html",
  "pub/admin.html",
  "pub/billing.html",
  "pub/ai-settings.html",
  "pub/app/index.html"
];
for (const file of htmlFiles) {
  const html = read(file);
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1]).filter((body) => body.trim());
  scripts.forEach((body, index) => {
    try { new Function(body); }
    catch (error) { failures.push(file + " inline script " + index + ": " + error.message); }
  });
}

const app = read("pub/app/index.html");
const dashboard = read("pub/assets/js/dashboard.js");
const ids = new Set([...app.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]));
for (const [, id] of dashboard.matchAll(/byId\(["']([^"']+)["']\)/g)) {
  if (id !== "portalViews" && !ids.has(id)) failures.push("Dashboard references missing app element #" + id);
}

check(app.includes('id="aiTools"') && app.includes('data-view="ai"'), "AI workspace navigation/panel missing");
check(dashboard.includes('functions.invoke("tavernstack-ai"'), "AI assistant is not connected to the Edge Function");
check(dashboard.includes('rpc("import_stock_delivery"') && dashboard.includes('rpc("import_rota_shifts"'), "Atomic stock/rota import actions missing");
check(!/stripe/i.test(read("pub/billing.html")), "Customer billing page still contains Stripe integration");
check(!/stripe/i.test(read("pub/supabase/functions/tavernstack-billing/index.ts")), "Billing Edge Function still contains Stripe integration");
check(read("pub/supabase/functions/tavernstack-stripe-webhook/index.ts").includes("status: 410"), "Legacy Stripe webhook is not retired");
check(!/SUPABASE_SERVICE_ROLE_KEY|sb_secret_|sk_live_[A-Za-z0-9]/.test(app + dashboard + read("pub/billing.html")), "A server-side secret pattern appears in frontend source");

check(dashboard.includes('receive-quantity:not(:disabled)') && dashboard.includes('Check each received quantity. Values must be between zero and the outstanding amount.'), "Delivery receipt quantities are not validated against outstanding amounts");
check(dashboard.includes('badge text-bg-success ms-1') && dashboard.includes('const canChangeStatus = isManager && ["draft","submitted"].includes(order.status)'), "Purchase-order receipt completion or status controls are not protected");
check(app.includes('dashboard.js?v=20261220-order-lifecycle-1'), "Purchase-order lifecycle asset cache key is stale");
check(!app.includes("Black and warm-gold venue workspace theme") && !app.includes("--paper:#090a0c"), "Obsolete black-and-gold override is still present");
check(app.includes("grid-template-columns:repeat(4,minmax(0,1fr))") && app.includes("grid-template-rows:repeat(2"), "Mobile navigation does not fit into a two-row phone layout");
check(app.includes("#appShell{overflow-x:clip}") && app.includes("#userEmail{min-width:0;overflow:hidden"), "Mobile horizontal overflow or long account label is not constrained");
const receiptGuard = read("pub/database/migrations/20261220190500_enforce_purchase_order_receipt_status.sql");
check(receiptGuard.includes("purchase_order_receipt_status_guard") && receiptGuard.includes("v_line_received <> v_receipt_total") && receiptGuard.includes("A purchase order can only be marked received"), "Purchase-order receipt status integrity migration is incomplete");

const migrationDir = path.join(root, "pub/database/migrations");
const migrationFiles = fs.readdirSync(migrationDir).filter((name) => /^\d{14}_.+\.sql$/.test(name) && !name.endsWith(".rollback.sql"));
const versions = migrationFiles.map((name) => name.slice(0, 14));
check(new Set(versions).size === versions.length, "Duplicate forward migration version numbers found");
for (const name of [
  "20261219212843_atomic_stock_and_rota_imports.sql",
  "20261219212901_fix_rota_import_duplicate_detection.sql",
  "20261219213125_harden_rota_break_and_order_integrity.sql",
  "20261219213225_self_serve_workspace_trial_subscription.sql",
  "20261219213313_revolut_payment_receipts.sql"
]) check(migrationFiles.includes(name), "Missing source migration: " + name);

if (failures.length) {
  console.error("TavernStack static checks failed:");
  for (const failure of failures) console.error(" - " + failure);
  process.exit(1);
}
console.log("TavernStack static checks passed: " + jsFiles.length + " JavaScript files, " + htmlFiles.length + " HTML pages, app ID references and core workflow guards.");
