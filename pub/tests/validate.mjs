import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve("pub");
const html = readFileSync(resolve(root, "index.html"), "utf8");
const js = readFileSync(resolve(root, "assets/js/app.js"), "utf8");
const css = readFileSync(resolve(root, "assets/css/main.css"), "utf8");

const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };

check((html.match(/supabase-js@2/g) || []).length === 1, "Supabase JS CDN must be included exactly once.");
check((html.match(/assets\/js\/app\.js/g) || []).length === 1, "Application JavaScript must be included exactly once.");
check((html.match(/assets\/css\/main\.css/g) || []).length === 1, "Application CSS must be included exactly once.");
check(html.includes("bootstrap@5.3.3/dist/css/bootstrap.min.css"), "Bootstrap 5.3 stylesheet must be loaded before the app theme.");
check(html.includes("bootstrap-icons@1.11.3"), "Bootstrap Icons must be available to the interface.");
check(html.includes("assets/css/main.css?v=4"), "UX theme cache version must be refreshed.");
check(html.includes('id="sidebarBackdrop"') && js.includes('function closeMenu()') && js.includes('sidebarBackdrop'), "Mobile navigation must provide a dismissible backdrop.");
check(html.includes('bi bi-grid-1x2-fill') && html.includes('YOUR DAY') && html.includes('STOCK & PURCHASING'), "Navigation must use consistent Bootstrap icons and task-based groups.");

check(css.includes("--bg:#f3f5f8") && css.includes("--panel:#fff"), "The refreshed light workspace theme tokens are missing.");
check(css.includes(".sidebar{background:#172333") && css.includes(".topbar{position:sticky"), "The redesigned navigation and sticky page header are missing.");
check(css.includes("@media(max-width:760px)") && css.includes("prefers-reduced-motion:reduce"), "Responsive and reduced-motion UX rules are required.");

check(existsSync(resolve(root, "assets/js/app.js")), "Application JavaScript file is missing.");
check(existsSync(resolve(root, "assets/css/main.css")), "Application stylesheet is missing.");
check(js.includes("createClient(SUPABASE_URL,SUPABASE_KEY)"), "Existing Supabase client initialisation was not found.");
const orderImporter = readFileSync(resolve(root, "modules/orders/paste-import.js"), "utf8");
check(html.includes("modules/orders/paste-import.js"), "Notepad order importer is not loaded.");
check(js.includes("importOrderCounts()"), "Order builder is not connected to the stock-count importer.");
check(orderImporter.includes("function importOrderCounts") && orderImporter.includes('p.order_cycle===cycle'), "Order importer must be scoped to the selected order cycle.");
check(orderImporter.includes("duplicates") && orderImporter.includes("unmatched"), "Order importer must flag duplicate and unmatched lines.");
check(orderImporter.includes("p.supplier_id===supplierId"), "Order importer must respect the selected supplier.");
check(orderImporter.includes("slice(0,name.length).toLowerCase()"), "Order importer must use exact product-name matching, not fuzzy guesses.");
check(js.includes('from("ops_events")') && js.includes('from("ops_handover_notes")') && js.includes('from("ops_maintenance")'), "Operations dashboard must load the existing events, handover and maintenance data.");
check(js.includes("Needs attention") && js.includes("YOUR NEXT ACTION") && js.includes("dashboard-actions"), "Shift-led dashboard hierarchy and quick actions are missing.");
check(js.includes("shiftDone") && js.includes("shiftTasks") && js.includes("shiftCheckResult") && js.includes("YOUR NEXT ACTION"), "Dashboard must show progress for the current shift.");
check(js.includes('neq("status","resolved")') && js.includes('neq("status","completed")'), "Dashboard open-item filters are missing.");
for (const id of ["auth", "app", "pageContent", "modalRoot", "toastRoot", "authUsername", "authPassword"]) {
  check(html.includes(`id="${id}"`), `Critical application element #${id} is missing.`);
}
for (const fn of ["signIn", "signUp", "resetPassword", "signOut", "startApp", "loadData", "saveCounts", "saveOrder", "completeShift"]) {
  check(new RegExp(`function\\s+${fn}\\s*\\(`).test(js), `Critical handler/function ${fn} is missing.`);
}
check(!/service[_-]?role\s*[:=]\s*["']/i.test(js), "A service-role key must never appear in browser JavaScript.");
check(css.includes(":root"), "Stylesheet root variables are missing.");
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
check(html.includes("assets/js/app.js?v=28"), "Application bundle cache version must be refreshed after app.js changes.");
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
const reportsModule = readFileSync(resolve(root, "modules/reports/operations.js"), "utf8");
check(html.includes("modules/reports/operations.js"), "Operations reports module is not loaded.");
check(html.includes("data-page=" + String.fromCharCode(34) + "reports" + String.fromCharCode(34)), "Operations reports navigation item is missing.");
check(js.includes("reports:renderReports"), "Operations reports route is not registered.");
check(js.includes('if(currentPage==="reports")await loadOperationsReports();'), "Operations reports must load data immediately when opened.");
check(reportsModule.includes('from("ops_shifts")') && reportsModule.includes('from("ops_task_checks")') && reportsModule.includes('from("ops_maintenance")'), "Operations reports must use existing workspace operations records.");
check(reportsModule.includes("requiredFor") && reportsModule.includes("expectedChecks"), "Reports must calculate completion against required shift templates.");
const auditModule = readFileSync(resolve(root, "modules/audit/audit.js"), "utf8");
check(html.includes("modules/audit/audit.js"), "Audit module is not loaded.");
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

if (failures.length) {
  console.error("BAR STOCK AI validation failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log("BAR STOCK AI static validation passed.");
