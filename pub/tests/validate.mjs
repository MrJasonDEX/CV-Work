import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve("pub");
const html = readFileSync(resolve(root, "app.html"), "utf8");
const home = readFileSync(resolve(root, "index.html"), "utf8");
const js = readFileSync(resolve(root, "assets/js/app.js"), "utf8");
const css = readFileSync(resolve(root, "assets/css/main.css"), "utf8");
const manifest = readFileSync(resolve(root, "manifest.webmanifest"), "utf8");
const serviceWorker = readFileSync(resolve(root, "service-worker.js"), "utf8");
const manifestData = JSON.parse(manifest);

const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };

check((html.match(/supabase-js@2/g) || []).length === 1, "Supabase JS CDN must be included exactly once.");
check((html.match(/assets\/js\/app\.js/g) || []).length === 1, "Application JavaScript must be included exactly once.");
check((html.match(/assets\/css\/main\.css/g) || []).length === 1, "Application CSS must be included exactly once.");
check(existsSync(resolve(root, "assets/js/app.js")), "Application JavaScript file is missing.");
check(existsSync(resolve(root, "assets/css/main.css")), "Application stylesheet is missing.");
check(existsSync(resolve(root, "assets/brand/icon.svg")), "Installable workspace icon is missing.");
check(html.includes('rel="manifest" href="manifest.webmanifest"') && home.includes('rel="manifest" href="manifest.webmanifest"'), "Workspace and public site must expose the installable app manifest.");
check(html.includes('register("./service-worker.js"') && home.includes('register("./service-worker.js"'), "Workspace and public site must register the offline app shell.");
check(manifestData.start_url === "./app.html" && manifestData.display === "standalone" && manifestData.icons?.some(icon => icon.src === "./assets/brand/icon.svg" && icon.purpose.includes("maskable")), "Installable manifest must launch the venue workspace in standalone mode with a maskable icon.");
check(serviceWorker.includes('request.method !== "GET"') && serviceWorker.includes('url.hostname === "cdn.jsdelivr.net"') && serviceWorker.includes('caches.match("./app.html")'), "Offline service worker must cache static assets only and provide an app-shell fallback.");
check(html.includes('id="connectionStatus"') && js.includes("function updateConnectionStatus") && js.includes('addEventListener("offline",updateConnectionStatus)'), "Workspace must clearly show when the device loses or regains connectivity.");
check(js.includes("function refreshNavigationVisibility()") && js.includes('querySelectorAll("#sidebar .nav-group")') && js.includes("group.classList.toggle(\"hidden\",!visible)"), "All navigation groups must be explicitly shown when they contain permitted links.");
check(css.includes("#sidebar .nav-group:not(.hidden)>summary") && css.includes("#sidebar .nav{min-height:0!important;align-content:flex-start!important}"), "Mobile sidebar must keep every permitted section heading visible and naturally scrollable.");
check(js.includes("createClient(SUPABASE_URL,SUPABASE_KEY)"), "Existing Supabase client initialisation was not found.");
check(js.includes('from("workspaces").select("id,name,organisation_id")') && js.includes('$("workspaceName").textContent=workspaceName'), "Workspace identity and organisation link must be loaded from the selected venue record.");
check(js.includes('from("workspace_members").select("workspace_id,role,email").eq("user_id",u.id)') && js.includes("workspaceMemberships"), "Users must be able to load and switch between every authorised venue membership.");
check(html.includes('id="workspaceSwitcher"') && js.includes("function switchWorkspace(id)"), "Multi-venue workspace switcher is missing.");
check(html.includes('id="workspaceName"') && html.includes('id="workspaceEyebrowName"') && html.includes('id="workspaceFooter"'), "Workspace identity placeholders are missing.");
check(!html.includes("Chapmans Bar") && !html.includes("Rutherglen") && !js.includes("Chapmans"), "Reusable workspace shell and defaults must not hard-code the initial venue.");
const orderImporter = readFileSync(resolve(root, "modules/orders/paste-import.js"), "utf8");
const pricing = readFileSync(resolve(root, "modules/pricing/pricing.js"), "utf8");
const sales = readFileSync(resolve(root, "modules/sales/sales-import.js"), "utf8");
check(html.includes("modules/orders/paste-import.js"), "Notepad order importer is not loaded.");
check(js.includes("importOrderCounts()"), "Order builder is not connected to the stock-count importer.");
check(orderImporter.includes("function importOrderCounts") && orderImporter.includes('p.order_cycle===cycle'), "Order importer must be scoped to the selected order cycle.");
check(orderImporter.includes("duplicates") && orderImporter.includes("unmatched"), "Order importer must flag duplicate and unmatched lines.");
check(orderImporter.includes("p.supplier_id===supplierId"), "Order importer must respect the selected supplier.");
check(orderImporter.includes("slice(0,name.length).toLowerCase()"), "Order importer must use exact product-name matching, not fuzzy guesses.");
check(js.includes('from("ops_events")') && js.includes('from("ops_handover_notes")') && js.includes('from("ops_maintenance")'), "Operations dashboard must load the existing events, handover and maintenance data.");
check(js.includes("Operations at a glance") && js.includes("Upcoming events") && js.includes("Maintenance requiring attention"), "Operations dashboard panels are missing.");
check(js.includes("shiftPercent") && js.includes("CURRENT SHIFT") && js.includes("shiftCheckResult"), "Dashboard must show progress for the current shift.");
check(js.includes('neq("status","resolved")') && js.includes('neq("status","completed")'), "Dashboard open-item filters are missing.");
for (const id of ["auth", "app", "pageContent", "modalRoot", "toastRoot", "authUsername", "authPassword"]) {
  check(html.includes(`id="${id}"`), `Critical application element #${id} is missing.`);
}
for (const fn of ["signIn", "signUp", "resetPassword", "signOut", "startApp", "loadData", "saveCounts", "saveOrder", "completeShift"]) {
  check(new RegExp(`function\\s+${fn}\\s*\\(`).test(js), `Critical handler/function ${fn} is missing.`);
}
check(!/service[_-]?role\s*[:=]\s*["']/i.test(js), "A service-role key must never appear in browser JavaScript.");
check((css.match(/:root\s*\{/g)||[]).length===1, "Workspace theme tokens must have one consolidated source of truth.");
check(css.includes("--accent:#7651d5") && css.includes("--bg:#f7f6fb") && css.includes(".org-hero{background:linear-gradient"), "Unified light and violet design tokens and organisation surfaces are missing.");
check(html.includes('data-page="organisation"') && html.includes('modules/organisation/organisation.js'), "Organisation management navigation and module are missing.");
check(html.includes("modules/organisation/organisation.css") && html.includes("modules/organisation/organisation.css?v=3"), "Organisation management stylesheet is missing.");
check(html.includes("modules/organisation/organisation.js?v=4"), "Organisation management module cache version must be refreshed.");

const organisationModule = readFileSync(resolve(root, "modules/organisation/organisation.js"), "utf8");
const organisationEdge = readFileSync(resolve(root, "database/edge-functions/organisation-access/index.ts"), "utf8");
const adminEdge = readFileSync(resolve(root, "database/edge-functions/admin-users/index.ts"), "utf8");

check(organisationModule.includes('api("create_venue"') && organisationModule.includes('api("invite"') && organisationModule.includes('api("create_join_code"'), "Organisation management actions are missing.");
check(organisationModule.includes('api("invite_new_organisation_owner"') && organisationModule.includes("Onboard a new customer"), "Platform-admin customer onboarding UI is missing.");
check(organisationModule.includes('id="orgInviteUsername"') && organisationModule.includes('id="platformOwnerUsername"'), "Staff and customer owner username fields are missing.");

check(js.includes('action:"accept_platform_invitation"') && js.includes("owner_invite"), "New customer owner invitation acceptance is not connected to login.");
check(js.includes("function updateOrganisationNav()") && js.includes('document.querySelectorAll(\'[data-page="organisation"]\')'), "Organisation navigation must be hidden from non-owner/non-admin users.");

check(html.includes('id="passwordSetupFields"') && html.includes('onclick="savePassword()"'), "Invitation and recovery password setup form is missing.");
check(js.includes('db.auth.updateUser({password})') && js.includes('setup_password=1'), "Password recovery and invitation password setup must complete in-app.");
check(js.includes('event==="PASSWORD_RECOVERY"') && js.includes('authHashParams.get("type")==="recovery"'), "Password recovery must be detected from the Supabase auth event and callback URL.");

check((organisationEdge.match(/&setup_password=1/g) || []).length >= 2, "Staff and customer owner invitation links must route through password setup.");


check(organisationModule.includes("function requestJoin") && organisationModule.includes("function review"), "Join-code request and approval actions are missing.");
check(js.includes('organisation:()=>organisationModule.render()') && js.includes('page==="organisation"'), "Organisation route or permission guard is missing.");
check(js.includes('action:"accept_invitation"') && organisationModule.includes('action: "request_join"'), "Invitation acceptance and join-code entry are not connected to login.");
check(organisationEdge.includes('action === "accept_invitation"') && organisationEdge.includes('action === "request_join"'), "Organisation access Edge Function must support secure acceptance and join requests.");
check(organisationEdge.includes('action === "create_join_code"') && organisationEdge.includes('action === "review_join_request"'), "Organisation access Edge Function must support code management and approvals.");
check(organisationEdge.includes('action === "invite_new_organisation_owner"') && organisationEdge.includes('action === "accept_platform_invitation"'), "Platform customer owner provisioning actions are missing.");
check(organisationEdge.includes("validUsername") && organisationEdge.includes('from("usernames").insert'), "New invitations must reserve a username for username-based sign-in.");
check(organisationEdge.includes('from("auth_signup_allowlist").upsert') && adminEdge.includes('from("auth_signup_allowlist").upsert'), "Every trusted invitation flow must use the server-side signup allowlist.");
check(adminEdge.includes("Username is required") && adminEdge.includes("setup_password=1"), "Workspace invitations must reserve a username and start password setup.");

const usernameLogin = readFileSync(resolve(root, "database/edge-functions/username-login/index.ts"), "utf8");
check(usernameLogin.includes('from("organisation_members")') && usernameLogin.includes('eq("status", "active")'), "Organisation-only admins must be able to sign in with their username.");


check(organisationEdge.includes('token_hash: await hash(token)') && organisationEdge.includes('code_hash: await hash(normaliseCode(code))'), "Invitation and join-code secrets must be stored as hashes.");
check(existsSync(resolve(root, "database/migrations/20261215130000_organisation_access_foundation.sql")), "Organisation foundation migration is missing.");
check(existsSync(resolve(root, "database/migrations/20261215131000_secure_invitation_and_join_code_flows.sql")), "Secure invitation and join-code migration is missing.");
check(existsSync(resolve(root, "database/migrations/20261215132000_organisation_tenant_boundary_hardening.sql")), "Organisation tenant-boundary hardening migration is missing.");
check(existsSync(resolve(root, "database/tests/role_security_regression.sql")), "Role security regression suite is missing.");
check(existsSync(resolve(root, "database/migrations/20261215135000_private_stock_and_audit_rpcs.sql")), "Private stock and audit RPC migration is missing.");
check(existsSync(resolve(root, "database/migrations/20261215135500_restore_staff_stocktake_submission.sql")), "Staff stocktake submission compatibility migration is missing.");
check(existsSync(resolve(root, "database/migrations/20261215140000_consolidate_permissive_workspace_policies.sql")), "Consolidated workspace policy migration is missing.");
const roleSecurityTest = readFileSync(resolve(root, "database/tests/role_security_regression.sql"), "utf8");
check(roleSecurityTest.includes("organisation_access_test") && roleSecurityTest.includes("public.accept_invitation") && roleSecurityTest.includes("public.consume_join_code"), "Database regression suite must cover email-bound invitations and join-code approvals.");
check(roleSecurityTest.includes("platform_onboarding_test") && roleSecurityTest.includes("public.accept_platform_invitation"), "Database regression suite must cover isolated customer organisation onboarding.");
check(existsSync(resolve(root, "database/migrations/20261215111925_platform_customer_onboarding.sql")), "Platform customer onboarding migration is missing.");
check(existsSync(resolve(root, "database/migrations/20261215112154_platform_invitation_fk_indexes.sql")), "Platform invitation foreign-key indexes migration is missing.");


check(existsSync(resolve(root, "database/migrations/20261215111820_enforce_invitation_only_auth_signup.sql")), "Invitation-only signup migration is missing.");
check(roleSecurityTest.includes("signup_gate_test") && roleSecurityTest.includes("uninvited public signup unexpectedly succeeded"), "Database regression suite must reject uninvited Auth account creation.");
check(roleSecurityTest.includes("auth_signup_allowlist") && roleSecurityTest.includes("trusted signup allowlist"), "Database regression suite must prove user metadata cannot bypass invitation-only signup.");
check(existsSync(resolve(root, "database/migrations/20261215113108_trusted_auth_signup_allowlist.sql")), "Trusted Auth signup allowlist migration is missing.");
check(existsSync(resolve(root, "database/migrations/20261215113415_index_auth_signup_allowlist_inviter.sql")), "Trusted signup allowlist foreign-key index migration is missing.");





check(home.includes("BAR STOCK AI — Run your venue with clarity"), "Public product homepage title is missing.");
check(home.includes("href=\"app.html\""), "Public homepage must link to the separate staff workspace.");
check(home.includes("assets/css/home.css"), "Public homepage stylesheet is missing.");
check(home.includes("Multi-venue management") && home.includes("multi-venue"), "Homepage must promote live multi-venue organisation management.");

check(existsSync(resolve(root, "app.html")), "Private workspace shell is missing at app.html.");
check(existsSync(resolve(root, "assets/css/home.css")), "Public homepage stylesheet file is missing.");
check(!home.includes("supabase-js@2"), "Public marketing homepage must not load the private workspace client.");
check(home.includes("COMMERCIAL SUBSCRIPTIONS") || home.includes("Commercial subscriptions"), "Homepage must disclose that self-service subscriptions are not yet available.");
const maintenanceModule = readFileSync(resolve(root, "modules/maintenance/maintenance.js"), "utf8");
check(html.includes("modules/maintenance/maintenance.js"), "Maintenance module is not loaded.");
check(js.includes("maintenance:renderMaintenance"), "Maintenance route is not registered.");
check(maintenanceModule.includes("function assignMaintenance") && maintenanceModule.includes("assigned_to:memberId||null"), "Manager maintenance assignment is missing.");
check(maintenanceModule.includes("function filterMaintenance") && maintenanceModule.includes("maintenanceStatusFilter") && maintenanceModule.includes("maintenancePriorityFilter"), "Maintenance list must support text, status and priority filters.");
check(maintenanceModule.includes("data-search=") && maintenanceModule.includes("data-status=") && maintenanceModule.includes("data-priority="), "Maintenance records must expose safe filter fields.");
check(html.includes("modules/maintenance/maintenance.js?v=2"), "Maintenance module cache version must be refreshed after edits.");
check(maintenanceModule.includes("completed_at:resolved?new Date().toISOString():null"), "Maintenance completion must use the verified completed_at column.");
check(!maintenanceModule.includes("resolved_by:resolved") && !maintenanceModule.includes("resolved_at:resolved"), "Maintenance must not write unsupported resolution columns.");
const supplierModule = readFileSync(resolve(root, "modules/suppliers/suppliers.js"), "utf8");
check(html.includes("modules/suppliers/suppliers.js"), "Supplier module is not loaded.");
check(html.includes('data-page="suppliers"'), "Supplier navigation item is missing.");
check(js.includes("suppliers:renderSuppliers"), "Supplier route is not registered.");
check(js.includes("pSupplier") && js.includes("supplier_id:"), "Inventory product editor must support supplier assignment.");
check(js.includes("supplierRecords.find(v=>v.id===p.supplier_id)") && js.includes("<th>Supplier</th>"), "Inventory must display and search by assigned supplier.");
check(js.includes("filterOrderSupplier") && js.includes("supplier_id:supplierId"), "Orders must be filterable and saved against a selected supplier.");
check(js.includes("function copyPreviousOrder") && js.includes("previous.stock_order_items") && js.includes("field.value=Number(item.quantity_to_order||0)"), "Order builder must safely reuse quantities from the latest matching saved order.");
check(js.includes("↻ Load previous order quantities") && js.includes("does not save or receive anything"), "Previous-order reuse must be clearly labelled as a form-only copy.");
check(html.includes("assets/js/app.js?v=52"), "Application bundle cache version must be refreshed after app.js changes.");
check(js.includes("supplier:suppliers(name)") && js.includes("o.supplier?.name"), "Order history must display the linked supplier.");
check(supplierModule.includes('from("suppliers")') && supplierModule.includes("function saveSupplier") && supplierModule.includes("function deleteSupplier"), "Supplier directory CRUD handlers are missing.");
check(supplierModule.includes('from("products")') && supplierModule.includes('from("stock_orders")'), "Supplier deletion must check linked products and orders.");
const eventModule = readFileSync(resolve(root, "modules/events/events.js"), "utf8");
check(html.includes("modules/events/events.js"), "Events module is not loaded by the application shell.");
check(html.includes('data-page="events"'), "Events navigation item is missing.");
check(js.includes("events:renderEvents"), "Events route is not registered.");
check(eventModule.includes('from("ops_events")'), "Events module is not using the verified events table.");
check(eventModule.includes("function renderEvents") && eventModule.includes("function saveEvent"), "Events module handlers are missing.");
check(eventModule.includes("if(!isManager())") && eventModule.includes("function openEventEdit") && eventModule.includes("function deleteEvent"), "Event management must be manager-gated and support editing and deletion.");
check(eventModule.includes("function filterEvents") && eventModule.includes("eventRange") && eventModule.includes("eventTypeFilter"), "Events diary must support date-range, type and text filtering.");
check(eventModule.includes("const event=eventRecords.find(e=>e.id===id);"), "Event deletion must resolve records from the module event cache.");
check(html.includes("modules/events/events.js?v=3"), "Events module cache version must be refreshed after edits.");
const handoverModule = readFileSync(resolve(root, "modules/shift-book/handover.js"), "utf8");
check(html.includes("modules/shift-book/handover.js"), "Handover actions module is not loaded.");
check(handoverModule.includes('from("ops_handover_notes")'), "Handover module is not using the existing handover table.");
check(handoverModule.includes("function renderHandover") && handoverModule.includes("function saveHandover"), "Handover view and create action are missing.");
check(handoverModule.includes("function updateHandover") && handoverModule.includes("function filterHandovers"), "Handover status and filtering actions are missing.");
check(js.includes("Cellar & equipment"), "Cellar checklist templates are missing.");
check(js.includes("Safety & compliance"), "Safety checklist templates are missing.");
check(js.includes('shift_type:$("shiftTypeSelect")?.value||"closing"') && js.includes('t.shift_type==="all"||t.shift_type===currentShift.shift_type'), "Shift creation and core checklist must respect the selected stage.");
const taskBlock = js.match(/const DEFAULT_TASKS=(\[[\s\S]*?\n\]);\nasync function ensureShift/);
check(Boolean(taskBlock), "Default shift task template array could not be isolated for validation.");
if (taskBlock) {
  const taskRows = new Function(`return ${taskBlock[1]}`)();
  check(taskRows.every(row => Array.isArray(row) && row.length === 5), "Every shift task must be a five-field top-level row; nested task groups are not allowed.");
  check(taskRows.some(row => row[0] === "Cellar & equipment") && taskRows.some(row => row[0] === "Safety & compliance"), "Cellar and safety task groups must be seeded as individual tasks.");
}
check(!js.includes('"final",""'), "Checklist contains an unsupported shift type.");
const cellarModule = readFileSync(resolve(root, "modules/cellar/cellar.js"), "utf8");
check(html.includes("modules/cellar/cellar.js"), "Cellar module is not loaded.");
check(html.includes('data-page="cellar"'), "Cellar navigation item is missing.");
check(js.includes("cellar:renderCellar"), "Cellar route is not registered.");
check(cellarModule.includes('from("ops_tasks")') && cellarModule.includes('from("ops_task_checks")'), "Cellar checks are not using existing shift task tables.");
check(cellarModule.includes("function toggleCellarTask"), "Cellar task completion handler is missing.");
const stocktakeModule = readFileSync(resolve(root, "modules/stocktake/stocktake.js"), "utf8");
check(html.includes("modules/stocktake/stocktake.js?v=7"), "Stocktake module is not loaded.");
check(js.includes("renderStocktakeWorkspace") && js.includes("renderStocktake(){return renderStocktakeWorkspace();}"), "Stocktake route must use the area-based session module.");
check(stocktakeModule.includes("start_stocktake") && stocktakeModule.includes("save_stocktake_count") && stocktakeModule.includes("complete_stocktake"), "Stocktake session RPC workflows are missing.");
check(stocktakeModule.includes("indexedDB") && stocktakeModule.includes("syncStocktakeQueue"), "Offline stocktake queue and reconnect sync are missing.");
check(stocktakeModule.includes("reviewStocktakeBeforeComplete") && stocktakeModule.includes("p_review_note"), "Manager review and variance reason before completion are missing.");
check(stocktakeModule.includes("assignSuggestedCategory") && stocktakeModule.includes("Quick suggestions"), "One-tap category-to-area assignment suggestions are missing.");
check(stocktakeModule.includes("refreshStocktakeProgress") && stocktakeModule.includes("stocktakeProgressBar"), "Live stocktake progress updates are missing.");
const pricingModule = readFileSync(resolve(root, "modules/pricing/pricing.js"), "utf8");
const salesModule = readFileSync(resolve(root, "modules/sales/sales-import.js"), "utf8");
const stockValueModule = readFileSync(resolve(root, "modules/reports/stock-value.js"), "utf8");
check(html.includes("modules/pricing/pricing.js?v=3") && js.includes("pricing:renderPricing"), "Manager pricing module is not connected.");
check(pricingModule.includes("product_pricing") && pricingModule.includes("bulkFillPricing") && pricingModule.includes("importPricingCsv"), "Product pricing editor, bulk category fill or CSV import is missing.");
check(html.includes("modules/sales/sales-import.js?v=5") && js.includes("sales:renderSalesImport"), "Sales import module is not connected.");
check(salesModule.includes("sales_imports") && salesModule.includes("sales_lines") && salesModule.includes("sales_name_aliases") && salesModule.includes("previewSalesCsv"), "Sales CSV import, preview or alias matching is missing.");
check(salesModule.includes("ambiguous") && salesModule.includes("Choose product — duplicate name"), "Duplicate catalogue product names must be flagged for explicit matching.");
check(html.includes("modules/reports/stock-value.js?v=8") && js.includes('"stock-value":renderStockValueReport'), "Stock valuation and GP report module is not connected.");
check(stockValueModule.includes("product_pricing") && stockValueModule.includes("sales_lines") && stockValueModule.includes("stocktakes"), "Stock value, variance and GP report data sources are missing.");
check(stockValueModule.includes("calculateStockVariance") && stockValueModule.includes("calculateGrossProfit"), "Shared stock variance and GP calculations are missing.");
check(stockValueModule.includes("reportImports=(ir.data||[]).filter(i=>i.period_start<=to&&i.period_end>=from)") && stockValueModule.includes("varianceSales=sales.filter"), "Sales value must be reported for the selected date range independently of stocktake availability.");
const reportsModule = readFileSync(resolve(root, "modules/reports/operations.js"), "utf8");
check(html.includes("modules/reports/operations.js"), "Operations reports module is not loaded.");
check(html.includes("data-page=" + String.fromCharCode(34) + "reports" + String.fromCharCode(34)), "Operations reports navigation item is missing.");
check(js.includes("reports:renderReports"), "Operations reports route is not registered.");
check(js.includes('if(page==="reports")await loadOperationsReports();'), "Operations reports must load data immediately when opened.");
check(reportsModule.includes('from("ops_shifts")') && reportsModule.includes('from("ops_task_checks")') && reportsModule.includes('from("ops_maintenance")'), "Operations reports must use existing workspace operations records.");
check(reportsModule.includes("requiredFor") && reportsModule.includes("expectedChecks"), "Reports must calculate completion against required shift templates.");
const auditModule = readFileSync(resolve(root, "modules/audit/audit.js"), "utf8");
check(html.includes("modules/audit/audit.js"), "Audit module is not loaded.");
check(html.includes("modules/audit/audit.js?v=3"), "Audit module cache version must be refreshed after edits.");
check(auditModule.includes('db.rpc("record_audit_event"') && !auditModule.includes('db.from("audit_log").insert'), "Audit writes must use the controlled database RPC.");
check(js.includes('body:{...body,workspace_id:workspaceId}'), "Admin requests must include the selected workspace.");
check(js.includes("Public self-registration is disabled") && !js.includes("db.auth.signUp("), "Public self-registration must remain disabled.");
check(html.includes("Need access? Ask your manager") && html.includes("Ask your manager for an invitation"), "Login must direct uninvited staff to their manager.");
const adminUsersEdge = readFileSync(resolve(root, "database/edge-functions/admin-users/index.ts"), "utf8");
check(adminUsersEdge.includes("body.workspace_id") && adminUsersEdge.includes('eq("workspace_id", workspaceId)') && !adminUsersEdge.includes(".limit(1)"), "admin-users must authorise the explicit workspace, not the first membership.");
check(adminUsersEdge.includes('auth.rpc("record_audit_event"'), "admin-users must fail closed when controlled audit logging fails.");
const usernameLoginEdge = readFileSync(resolve(root, "database/edge-functions/username-login/index.ts"), "utf8");
check(usernameLoginEdge.includes("MAX_ATTEMPTS") && usernameLoginEdge.includes("Incorrect username or password."), "Username login must use generic errors and attempt throttling.");
check(html.includes("data-page=" + String.fromCharCode(34) + "audit" + String.fromCharCode(34)), "Audit navigation item is missing.");
check(js.includes("audit:renderAuditLog") && js.includes('["team","settings","audit"]'), "Audit page must be registered and admin-restricted.");
check(auditModule.includes('from("audit_log")') && auditModule.includes("function recordAudit") && auditModule.includes("function renderAuditLog"), "Audit trail reader or writer is missing.");
const cleaningModule = readFileSync(resolve(root, "modules/cleaning/cleaning.js"), "utf8");
check(html.includes("modules/cleaning/cleaning.js"), "Cleaning module is not loaded.");
check(html.includes("data-page=" + String.fromCharCode(34) + "cleaning" + String.fromCharCode(34)), "Cleaning navigation item is missing.");
check(js.includes("cleaning:renderCleaning") && js.includes("Cleaning & hygiene"), "Cleaning route or task templates are missing.");
check(cleaningModule.includes('from("ops_tasks")') && cleaningModule.includes('from("ops_task_checks")') && cleaningModule.includes("function toggleCleaningTask"), "Cleaning module is not using shift task records.");
const complianceModule = readFileSync(resolve(root, "modules/compliance/compliance.js"), "utf8");
check(html.includes("modules/compliance/compliance.js"), "Compliance module is not loaded.");
check(html.includes('data-page="compliance"'), "Compliance navigation item is missing.");
check(js.includes("compliance:renderCompliance"), "Compliance route is not registered.");
check(complianceModule.includes('from("ops_tasks")') && complianceModule.includes('from("ops_task_checks")'), "Compliance checklist is not using existing shift task tables.");
check(complianceModule.includes("function toggleComplianceTask"), "Compliance task completion handler is missing.");

check(html.includes('onclick="openGlobalSearch()"') && js.includes('id="globalSearchTitle"'), "Workspace-wide search control is missing.");
check(js.includes("async function runGlobalSearch()") && js.includes('ilike("name",pattern)'), "Workspace-wide search must query authorised venue records.");

check(js.includes("dashboard-welcome") && js.includes("Good morning") && js.includes("Get things moving") && js.includes("dashboard-main-grid") && js.includes("dashboard-stocktake-panel"), "Dashboard must provide a complete operational overview and action-led layout.");
check(js.includes("pageRenderToken") && js.includes("Page render failed") && js.includes("aria-busy"), "Page navigation must prevent stale async renders and recover from page errors.");
check(js.includes("function go") && js.includes("Record stock") && js.includes("Build an order") && js.includes("Write handover") && js.includes("Log an issue"), "Dashboard quick actions must route to real workspace modules.");
check(css.includes(".dashboard-welcome") && css.includes(".dashboard-metrics") && css.includes(".dashboard-main-grid") && css.includes("@media(max-width:560px)"), "Rebuilt dashboard responsive design system is missing.");

check(html.includes("assets/css/main.css?v=27"), "Workspace stylesheet cache version must be refreshed after UX edits.");
check(css.includes(".modal-backdrop") && css.includes(".modal-card"), "Stocktake modal layout styles are missing.");
check(css.includes(":focus-visible") && css.includes("env(safe-area-inset-bottom)"), "Accessible focus and mobile safe-area refinements are missing.");
check(css.includes("@media(max-width:390px)") && css.includes(".stocktake-product"), "Small-screen stocktake layout refinements are missing.");

check(js.includes('data-label="Current stock"') && js.includes('data-label="Actions"'), "Inventory rows must expose mobile card labels.");
check(css.includes("#inventoryRows tr") && css.includes("content:attr(data-label)"), "Inventory must have a labelled mobile-card layout.");

check(js.includes('event.key==="Escape"') && js.includes('event.target.closest(".mobile-menu")'), "Mobile navigation must close with Escape and outside taps.");
check(html.includes('aria-expanded="false" onclick="toggleMenu()"'), "Mobile navigation toggle must expose its expanded state.");

check(js.includes("inventory-heading") && js.includes("active products") && js.includes("Search by product, category or supplier"), "Inventory must provide a clear heading, catalogue summary and useful search.");
check(js.includes("if(supplierError)return") && js.includes("No products yet"), "Inventory must handle supplier loading errors and empty catalogues clearly.");
check(css.includes(".inventory-heading") && css.includes(".inventory-summary") && css.includes(".inventory-table"), "Inventory page layout styles are missing.");
check(css.includes("--accent:#7651d5") && css.includes("--bg:#f7f6fb") && css.includes("BAR STOCK AI — light purple workspace"), "Workspace must use the white and purple brand palette.");

check(html.includes("modules/pricing/pricing.js?v=3") && html.includes("modules/sales/sales-import.js?v=5"), "Pricing and sales module cache versions must be refreshed.");
check(pricing.includes("pricingSearch") && pricing.includes("pricingCategoryFilter") && pricing.includes("pricing-summary"), "Pricing needs catalogue search, category filtering and completeness summary.");
check(pricing.includes('data-label="Cost / stock unit"') && pricing.includes("Save price"), "Pricing rows must be accessible and mobile labelled.");
check(sales.includes("sales-steps") && sales.includes("sales-preview-summary") && sales.includes("Choose your till export"), "Sales import needs guided steps, preview summary and clear upload control.");
check(sales.includes('data-label="Till product"') && sales.includes('aria-label="Match '), "Sales preview must have accessible match controls and mobile labels.");
check(css.includes(".pricing-summary") && css.includes(".sales-steps") && css.includes(".sales-preview-table"), "Pricing and sales responsive screen styles are missing.");

check(html.includes('aria-label="Main workspace navigation"') && html.includes("STOCK CONTROL") && html.includes("VENUE OPERATIONS") && html.includes("ADMINISTRATION"), "Workspace navigation must be grouped into clear product areas.");
const publicHome = readFileSync(resolve(root, "index.html"), "utf8");
check(!publicHome.includes("PRODUCT_ROADMAP.md") && !publicHome.includes("BRAND_GUIDELINES.md") && !publicHome.includes('id="roadmap"'), "Public product homepage must not link to removed Markdown documentation or unfinished roadmap.");
check(css.includes("Product polish — navigation hierarchy") && css.includes("min-height:100dvh") && css.includes("position:sticky"), "Workspace product polish and mobile navigation improvements are missing.");

check(js.includes('class="dashboard-role-note"') && !js.includes('onclick="go(\'settings\')'), "Dashboard role summary must not send non-admin staff into restricted settings.");
check(html.includes('for="authUsername"') && html.includes('for="authPassword"') && html.includes("event.key==='Enter'") && html.includes('aria-live="polite"'), "Sign-in must support accessible labels, keyboard submission and announced feedback.");
const homeCss = readFileSync(resolve(root, "assets/css/home.css"), "utf8");
check(home.includes("assets/css/home.css?v=4") && homeCss.includes("final public brand tokens") && homeCss.includes("--brand-purple:#7651d5"), "Public product site must use the current aligned violet brand.");
check(css.includes(".mobile-menu{") && css.includes("box-shadow:0 1px 3px rgba(48,32,82,.05)"), "Mobile menu must use a quiet light control style without a heavy dark shadow.");
check(css.includes("--surface:#fff") && css.includes("button:focus-visible") && css.includes("@media(max-width:420px)"), "The unified interface must include accessible focus states and compact mobile layout rules.");
check(css.includes("#pageContent .stocktake-area-manager") && css.includes("#pageContent .stocktake-product{"), "Stocktake manager and count cards must use consistent light surfaces.");
check(css.includes("#sidebar .nav-group:not([open])> :not(summary)") && css.includes("#sidebar .nav-group[open]>button:not(.hidden):not(.org-mode-hidden)") && css.includes("#sidebar .nav-group[open]>button.hidden"), "Sidebar disclosure must hide closed and unauthorised links while showing permitted links.");
check(js.includes("document.addEventListener(\"toggle\"") && js.includes("aria-expanded"), "Sidebar disclosure state must be keyboard and screen-reader accessible.");
if (failures.length) {
  console.error("BAR STOCK AI validation failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log("BAR STOCK AI static validation passed.");
