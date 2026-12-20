const supa = window.tavernstack;
const byId = (id) => document.getElementById(id);
function setHTML(id, value) {
  const element = byId(id);
  if (!element) {
    console.error("TavernStack UI is missing #" + id + "; skipped rendering this section.");
    return false;
  }
  element.innerHTML = value;
  return true;
}
let currentUser = null;
let memberships = [];
let activeWorkspace = null;
let templatesForStart = [];
let teamMembersForUI = [];
let accessRequestsForUI = [];
let stocktakesForUI = [];
let stockItemsForOrders = [];
let editingStockItemId = null;
let maintenanceTasksForUI = [];
let editingMaintenanceTaskId = null;
let payrollExportRows = [];
let timeEntriesForUI = [];
let editingTimeEntryId = null;
let rotaWeekOffset = 0;
let managementReportData = null;
let inventoryExportRows = [];
let movementExportRows = [];
let aiLastDraft = null;
let aiLastTaskType = null;

function showAppMessage(text, isError = false) {
  const el = byId("appMessage");
  el.textContent = text;
  el.classList.remove("hidden");
  el.style.background = isError ? "#fff0f0" : "#effaf3";
  el.style.borderColor = isError ? "#f4cccc" : "#ccebd5";
  el.style.color = isError ? "#9b2929" : "#24663c";
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
}
function slugify(value) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
}
function setLoadingDone() { byId("loading").classList.add("hidden"); }

let currentShiftClockTimer = null;
function updateCurrentShiftClock(entry) {
  if (currentShiftClockTimer) {
    clearInterval(currentShiftClockTimer);
    currentShiftClockTimer = null;
  }
  const detail = byId("timeClockDetail");
  if (!detail) return;
  if (!entry) {
    detail.textContent = "Clock in when you start work.";
    return;
  }
  const startedAt = new Date(entry.clocked_in_at);
  const update = () => {
    const elapsedMinutes = Math.max(0, Math.floor((Date.now() - startedAt.getTime()) / 60000));
    const hours = Math.floor(elapsedMinutes / 60);
    const minutes = elapsedMinutes % 60;
    const duration = hours ? hours + "h " + String(minutes).padStart(2, "0") + "m" : minutes + "m";
    detail.textContent = "Started " + startedAt.toLocaleString("en-GB") + " · " + duration + " elapsed" + (entry.status === "on_break" ? " · Break in progress" : "");
  };
  update();
  currentShiftClockTimer = setInterval(update, 60000);
}


function setupPortalNavigation(){
 const content=document.querySelector("#appShell .content");
 if(!content||byId("portalViews"))return;
 const viewDefs={
  overview:{title:"Overview",subtitle:"A live snapshot of your venue.",ids:[]},
  inventory:{title:"Stock & inventory",subtitle:"Manage stock levels, stocktakes and movements.",ids:["stock","stocktake","movements"]},
  orders:{title:"Orders",subtitle:"Create and track venue orders.",ids:["orders"]},
  operations:{title:"Operations",subtitle:"Run shifts, record handovers and keep the venue safe and maintained.",ids:["checklists","handovers","maintenance","incidents","compliance"]},
  people:{title:"People & rota",subtitle:"Manage your team, schedules, availability, leave and working hours.",ids:["rota","availability","shift-swaps","leave","timesheets","team"]},
  reports:{title:"Reports",subtitle:"Understand labour, stock activity and venue performance.",ids:["payroll","reports"]},
  ai:{title:"AI tools",subtitle:"Prepare structured operational drafts for a manager to review.",ids:["aiTools"]},
  settings:{title:"Settings",subtitle:"Manage venue and personal workspace settings.",ids:["settings"]}
 };
 const originalNodes=[...content.children];
 const welcome=content.querySelector(".welcome");
 const metrics=welcome?.nextElementSibling?.nextElementSibling?.classList.contains("row")?welcome.nextElementSibling.nextElementSibling:null;
 const message=byId("appMessage");
 const views={};
 const host=document.createElement("div");host.id="portalViews";
 const makePanel=(section,wide=false)=>{
  if(!section)return null;
  const panel=document.createElement("div");
  panel.className="portal-panel"+(wide?" span-2":"");
  panel.appendChild(section);
  return panel;
 };
 for(const [key,def] of Object.entries(viewDefs)){
  const view=document.createElement("section");
  view.className="portal-view"+(key==="overview"?" active":"");
  view.id="view-"+key;view.dataset.portalView=key;
  const heading=document.createElement("div");
  heading.className="portal-view-heading";
  heading.innerHTML='<div><h1>'+def.title+'</h1><p>'+def.subtitle+'</p></div>';
  view.appendChild(heading);
  const grid=document.createElement("div");grid.className="portal-view-grid";view.appendChild(grid);
  if(key==="overview"){
   if(welcome)grid.appendChild(welcome);
   if(metrics)grid.appendChild(metrics);
  }else{
   for(const id of def.ids){
    const section=byId(id);
    if(section)grid.appendChild(makePanel(section, !["stock","handovers","maintenance"].includes(id)));
   }
  }
  if(grid.children.length>1){
   grid.classList.add("is-tabbed");
   const subnav=document.createElement("div");
   subnav.className="portal-subnav";
   subnav.setAttribute("role","tablist");
   subnav.setAttribute("aria-label",def.title+" sections");
   const panels=[...grid.children];
   panels.forEach((panel,index)=>{
    const section=panel.querySelector("section");
    const label=section?.querySelector(".section-title")?.textContent?.trim()||"Section "+(index+1);
    const tabId="tab-"+key+"-"+index,panelId="panel-"+key+"-"+index;
    panel.classList.add("portal-subview");
    panel.id=panelId;panel.setAttribute("role","tabpanel");panel.setAttribute("aria-labelledby",tabId);
    panel.hidden=index!==0;
    const tab=document.createElement("button");
    tab.type="button";tab.className="portal-subnav-button"+(index===0?" active":"");
    tab.id=tabId;tab.dataset.panelIndex=String(index);tab.setAttribute("role","tab");tab.setAttribute("aria-controls",panelId);tab.setAttribute("aria-selected",index===0?"true":"false");
    tab.textContent=label;
    tab.addEventListener("click",()=>{
     panels.forEach((item,itemIndex)=>{item.hidden=itemIndex!==index;});
     subnav.querySelectorAll('[role="tab"]').forEach((item,itemIndex)=>{const active=itemIndex===index;item.classList.toggle("active",active);item.setAttribute("aria-selected",active?"true":"false");});
     window.scrollTo({top:0,behavior:"instant"});
    });
    subnav.appendChild(tab);
   });
   view.insertBefore(subnav,grid);
  }
  views[key]=view;host.appendChild(view);
 }
 // Remove the old dashboard's nested grid wrappers after moving their useful content.
 originalNodes.forEach(node=>{if(node.parentNode===content)node.remove();});
 if(message)content.appendChild(message);
 content.appendChild(host);
 const show=(key,updateHash=true)=>{
  if(!views[key])key="overview";
  Object.entries(views).forEach(([name,view])=>view.classList.toggle("active",name===key));
  document.querySelectorAll(".portal-bottom-nav .navitem[data-view]").forEach(link=>{
   const active=link.dataset.view===key;
   link.classList.toggle("active",active);
   if(active)link.setAttribute("aria-current","page");else link.removeAttribute("aria-current");
  });
  if(updateHash&&location.hash!=="#view-"+key)history.replaceState(null,"","#view-"+key);
  window.scrollTo({top:0,behavior:"instant"});
  if(key==="ai") loadAiTaskHistory();
 };
 document.querySelectorAll(".portal-bottom-nav .navitem[data-view]").forEach(link=>link.addEventListener("click",event=>{
  event.preventDefault();show(link.dataset.view);
 }));
 window.addEventListener("hashchange",()=>{
  const key=location.hash.replace("#view-","");
  if(views[key])show(key,false);
 });
 content.querySelectorAll("[data-portal-target]").forEach(button=>button.addEventListener("click",()=>show(button.dataset.portalTarget)));
 const initial=location.hash.startsWith("#view-")?location.hash.slice(6):"overview";
 show(initial,false);
}
async function loadMemberships() {
  const { data, error } = await supa.from("workspace_members")
    .select("workspace_id,role,status,workspaces(id,name,slug)")
    .eq("user_id", currentUser.id).eq("status", "active");
  if (error) throw error;
  memberships = (data || []).filter((m) => m.workspaces);
  if (!memberships.length) {
    byId("workspaceSetup").classList.remove("hidden");
    return;
  }
  byId("workspaceSetup").classList.add("hidden");
  byId("appShell").classList.remove("hidden");
  const select = byId("workspaceSelect");
  if (select) {
    select.innerHTML = memberships.map((m) => '<option value="' + escapeHtml(m.workspace_id) + '">' + escapeHtml(m.workspaces.name) + '</option>').join("");
    select.onchange = () => {
      activeWorkspace = memberships.find((m) => m.workspace_id === select.value);
      loadDashboard();
      if(location.hash==="#view-ai")loadAiTaskHistory();
    };
    activeWorkspace = memberships[0];
    select.value = activeWorkspace.workspace_id;
  } else {
    console.error("TavernStack UI is missing #workspaceSelect; using the first available workspace.");
    activeWorkspace = memberships[0];
  }
  loadDashboard();
  if(location.hash==="#view-ai")loadAiTaskHistory();
}

function downloadCsv(filename, rows) {
  if (!rows.length) { showAppMessage("There is no data to export.", true); return; }
  const columns = Object.keys(rows[0]);
  const quote = value => '"' + String(value ?? "").replace(/"/g, '""') + '"';
  const csv = [columns.map(quote).join(","), ...rows.map(row => columns.map(key => quote(row[key])).join(","))].join("\r\n");
  const blob = new Blob(["\uFEFF", csv], {type:"text/csv;charset=utf-8;"});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a"); link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
}
function renderStockTable(items) {
  const query = byId("stockSearch").value.trim().toLowerCase();
  const category = byId("stockCategoryFilter").value;
  const level = byId("stockLevelFilter").value;
  const filtered = items.filter((item) => {
    const low = Number(item.par_level) > 0 && Number(item.current_quantity) <= Number(item.par_level);
    return (!query || (item.name + " " + (item.barcode || "")).toLowerCase().includes(query)) &&
      (!category || item.category === category) && (level !== "low" || low);
  });
  byId("stockRows").innerHTML = filtered.length ? filtered.map((item) => {
    const low = Number(item.par_level) > 0 && Number(item.current_quantity) <= Number(item.par_level);
    return '<tr><td class="fw-semibold">' + escapeHtml(item.name) + (low ? ' <span class="status ms-1">Low</span>' : '') + '</td><td class="text-secondary">' + escapeHtml(item.category) + '</td><td class="text-end">' + Number(item.current_quantity).toLocaleString() + ' ' + escapeHtml(item.unit) + '</td><td class="text-end text-secondary">' + Number(item.par_level).toLocaleString() + '</td><td class="text-end text-nowrap"><button class="btn btn-sm btn-light border edit-stock" data-item-id="' + escapeHtml(item.id) + '" title="Edit item"><i class="bi bi-pencil"></i></button> <button class="btn btn-sm btn-light border archive-stock" data-item-id="' + escapeHtml(item.id) + '" title="Archive item"><i class="bi bi-archive"></i></button></td></tr>';
  }).join("") : '<tr><td colspan="5"><div class="empty"><i class="bi bi-box-seam"></i>No matching stock items.</div></td></tr>';
}
["stockSearch","stockCategoryFilter","stockLevelFilter"].forEach((id) => byId(id).addEventListener("input", () => renderStockTable(stockItemsForOrders)));
async function loadDashboard() {
  if (!activeWorkspace) return;
  const workspace = activeWorkspace.workspaces;
  byId("topVenueName").textContent = workspace.name;
  byId("venueSettingsForm").elements.name.value = workspace.name;
  byId("venueSettingsForm").querySelector("button").disabled = !["owner","admin"].includes(activeWorkspace.role);
  byId("venueSettingsHint").textContent = ["owner","admin"].includes(activeWorkspace.role) ? "Changes apply to everyone in this venue." : "Only venue owners and admins can change venue details.";
  byId("profileEmail").value = currentUser.email || "";
  const { data: ownProfile } = await supa.from("profiles").select("display_name").eq("id", currentUser.id).maybeSingle();
  byId("profileSettingsForm").elements.display_name.value = ownProfile?.display_name || "";
  byId("footerVenue").textContent = workspace.name;
  byId("roleLabel").textContent = activeWorkspace.role.toUpperCase();
  const isManager = ["owner","admin","manager"].includes(activeWorkspace.role);
  if (byId("smartStockImport")) byId("smartStockImport").classList.toggle("hidden", !isManager);
  if (byId("catalogueImporter")) byId("catalogueImporter").classList.toggle("hidden", !isManager);
  if (byId("rotaImporter")) byId("rotaImporter").classList.toggle("hidden", !isManager);
  document.querySelectorAll('[data-bs-target="#stockModal"],[data-bs-target="#orderModal"],[data-bs-target="#templateModal"]').forEach((el) => el.classList.toggle("hidden", !isManager));
  byId("shiftForm").classList.toggle("hidden", !isManager);

  const wid = activeWorkspace.workspace_id;
  const [stockCount, handoverCount, maintenanceCount, orderCount, stock, handovers, maintenance, movementStock, movements, orders, templates, checklistRuns, members, requests, stocktakes, reportMovements, complianceChecks, shifts, leaveRequests, availability, swapRequests, timeEntries, payRates, labourSettings, incidents] = await Promise.all([
    supa.from("stock_items").select("id", {count:"exact",head:true}).eq("workspace_id", wid).eq("is_active", true),
    supa.from("handover_notes").select("id", {count:"exact",head:true}).eq("workspace_id", wid).in("status", ["open","in_progress"]),
    supa.from("maintenance_tasks").select("id", {count:"exact",head:true}).eq("workspace_id", wid).in("status", ["open","in_progress","waiting"]),
    supa.from("purchase_orders").select("id", {count:"exact",head:true}).eq("workspace_id", wid).in("status", ["draft","submitted","part_received"]),
    supa.from("stock_items").select("id,name,category,current_quantity,par_level,unit,unit_cost,barcode,notes").eq("workspace_id", wid).eq("is_active", true).order("name").limit(8),
    supa.from("handover_notes").select("id,title,body,priority,status,created_by,created_at").eq("workspace_id", wid).in("status", ["open","in_progress"]).order("created_at", {ascending:false}).limit(5),
    supa.from("maintenance_tasks").select("id,title,description,location,priority,status,due_at,assigned_to,reported_by,created_at").eq("workspace_id", wid).order("created_at", {ascending:false}).limit(10),
    supa.from("stock_items").select("id,name,category,current_quantity,par_level,unit,unit_cost,barcode,notes").eq("workspace_id", wid).eq("is_active", true).order("name"),
    supa.from("stock_movements").select("id,movement_type,quantity,reason,reference,created_at,stock_items(name,unit)").eq("workspace_id", wid).order("created_at", {ascending:false}).limit(12),
    supa.from("purchase_orders").select("id,order_number,supplier_name,status,subtotal,created_at,purchase_order_lines(id,item_name,quantity,received_quantity,unit,stock_item_id,unit_cost)").eq("workspace_id", wid).order("created_at", {ascending:false}).limit(15),
    supa.from("checklist_templates").select("id,name,description,frequency,items").eq("workspace_id", wid).eq("is_active", true).order("name"),
    supa.from("checklist_runs").select("id,template_name,items,status,started_at,completed_at").eq("workspace_id", wid).order("started_at", {ascending:false}).limit(8),
    supa.from("workspace_members").select("id,user_id,role,status,joined_at").eq("workspace_id", wid).order("joined_at"),
    supa.from("access_requests").select("id,user_id,message,created_at").eq("workspace_id", wid).eq("status", "pending").order("created_at"),
    supa.from("stocktakes").select("id,title,items,status,created_at,completed_at").eq("workspace_id", wid).order("created_at", {ascending:false}).limit(6),
    supa.from("stock_movements").select("movement_type,quantity,unit_cost,stock_item_id,created_at,stock_items(name,unit,unit_cost)").eq("workspace_id", wid).gte("created_at", new Date(Date.now() - 30 * 86400000).toISOString()).order("created_at", {ascending:false}).limit(5000),
    supa.from("compliance_checks").select("id,category,check_name,result,measured_value,notes,checked_at,due_at").eq("workspace_id", wid).order("checked_at", {ascending:false}).limit(30),
    supa.from("staff_shifts").select("id,staff_user_id,starts_at,ends_at,role_label,notes,status").eq("workspace_id", wid).order("starts_at").limit(500),
    supa.from("staff_leave_requests").select("id,user_id,starts_on,ends_on,reason,status,created_at,reviewed_at").eq("workspace_id", wid).order("created_at", {ascending:false}).limit(100),
    supa.from("staff_availability").select("id,user_id,day_of_week,starts_at,ends_at").eq("workspace_id",wid).order("day_of_week").order("starts_at"),
    supa.from("staff_shift_swap_requests").select("id,shift_id,requester_user_id,target_user_id,message,status,created_at").eq("workspace_id",wid).order("created_at",{ascending:false}).limit(100),
    supa.from("staff_time_entries").select("id,user_id,shift_id,clocked_in_at,clocked_out_at,status,break_minutes,manager_note,corrected_at,staff_time_entry_breaks(id,started_at,ended_at)").eq("workspace_id",wid).order("clocked_in_at",{ascending:false}).limit(500),
    supa.from("staff_pay_rates").select("id,user_id,hourly_rate,effective_from").eq("workspace_id",wid).order("effective_from",{ascending:false}),
    supa.from("workspace_labour_settings").select("weekly_overtime_after_hours,overtime_multiplier").eq("workspace_id",wid).maybeSingle(),
    supa.from("venue_incidents").select("id,category,severity,status,title,occurred_at,location,details,immediate_action,reported_by,assigned_to,created_at,updated_at").eq("workspace_id",wid).order("created_at",{ascending:false}).limit(50)
  ]);
  const firstError = [stockCount,handoverCount,maintenanceCount,orderCount,stock,handovers,maintenance,movementStock,movements,orders,templates,checklistRuns,members,requests,stocktakes,reportMovements,complianceChecks,shifts,leaveRequests,availability,swapRequests,timeEntries,payRates,labourSettings,incidents].find((r) => r.error);
  if (firstError) {
    showAppMessage(firstError.error.message || "Some workspace data could not be loaded.", true);
    return;
  }
  inventoryExportRows = movementStock.data || [];
  movementExportRows = movements.data || [];
  managementReportData = {
    venue: activeWorkspace.workspaces.name,
    stockItems: movementStock.data || [],
    maintenance: maintenance.data || [],
    compliance: complianceChecks.data || [],
    shifts: shifts.data || [],
    leaveRequests: leaveRequests.data || [],
    incidents: incidents.data || [],
    timeEntries: timeEntries.data || [],
    movements: reportMovements.data || [],
    orders: orders.data || []
  };
  byId("stockCount").textContent = stockCount.count ?? 0;
  byId("handoverCount").textContent = handoverCount.count ?? 0;
  byId("maintenanceCount").textContent = maintenanceCount.count ?? 0;
  byId("orderCount").textContent = orderCount.count ?? 0;
  byId("lowStockCount").textContent = (movementStock.data||[]).filter(item=>Number(item.par_level||0)>0&&Number(item.current_quantity||0)<=Number(item.par_level||0)).length;
  byId("pendingLeaveCount").textContent = (leaveRequests.data||[]).filter(request=>request.status==="pending").length;
  const movementStats = reportMovements.data || [];
  const stockRows = movementStock.data || [];
  const money = (value) => "£" + Number(value || 0).toLocaleString("en-GB", {minimumFractionDigits:2,maximumFractionDigits:2});
  const movementValue = (movement) => Number(movement.quantity || 0) * Number(movement.unit_cost ?? movement.stock_items?.unit_cost ?? 0);
  const deliveryRows = movementStats.filter((movement) => movement.movement_type === "delivery");
  const wasteRows = movementStats.filter((movement) => movement.movement_type === "waste");
  const usageRows = movementStats.filter((movement) => ["sale","transfer_out","stocktake_out"].includes(movement.movement_type));
  byId("reportDeliveries").textContent = money(deliveryRows.reduce((sum,movement) => sum + movementValue(movement),0));
  byId("reportWaste").textContent = money(wasteRows.reduce((sum,movement) => sum + movementValue(movement),0));
  byId("reportUsage").textContent = money(usageRows.reduce((sum,movement) => sum + movementValue(movement),0));
  byId("reportStockValue").textContent = money(stockRows.reduce((sum,item) => sum + Number(item.current_quantity || 0) * Number(item.unit_cost || 0),0));
  byId("reportLowStock").textContent = stockRows.filter((item) => Number(item.par_level || 0) > 0 && Number(item.current_quantity || 0) <= Number(item.par_level || 0)).length;
  const wasteByItem = new Map();
  wasteRows.forEach((movement) => {
    const key = movement.stock_item_id || movement.stock_items?.name || "Unknown item";
    const current = wasteByItem.get(key) || {name:movement.stock_items?.name || "Archived item",quantity:0,value:0,unit:movement.stock_items?.unit || ""};
    current.quantity += Number(movement.quantity || 0);
    current.value += movementValue(movement);
    wasteByItem.set(key,current);
  });
  const topWaste = [...wasteByItem.values()].sort((a,b) => b.value-a.value).slice(0,5);
  byId("reportWasteRows").innerHTML = topWaste.length ? topWaste.map((item) => '<tr><td>' + escapeHtml(item.name) + '</td><td class="text-end">' + item.quantity.toLocaleString("en-GB",{maximumFractionDigits:3}) + ' ' + escapeHtml(item.unit) + '</td><td class="text-end fw-semibold">' + money(item.value) + '</td></tr>').join("") : '<tr><td colspan="3" class="text-center text-secondary py-3">No waste recorded in this period.</td></tr>';

  stocktakesForUI = stocktakes.data || [];
  stockItemsForOrders = movementStock.data || [];
  byId("stocktakeRows").innerHTML = stocktakesForUI.length ? stocktakesForUI.map((session) => {
    const items = Array.isArray(session.items) ? session.items : [];
    const complete = session.status === "completed";
    const counted = items.filter((item) => item.counted_quantity !== null && item.counted_quantity !== undefined && item.counted_quantity !== "").length;
    const canComplete = ["owner","admin","manager"].includes(activeWorkspace.role);
    return '<article class="border rounded-3 p-3"><div class="d-flex justify-content-between align-items-start gap-2 mb-3"><div><div class="fw-semibold small">' + escapeHtml(session.title) + '</div><div class="small text-secondary mt-1">' + counted + ' / ' + items.length + ' items counted · ' + new Date(session.created_at).toLocaleString() + '</div></div><span class="status text-capitalize">' + escapeHtml(session.status.replace("_"," ")) + '</span></div><div class="table-responsive"><table class="table table-sm mb-0"><thead><tr><th>Item</th><th class="text-end">Expected</th><th class="text-end">Counted</th></tr></thead><tbody>' + items.map((item,index) => '<tr><td>' + escapeHtml(item.item_name) + '<div class="small text-secondary">' + escapeHtml(item.unit) + '</div></td><td class="text-end text-secondary">' + Number(item.expected_quantity).toLocaleString() + '</td><td class="text-end">' + (complete ? Number(item.counted_quantity).toLocaleString() : session.status === "in_progress" ? '<input class="form-control form-control-sm stocktake-count text-end" type="number" min="0" step="0.001" value="' + (item.counted_quantity ?? '') + '" data-stocktake-id="' + escapeHtml(session.id) + '" data-item-index="' + index + '" aria-label="Count for ' + escapeHtml(item.item_name) + '" style="width:110px;margin-left:auto">' : '—') + '</td></tr>').join("") + '</tbody></table></div>' + (session.status === "in_progress" && canComplete ? '<div class="d-flex justify-content-end mt-3"><button class="btn btn-sm btn-brand complete-stocktake" data-stocktake-id="' + escapeHtml(session.id) + '" ' + (counted !== items.length || !items.length ? 'disabled' : '') + '>Reconcile & complete</button></div>' : '') + '</article>';
  }).join("") : '<div class="empty border rounded-3"><i class="bi bi-clipboard-check"></i>No stocktakes yet. Start a count to reconcile your inventory.</div>';

  const profileIds = [...new Set([...members.data.map((member) => member.user_id), ...requests.data.map((request) => request.user_id), ...maintenance.data.map((task) => task.assigned_to).filter(Boolean), ...shifts.data.map((shift) => shift.staff_user_id), ...leaveRequests.data.map((request) => request.user_id), ...availability.data.map((entry) => entry.user_id), ...swapRequests.data.flatMap((request) => [request.requester_user_id,request.target_user_id]).filter(Boolean), ...timeEntries.data.map((entry) => entry.user_id), ...payRates.data.map((rate) => rate.user_id), ...incidents.data.flatMap((incident) => [incident.reported_by,incident.assigned_to]).filter(Boolean)])];
  let profileMap = {};
  if (profileIds.length) {
    const { data: profiles, error: profileError } = await supa.from("profiles").select("id,display_name").in("id", profileIds);
    if (profileError) { showAppMessage(profileError.message || "Could not load team profiles.", true); return; }
    profileMap = Object.fromEntries((profiles || []).map((profile) => [profile.id, profile.display_name || "Team member"]));
  }
  teamMembersForUI = members.data || [];
  accessRequestsForUI = requests.data || [];
  const canManageTeam = ["owner","admin"].includes(activeWorkspace.role);
  const shiftRows = shifts.data || [];
  const upcomingMine=shiftRows.filter(s=>s.staff_user_id===currentUser.id&&["scheduled","confirmed"].includes(s.status)&&new Date(s.starts_at)>=new Date()).sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at))[0];
  byId("nextShiftSummary").textContent=upcomingMine
   ? "Your next shift: "+new Date(upcomingMine.starts_at).toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"})+" · "+new Date(upcomingMine.starts_at).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})+"–"+new Date(upcomingMine.ends_at).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})+(upcomingMine.role_label?" · "+upcomingMine.role_label:"")
   : "No upcoming shifts assigned to you.";

  const shiftStaffOptions = members.data || [];
  byId("shiftStaff").innerHTML = '<option value="">Choose staff member</option>' + shiftStaffOptions.map((member) => '<option value="' + escapeHtml(member.user_id) + '">' + escapeHtml(profileMap[member.user_id] || "Team member") + '</option>').join("");
  const today=new Date();today.setHours(0,0,0,0);
  const monday=new Date(today);monday.setDate(today.getDate()-((today.getDay()+6)%7)+rotaWeekOffset*7);
  const weekEnd=new Date(monday);weekEnd.setDate(monday.getDate()+7);
  const weekEndInclusive=new Date(weekEnd);weekEndInclusive.setDate(weekEnd.getDate()-1);
  const dateLabel=d=>d.toLocaleDateString("en-GB",{day:"numeric",month:"short"});
  byId("rotaWeekLabel").textContent=dateLabel(monday)+" – "+dateLabel(weekEndInclusive);
  const weekShifts=shiftRows.filter(s=>{const d=new Date(s.starts_at);return d>=monday&&d<weekEnd;});
  const activeWeekShifts=weekShifts.filter(s=>s.status!=="cancelled");const weekHours=activeWeekShifts.reduce((sum,s)=>sum+Math.max(0,new Date(s.ends_at)-new Date(s.starts_at))/3600000,0);const teamCount=new Set(activeWeekShifts.map(s=>s.staff_user_id)).size;
  byId("rotaWeekSummary").textContent=activeWeekShifts.length+" active shift"+(activeWeekShifts.length===1?"":"s")+" · "+weekHours.toFixed(1)+" scheduled hours · "+teamCount+" team member"+(teamCount===1?"":"s");
  if(weekShifts.length){
    const managerCanEdit=["owner","admin","manager"].includes(activeWorkspace.role);
    const days=new Map();
    weekShifts.forEach(s=>{const d=new Date(s.starts_at);d.setHours(0,0,0,0);const key=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");if(!days.has(key))days.set(key,[]);days.get(key).push(s);});
    byId("shiftRows").innerHTML =[...days.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([key,items])=>{
      const day=new Date(key+"T12:00:00");
      const dayHeader='<tr class="table-light rota-day-header"><th colspan="5" class="py-2">'+day.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"})+'</th></tr>';
      const rows=items.sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at)).map(shift=>{
        const start=new Date(shift.starts_at),end=new Date(shift.ends_at);
        return '<tr><td data-label="Time" class="text-nowrap"><div class="fw-semibold">'+start.toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})+'–'+end.toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})+'</div></td><td data-label="Team member"><div class="fw-semibold">'+escapeHtml(profileMap[shift.staff_user_id]||"Team member")+'</div></td><td data-label="Role">'+escapeHtml(shift.role_label||"—")+'</td><td data-label="Status"><span class="status text-capitalize">'+escapeHtml(shift.status.replace("_"," "))+'</span></td><td data-label="Action" class="text-end">'+(managerCanEdit&&shift.status!=="cancelled"?'<button class="btn btn-sm btn-light border cancel-shift" data-shift-id="'+escapeHtml(shift.id)+'">Cancel</button>':'—')+'</td></tr>';
      }).join("");
      return dayHeader+rows;
    }).join("");
  }else{
    byId("shiftRows").innerHTML ='<tr><td colspan="5" class="text-center py-5"><div class="fw-semibold mb-1">No shifts this week</div><div class="small text-secondary">Try another week, or add a shift if you manage the rota.</div></td></tr>';
  }
  const timeRows = timeEntries.data || [];
  timeEntriesForUI = timeRows;
  const ownOpenEntry = timeRows.find((entry) => entry.user_id === currentUser.id && !entry.clocked_out_at);
  byId("timeClockStatus").textContent = ownOpenEntry ? (ownOpenEntry.status === "on_break" ? "You're on a break" : "You're clocked in") : "Not clocked in";
  updateCurrentShiftClock(ownOpenEntry);
  byId("clockInButton").disabled = Boolean(ownOpenEntry);
  byId("breakButton").disabled = !ownOpenEntry;
  byId("clockOutButton").disabled = !ownOpenEntry;
  byId("breakButton").textContent = ownOpenEntry?.status === "on_break" ? "End break" : "Start break";
  if(!byId("timesheetFrom").value||!byId("timesheetTo").value){
    const now=new Date(),monday=new Date(now);monday.setHours(0,0,0,0);monday.setDate(now.getDate()-((now.getDay()+6)%7));
    const sunday=new Date(monday);sunday.setDate(monday.getDate()+6);
    const dateKey=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
    byId("timesheetFrom").value=dateKey(monday);byId("timesheetTo").value=dateKey(sunday);
  }
  const timeFrom=byId("timesheetFrom").value,timeTo=byId("timesheetTo").value;
  const timeRangeStart=new Date(timeFrom+"T00:00:00"),timeRangeEnd=new Date(timeTo+"T23:59:59.999");
  const visibleTimeRows=timeRows.filter(e=>{const stamp=new Date(e.clocked_in_at);return stamp>=timeRangeStart&&stamp<=timeRangeEnd;});
  const managerTime = ["owner","admin","manager"].includes(activeWorkspace.role);
  const attentionRows=visibleTimeRows.filter(e=>!e.clocked_out_at||(managerTime&&e.status==="corrected"));
  const minsForEntry = (entry) => entry.status === "corrected" ? Number(entry.break_minutes||0) : (entry.staff_time_entry_breaks||[]).reduce((sum,br) => {
    const end=br.ended_at?new Date(br.ended_at).getTime():(entry.status==="on_break"?Date.now():0);
    return sum+(end>new Date(br.started_at).getTime()?Math.floor((end-new Date(br.started_at).getTime())/60000):0);
  },Number(entry.break_minutes||0));
  const periodHours=visibleTimeRows.reduce((sum,entry)=>{
    const end=entry.clocked_out_at?new Date(entry.clocked_out_at).getTime():Date.now();
    return sum+Math.max(0,end-new Date(entry.clocked_in_at).getTime()-minsForEntry(entry)*60000)/3600000;
  },0);
  byId("timesheetPeriodHours").textContent=periodHours.toFixed(2);
  byId("timesheetOpenCount").textContent=String(visibleTimeRows.filter(e=>!e.clocked_out_at).length);
  byId("timesheetAttentionCount").textContent=String(attentionRows.length);
  const netHoursForEntry = (entry) => {
    const end=entry.clocked_out_at?new Date(entry.clocked_out_at).getTime():Date.now();
    return Math.max(0,end-new Date(entry.clocked_in_at).getTime()-minsForEntry(entry)*60000)/3600000;
  };
  const nowForTimesheet=new Date(),todayStart=new Date(nowForTimesheet);todayStart.setHours(0,0,0,0);
  const summaryWeekStart=new Date(todayStart);summaryWeekStart.setDate(todayStart.getDate()-((todayStart.getDay()+6)%7));
  const summaryWeekEnd=new Date(summaryWeekStart);summaryWeekEnd.setDate(summaryWeekStart.getDate()+7);
  const hoursBetween=(start,end)=>timeRows.filter(e=>{const t=new Date(e.clocked_in_at);return t>=start&&t<end;}).reduce((sum,e)=>sum+netHoursForEntry(e),0);
  byId("timesheetTodayHours").textContent=hoursBetween(todayStart,new Date(todayStart.getTime()+86400000)).toFixed(2)+" h";
  byId("timesheetWeekHours").textContent=hoursBetween(summaryWeekStart,summaryWeekEnd).toFixed(2)+" h";
  const dailyMap=new Map();
  visibleTimeRows.forEach(entry=>{
    const d=new Date(entry.clocked_in_at),key=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
    dailyMap.set(key,(dailyMap.get(key)||0)+netHoursForEntry(entry));
  });
  const dailyRows=[...dailyMap.entries()].sort((a,b)=>b[0].localeCompare(a[0])).slice(0,7);
  byId("timesheetDailyBreakdown").innerHTML=dailyRows.length?dailyRows.map(([key,hours])=>{
    const date=new Date(key+"T12:00:00");
    return '<div class="d-flex justify-content-between align-items-center gap-3"><span class="small">'+date.toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"})+'</span><span class="small fw-semibold">'+hours.toFixed(2)+' h</span></div>';
  }).join(""):'<div class="small text-secondary">No hours recorded in this date range.</div>';
  const overdueShifts=timeRows.filter(e=>!e.clocked_out_at&&(Date.now()-new Date(e.clocked_in_at).getTime())>12*3600000);
  byId("timesheetOverdueCount").textContent=String(overdueShifts.length);
  byId("timesheetOverdueWarning").classList.toggle("hidden",overdueShifts.length===0);
  byId("timesheetOverdueRows").innerHTML=overdueShifts.map(entry=>{
    const elapsed=Math.floor((Date.now()-new Date(entry.clocked_in_at).getTime())/3600000);
    return '<div class="small d-flex flex-wrap justify-content-between gap-2"><span class="fw-semibold">'+escapeHtml(profileMap[entry.user_id]||"Team member")+' · started '+new Date(entry.clocked_in_at).toLocaleString("en-GB")+'</span><span>'+elapsed+'h open</span></div>';
  }).join("");
  byId("timeEntryRows").innerHTML = visibleTimeRows.length ? visibleTimeRows.map((entry) => {
    const breaks=minsForEntry(entry), end=entry.clocked_out_at?new Date(entry.clocked_out_at).getTime():Date.now();
    const gross=Math.max(0,end-new Date(entry.clocked_in_at).getTime());
    const net=Math.max(0,gross-breaks*60000);
    const hours=(net/3600000).toFixed(2);
    const editable=managerTime;
    return '<tr><td data-label="Team member" class="fw-semibold">' + escapeHtml(profileMap[entry.user_id]||"Team member") + '</td><td data-label="Clocked in" class="text-nowrap">' + new Date(entry.clocked_in_at).toLocaleString("en-GB") + '</td><td data-label="Clocked out" class="text-nowrap">' + (entry.clocked_out_at?new Date(entry.clocked_out_at).toLocaleString("en-GB"):"Not clocked out") + '</td><td data-label="Break">' + breaks + ' min</td><td data-label="Net hours" class="fw-semibold">' + hours + '</td><td data-label="Status"><span class="status text-capitalize">' + escapeHtml(entry.status.replace("_"," ")) + '</span></td><td data-label="Manager action">' + (editable ? '<button class="btn btn-sm btn-light border edit-time-entry" data-id="' + escapeHtml(entry.id) + '">Correct</button>' : (entry.manager_note?escapeHtml(entry.manager_note):"—")) + '</td></tr>';
  }).join("") : '<tr><td colspan="7" class="text-center text-secondary py-3">No time entries recorded yet.</td></tr>';
  // Payroll report: manager-only pay rates are returned by RLS; staff receive no wage data.
  const isPayrollManager = ["owner","admin","manager"].includes(activeWorkspace.role);
  byId("payroll").classList.toggle("hidden", !isPayrollManager);
  const payrollPanel=byId("payroll").closest(".portal-subview");
  const payrollTab=payrollPanel?byId(payrollPanel.getAttribute("aria-labelledby")):null;
  if(payrollTab){
    payrollTab.classList.toggle("hidden",!isPayrollManager);
    payrollPanel.hidden=!isPayrollManager;
    if(!isPayrollManager){
      const reportsView=byId("reports").closest(".portal-view");
      const firstVisibleTab=[...reportsView.querySelectorAll('[role="tab"]')].find(tab=>!tab.classList.contains("hidden"));
      if(firstVisibleTab)firstVisibleTab.click();
    }
  }
  byId("payrollManagerTools").classList.toggle("hidden", !isPayrollManager);
  byId("exportPayrollButton").classList.toggle("hidden", !isPayrollManager);
  if (!byId("payrollStart").value || !byId("payrollEnd").value) {
    const now = new Date(); const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay()+6)%7));
    const sunday = new Date(monday); sunday.setDate(monday.getDate()+6);
    const dateValue = d => d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
    byId("payrollStart").value=dateValue(monday); byId("payrollEnd").value=dateValue(sunday);
  }
  const startValue=byId("payrollStart").value, endValue=byId("payrollEnd").value;
  const rangeStart=new Date(startValue+"T00:00:00"), rangeEnd=new Date(endValue+"T23:59:59.999");
  const threshold=Number(labourSettings.data?.weekly_overtime_after_hours ?? 40);
  const multiplier=Number(labourSettings.data?.overtime_multiplier ?? 1.5);
  if(isPayrollManager){
    byId("overtimeThreshold").value=String(threshold); byId("overtimeMultiplier").value=String(multiplier);
    byId("payRateStaff").innerHTML ='<option value="">Choose team member</option>'+teamMembersForUI.map(m=>'<option value="'+escapeHtml(m.user_id)+'">'+escapeHtml(profileMap[m.user_id]||"Team member")+'</option>').join("");
    byId("payRateRows").innerHTML =(payRates.data||[]).length?(payRates.data||[]).map(rate=>'<tr><td>'+escapeHtml(profileMap[rate.user_id]||"Team member")+'</td><td>£'+Number(rate.hourly_rate).toFixed(2)+'</td><td>'+new Date(rate.effective_from+"T12:00:00").toLocaleDateString("en-GB")+'</td></tr>').join(""):'<tr><td colspan="3" class="text-center text-secondary py-3">No pay rates configured. Add a rate to estimate labour cost.</td></tr>';
    byId("payRateForm").elements.effective_from.value ||= new Date().toISOString().slice(0,10);
  }
  if(endValue<startValue){
    showAppMessage("The payroll end date must be on or after the start date.",true);
  } else {
    const periodEntries=timeRows.filter(e=>new Date(e.clocked_in_at)>=rangeStart&&new Date(e.clocked_in_at)<=rangeEnd);
    const grouped=new Map();
    const breakMins=e=>e.status==="corrected"?Number(e.break_minutes||0):(e.staff_time_entry_breaks||[]).reduce((sum,b)=>{const stop=b.ended_at?new Date(b.ended_at).getTime():(e.status==="on_break"?Date.now():0);return sum+(stop>new Date(b.started_at).getTime()?Math.floor((stop-new Date(b.started_at).getTime())/60000):0);},Number(e.break_minutes||0));
    periodEntries.forEach(e=>{
      const end=e.clocked_out_at?new Date(e.clocked_out_at).getTime():Date.now();
      const net=Math.max(0,end-new Date(e.clocked_in_at).getTime()-breakMins(e)*60000)/3600000;
      const d=new Date(e.clocked_in_at); const week=new Date(d); week.setHours(0,0,0,0); week.setDate(d.getDate()-((d.getDay()+6)%7));
      const weekKey=week.getFullYear()+"-"+String(week.getMonth()+1).padStart(2,"0")+"-"+String(week.getDate()).padStart(2,"0");
      const row=grouped.get(e.user_id)||{user_id:e.user_id,hours:0,weekly:{},open:0};
      row.hours+=net; row.weekly[weekKey]=(row.weekly[weekKey]||0)+net; if(!e.clocked_out_at)row.open++;
      grouped.set(e.user_id,row);
    });
    const rates=payRates.data||[];
    payrollExportRows=[...grouped.values()].map(row=>{
      const overtime=Object.entries(row.weekly).reduce((sum,[weekKey,hours])=>{const weekStart=new Date(weekKey+"T00:00:00");const weekEnd=new Date(weekStart);weekEnd.setDate(weekEnd.getDate()+6);const weekEndKey=weekEnd.getFullYear()+"-"+String(weekEnd.getMonth()+1).padStart(2,"0")+"-"+String(weekEnd.getDate()).padStart(2,"0");return sum+(startValue<=weekKey&&endValue>=weekEndKey?Math.max(0,hours-threshold):0);},0);
      const rateRecord=rates.filter(r=>r.user_id===row.user_id&&r.effective_from<=endValue).sort((a,b)=>b.effective_from.localeCompare(a.effective_from))[0];
      const rate=rateRecord?Number(rateRecord.hourly_rate):null;
      const cost=rate===null?null:(row.hours*rate+overtime*rate*(multiplier-1));
      return {...row,name:profileMap[row.user_id]||"Team member",overtime,rate,cost};
    }).sort((a,b)=>a.name.localeCompare(b.name));
    const totalHours=payrollExportRows.reduce((s,r)=>s+r.hours,0),totalOvertime=payrollExportRows.reduce((s,r)=>s+r.overtime,0);
    const totalCost=payrollExportRows.reduce((s,r)=>s+(r.cost||0),0);
    byId("payrollHours").textContent=totalHours.toFixed(2);
    byId("payrollOvertime").textContent=totalOvertime.toFixed(2);
    byId("payrollCost").textContent=payrollExportRows.some(r=>r.rate===null)?"Rates missing":"£"+totalCost.toFixed(2);
    byId("payrollOpenEntries").textContent=String(periodEntries.filter(e=>!e.clocked_out_at).length);
    byId("payrollRows").innerHTML =payrollExportRows.length?payrollExportRows.map(r=>'<tr><td class="fw-semibold">'+escapeHtml(r.name)+'</td><td class="text-end">'+r.hours.toFixed(2)+'</td><td class="text-end">'+r.overtime.toFixed(2)+'</td><td class="text-end">'+(r.rate===null?"Not set":"£"+r.rate.toFixed(2))+'</td><td class="text-end fw-semibold">'+(r.cost===null?"—":"£"+r.cost.toFixed(2))+'</td></tr>').join(""):'<tr><td colspan="5" class="text-center text-secondary py-4">No clocking entries in this period.</td></tr>';
  }
  const dayNames = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  const availabilityRows = availability.data || [];
  byId("availabilityRows").innerHTML = availabilityRows.length ? availabilityRows.map((entry) => {
    const own = entry.user_id === currentUser.id;
    const manager = ["owner","admin","manager"].includes(activeWorkspace.role);
    return '<tr><td>' + escapeHtml(profileMap[entry.user_id] || "Team member") + '</td><td>' + dayNames[entry.day_of_week] + '</td><td class="text-nowrap">' + escapeHtml(String(entry.starts_at).slice(0,5)) + '–' + escapeHtml(String(entry.ends_at).slice(0,5)) + '</td><td class="text-end">' + (own || manager ? '<button class="btn btn-sm btn-light border text-danger delete-availability" data-id="' + escapeHtml(entry.id) + '">Remove</button>' : '—') + '</td></tr>';
  }).join("") : '<tr><td colspan="4" class="text-center text-secondary py-3">No availability submitted yet.</td></tr>';
  const ownShifts = shiftRows.filter((shift) => shift.staff_user_id === currentUser.id && shift.status === "scheduled");
  byId("swapShiftSelect").innerHTML = '<option value="">Choose your shift</option>' + ownShifts.map((shift) => '<option value="' + escapeHtml(shift.id) + '">' + new Date(shift.starts_at).toLocaleString("en-GB",{weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}) + '</option>').join("");
  byId("swapTargetSelect").innerHTML = '<option value="">Anyone available</option>' + teamMembersForUI.filter((member) => member.user_id !== currentUser.id).map((member) => '<option value="' + escapeHtml(member.user_id) + '">' + escapeHtml(profileMap[member.user_id] || "Team member") + '</option>').join("");
  const swapRows = swapRequests.data || [];
  byId("shiftSwapRows").innerHTML = swapRows.length ? swapRows.map((request) => {
    const shift = shiftRows.find((item) => item.id === request.shift_id);
    const requester = profileMap[request.requester_user_id] || "Team member";
    const target = request.target_user_id ? (profileMap[request.target_user_id] || "Team member") : "Open to team";
    const manager = ["owner","admin","manager"].includes(activeWorkspace.role);
    let action = "—";
    if (request.status === "pending" && (request.target_user_id === currentUser.id || (!request.target_user_id && request.requester_user_id !== currentUser.id))) action = '<button class="btn btn-sm btn-light border accept-swap" data-id="' + escapeHtml(request.id) + '">Accept</button>';
    else if (request.status === "accepted" && manager) action = '<button class="btn btn-sm btn-brand approve-swap" data-id="' + escapeHtml(request.id) + '">Approve</button>';
    else if (request.status === "pending" && manager) action = '<button class="btn btn-sm btn-light border reject-swap" data-id="' + escapeHtml(request.id) + '">Decline</button>';
    else if (request.status === "pending" && request.requester_user_id === currentUser.id) action = '<button class="btn btn-sm btn-light border cancel-swap" data-id="' + escapeHtml(request.id) + '">Cancel</button>';
    return '<tr><td><div class="fw-semibold">' + (shift ? new Date(shift.starts_at).toLocaleString("en-GB",{weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}) : "Scheduled shift") + '</div><div class="small text-secondary">' + escapeHtml(requester) + (request.message ? ' · ' + escapeHtml(request.message) : '') + '</div></td><td>' + escapeHtml(target) + '</td><td><span class="status text-capitalize">' + escapeHtml(request.status) + '</span></td><td class="text-end">' + action + '</td></tr>';
  }).join("") : '<tr><td colspan="4" class="text-center text-secondary py-3">No shift cover requests yet.</td></tr>';
  const leaveRows = leaveRequests.data || [];
  const canReviewLeave = ["owner","admin","manager"].includes(activeWorkspace.role);
  byId("leaveRequestRows").innerHTML = leaveRows.length ? leaveRows.map((request) => {
    const startDate = new Date(request.starts_on + "T12:00:00");
    const endDate = new Date(request.ends_on + "T12:00:00");
    const actions = canReviewLeave && request.status === "pending"
      ? '<div class="d-flex gap-1 justify-content-end"><button class="btn btn-sm btn-brand review-leave" data-request-id="' + escapeHtml(request.id) + '" data-decision="approved">Approve</button><button class="btn btn-sm btn-light border review-leave" data-request-id="' + escapeHtml(request.id) + '" data-decision="rejected">Decline</button></div>'
      : '<span class="small text-secondary">' + (request.reviewed_at ? "Reviewed" : "—") + '</span>';
    return '<tr><td><div class="fw-semibold">' + escapeHtml(profileMap[request.user_id] || "Team member") + '</div><div class="small text-secondary">' + escapeHtml(request.reason || "No reason supplied") + '</div></td><td class="text-nowrap">' + startDate.toLocaleDateString("en-GB") + (request.ends_on !== request.starts_on ? " – " + endDate.toLocaleDateString("en-GB") : "") + '</td><td><span class="status text-capitalize">' + escapeHtml(request.status) + '</span></td><td class="text-end">' + actions + '</td></tr>';
  }).join("") : '<tr><td colspan="4" class="text-center text-secondary py-4">No leave requests yet.</td></tr>';
  byId("teamRows").innerHTML = teamMembersForUI.length ? teamMembersForUI.map((member) => {
    const isSelf = member.user_id === currentUser.id;
    const protectedTarget = activeWorkspace.role === "admin" && ["owner","admin"].includes(member.role);
    const canEdit = canManageTeam && !isSelf && !protectedTarget;
    const roles = [...new Set([member.role, ...(activeWorkspace.role === "owner" ? ["owner","admin","manager","staff"] : ["manager","staff"])])];
    const roleControl = '<select class="form-select form-select-sm member-role" data-member-id="' + escapeHtml(member.id) + '" ' + (!canEdit ? "disabled" : "") + '>' + roles.map((role) => '<option value="' + role + '" ' + (member.role === role ? "selected" : "") + '>' + role + '</option>').join("") + '</select>';
    const removeControl = canEdit ? '<button class="btn btn-sm btn-light border text-danger remove-member" data-member-id="' + escapeHtml(member.id) + '" aria-label="Remove team member"><i class="bi bi-person-x"></i></button>' : '<span class="small text-secondary">' + (isSelf ? "You" : "—") + '</span>';
    return '<tr><td><div class="fw-semibold">' + escapeHtml(profileMap[member.user_id] || "Team member") + '</div><div class="small text-secondary">' + escapeHtml(member.user_id.slice(0,8)) + '…</div></td><td>' + roleControl + '</td><td class="text-end">' + removeControl + '</td></tr>';
  }).join("") : '<tr><td colspan="3" class="text-center text-secondary py-4">No team members yet.</td></tr>';
  byId("accessRequestRows").innerHTML = accessRequestsForUI.length ? accessRequestsForUI.map((request) =>
    '<article class="border rounded-3 p-3"><div class="fw-semibold small">' + escapeHtml(profileMap[request.user_id] || "New team member") + '</div><div class="small text-secondary mt-1">' + escapeHtml(request.message || "No message provided") + '</div><div class="small text-secondary mt-2">' + new Date(request.created_at).toLocaleDateString() + '</div>' + (canManageTeam ? '<div class="d-flex gap-2 mt-3"><button class="btn btn-sm btn-brand approve-access" data-request-id="' + escapeHtml(request.id) + '">Approve as staff</button><button class="btn btn-sm btn-light border reject-access" data-request-id="' + escapeHtml(request.id) + '">Decline</button></div>' : '') + '</article>'
  ).join("") : '<div class="empty border rounded-3"><i class="bi bi-person-check"></i>No pending access requests.</div>';

  templatesForStart = templates.data || [];
  byId("templateRows").innerHTML = templates.data.length ? templates.data.map((template) =>
    '<article class="border rounded-3 p-3"><div class="d-flex justify-content-between align-items-start gap-2"><div><div class="fw-semibold small">' + escapeHtml(template.name) + '</div><div class="small text-secondary text-capitalize mt-1">' + escapeHtml(template.frequency) + ' · ' + (template.items || []).length + ' tasks</div></div><button class="btn btn-sm btn-light border start-checklist" data-template-id="' + escapeHtml(template.id) + '">Start</button></div>' + (template.description ? '<div class="small text-secondary mt-2">' + escapeHtml(template.description) + '</div>' : '') + '</article>'
  ).join("") : '<div class="empty border rounded-3"><i class="bi bi-check2-square"></i>No templates yet. Create your first shift checklist.</div>';
  byId("checklistRunRows").innerHTML = checklistRuns.data.length ? checklistRuns.data.map((run) => {
    const items = Array.isArray(run.items) ? run.items : [];
    const done = items.filter((item) => item.done).length;
    const isComplete = run.status === "completed";
    return '<article class="border rounded-3 p-3"><div class="d-flex justify-content-between align-items-start gap-2"><div><div class="fw-semibold small">' + escapeHtml(run.template_name) + '</div><div class="small text-secondary mt-1">' + done + ' of ' + items.length + ' complete · ' + new Date(run.started_at).toLocaleString() + '</div></div><span class="status text-capitalize">' + (isComplete ? 'completed' : 'in progress') + '</span></div>' + (isComplete ? '' : '<div class="d-grid gap-2 mt-3">' + items.map((item,index) => '<label class="d-flex gap-2 align-items-start small"><input class="form-check-input mt-1 checklist-item-toggle" type="checkbox" data-run-id="' + escapeHtml(run.id) + '" data-item-index="' + index + '" ' + (item.done ? 'checked' : '') + '><span>' + escapeHtml(item.label || item.name || 'Checklist item') + '</span></label>').join("") + '</div><button class="btn btn-sm btn-brand mt-3 complete-checklist" data-run-id="' + escapeHtml(run.id) + '" ' + (done !== items.length || !items.length ? 'disabled' : '') + '>Complete checklist</button>') + '</article>';
  }).join("") : '<div class="empty border rounded-3"><i class="bi bi-list-check"></i>No checklists started yet.</div>';

  byId("orderRows").innerHTML = orders.data.length ? orders.data.map((order) => {
    const statuses = order.status === "draft" ? ["draft","submitted","cancelled"] : order.status === "submitted" ? ["submitted","cancelled"] : [order.status];
    const linesText = (order.purchase_order_lines || []).map((line) => escapeHtml(line.item_name) + " · " + Number(line.received_quantity || 0).toLocaleString() + "/" + Number(line.quantity).toLocaleString() + " " + escapeHtml(line.unit)).join(" · ");
    const canReceive = isManager && ["submitted","part_received"].includes(order.status);
    const canChangeStatus = isManager && ["draft","submitted"].includes(order.status);
    return '<tr><td><div class="fw-semibold">' + escapeHtml(order.order_number) + '</div><div class="small text-secondary">' + (order.purchase_order_lines || []).length + ' line(s)</div></td><td>' + escapeHtml(order.supplier_name) + '<div class="small text-secondary text-truncate" style="max-width:260px">' + linesText + '</div></td><td class="text-secondary text-nowrap">' + new Date(order.created_at).toLocaleDateString() + '</td><td class="text-end fw-semibold">£' + Number(order.subtotal).toFixed(2) + '</td><td><div class="d-flex align-items-center gap-2"><select class="form-select form-select-sm order-status" data-order-id="' + escapeHtml(order.id) + '" style="min-width:125px" ' + (!canChangeStatus ? "disabled" : "") + '>' + statuses.map((status) => '<option value="' + status + '" ' + (order.status === status ? "selected" : "") + '>' + status.replace("_"," ") + '</option>').join("") + '</select>' + (order.status === "received" ? '<span class="status">Received</span>' : canReceive ? '<button class="btn btn-sm btn-brand receive-order" data-order-id="' + escapeHtml(order.id) + '">Receive delivery</button>' : '') + '</div></td></tr>';
  }).join("") : '<tr><td colspan="5"><div class="empty"><i class="bi bi-receipt"></i>No purchase orders yet. Create your first supplier order.</div></td></tr>';

  stockItemsForOrders = movementStock.data || [];
  renderStockTable(stockItemsForOrders);
  const categories = [...new Set(stockItemsForOrders.map((item) => item.category || "Uncategorised"))].sort();
  byId("stockCategoryFilter").innerHTML = '<option value="">All categories</option>' + categories.map((category) => '<option value="' + escapeHtml(category) + '">' + escapeHtml(category) + '</option>').join("");

  byId("handoverRows").innerHTML = handovers.data.length ? handovers.data.map((note) => {
    const canUpdate = isManager || note.created_by === currentUser.id;
    const nextStatus = note.status === "open" ? "in_progress" : note.status === "in_progress" ? "resolved" : "";
    const action = canUpdate && nextStatus
      ? '<button class="btn btn-sm btn-light border handover-status" data-note-id="' + escapeHtml(note.id) + '" data-next-status="' + nextStatus + '">' + (nextStatus === "in_progress" ? "Pick up" : "Resolve") + '</button>'
      : '';
    return '<article class="py-3 border-bottom"><div class="d-flex justify-content-between gap-2"><div class="fw-semibold small">' + escapeHtml(note.title) + '</div><span class="status">' + escapeHtml(note.priority) + ' · ' + escapeHtml(note.status.replace("_"," ")) + '</span></div><div class="small text-secondary mt-2">' + escapeHtml(note.body.length > 130 ? note.body.slice(0,127) + "…" : note.body) + '</div><div class="d-flex justify-content-between align-items-center gap-2 mt-2"><div class="small text-secondary">' + new Date(note.created_at).toLocaleString() + '</div>' + action + '</div></article>';
  }).join("") : '<div class="empty"><i class="bi bi-arrow-left-right"></i>No handover notes yet.</div>';

  byId("movementStockItem").innerHTML = '<option value="">Choose an item…</option>' + movementStock.data.map((item) => '<option value="' + escapeHtml(item.id) + '">' + escapeHtml(item.name) + ' · ' + escapeHtml(item.unit) + '</option>').join("");
  byId("movementRows").innerHTML = movements.data.length ? movements.data.map((movement) => {
    const incoming = ["delivery","transfer_in"].includes(movement.movement_type);
    const direction = incoming ? "+" : "−";
    const label = movement.movement_type.replace("_"," ");
    return '<tr><td class="fw-semibold">' + escapeHtml(movement.stock_items?.name || "Stock item") + '</td><td class="text-capitalize">' + escapeHtml(label) + '</td><td class="text-end fw-semibold ' + (incoming ? 'text-success' : 'text-danger') + '">' + direction + Number(movement.quantity).toLocaleString() + ' ' + escapeHtml(movement.stock_items?.unit || "") + '</td><td class="text-secondary">' + escapeHtml(movement.reason || movement.reference || "—") + '</td><td class="text-secondary text-nowrap">' + new Date(movement.created_at).toLocaleDateString() + '</td></tr>';
  }).join("") : '<tr><td colspan="5"><div class="empty"><i class="bi bi-arrow-down-up"></i>No stock movements recorded yet.</div></td></tr>';

  const complianceRows = complianceChecks.data || [];
  const resultLabels = {pass:"Pass",fail:"Fail",action_required:"Action required",not_applicable:"N/A"};
  const categoryLabels = {food_safety:"Food safety",cellar:"Cellar",fire_safety:"Fire safety",cleaning:"Cleaning",licensing:"Licensing",general:"General"};
  byId("complianceRows").innerHTML = complianceRows.length ? complianceRows.map((record) => '<tr><td class="text-nowrap">' + new Date(record.checked_at).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"}) + '</td><td><div class="fw-semibold">' + escapeHtml(record.check_name) + '</div><div class="small text-secondary">' + escapeHtml(categoryLabels[record.category] || record.category) + '</div></td><td>' + escapeHtml(record.measured_value || "—") + '</td><td><span class="status ' + (record.result === "fail" || record.result === "action_required" ? "text-danger" : "") + '">' + escapeHtml(resultLabels[record.result] || record.result) + '</span></td><td class="text-nowrap">' + (record.due_at ? new Date(record.due_at + "T12:00:00").toLocaleDateString("en-GB") : "—") + '</td><td class="small text-secondary">' + escapeHtml(record.notes || "—") + '</td></tr>').join("") : '<tr><td colspan="6" class="text-center text-secondary py-4">No compliance records yet. Add your first check above.</td></tr>';
  const incidentRows = incidents.data || [];
  byId("incidentRows").innerHTML = incidentRows.length ? incidentRows.map((incident) => {
    const reporter = profileMap[incident.reported_by] || "Team member";
    const statusControl = isManager
      ? '<select class="form-select form-select-sm incident-status" data-incident-id="' + escapeHtml(incident.id) + '" data-previous-status="' + escapeHtml(incident.status) + '" aria-label="Incident status"><option value="open" ' + (incident.status==="open"?"selected":"") + '>Open</option><option value="investigating" ' + (incident.status==="investigating"?"selected":"") + '>Investigating</option><option value="resolved" ' + (incident.status==="resolved"?"selected":"") + '>Resolved</option></select>'
      : '<span class="status text-capitalize">' + escapeHtml(incident.status) + '</span>';
    return '<article class="border rounded-3 p-3"><div class="d-flex flex-wrap justify-content-between align-items-start gap-2"><div><div class="fw-semibold small">' + escapeHtml(incident.title) + '</div><div class="small text-secondary mt-1">' + new Date(incident.occurred_at).toLocaleString("en-GB") + ' · ' + escapeHtml(incident.location || "Location not specified") + '</div></div><div class="d-flex gap-2"><span class="status text-capitalize">' + escapeHtml(incident.severity) + '</span><span class="status text-capitalize">' + escapeHtml(incident.category.replace("_"," ")) + '</span></div></div><p class="small mb-2 mt-3">' + escapeHtml(incident.details) + '</p>' + (incident.immediate_action ? '<div class="small text-secondary"><strong>Immediate action:</strong> ' + escapeHtml(incident.immediate_action) + '</div>' : '') + '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3"><span class="small text-secondary">Reported by ' + escapeHtml(reporter) + '</span>' + statusControl + '</div></article>';
  }).join("") : '<div class="empty border rounded-3"><i class="bi bi-shield-exclamation"></i>No incidents reported.</div>';

  byId("maintenanceAssignee").innerHTML = '<option value="">Unassigned</option>' + teamMembersForUI.filter((member) => member.status === "active").map((member) => '<option value="' + escapeHtml(member.user_id) + '">' + escapeHtml(profileMap[member.user_id] || "Team member") + '</option>').join("");
  maintenanceTasksForUI = maintenance.data || [];
  byId("maintenanceRows").innerHTML = maintenanceTasksForUI.length ? maintenanceTasksForUI.map((task) =>
    '<div class="col-md-6"><article class="p-3 rounded-3 border h-100"><div class="d-flex justify-content-between align-items-start gap-2"><span class="fw-semibold small">' + escapeHtml(task.title) + '</span><span class="status text-capitalize">' + escapeHtml(task.priority) + '</span></div>' +
    (task.description ? '<p class="small text-secondary mt-2 mb-1">' + escapeHtml(task.description) + '</p>' : '') +
    '<div class="small text-secondary mt-2">' + escapeHtml(task.location || "Venue") + (task.due_at ? ' · Due ' + new Date(task.due_at).toLocaleDateString() : '') + '</div>' +
    '<div class="small text-secondary mt-1">' + (task.assigned_to ? 'Assigned to ' + escapeHtml(profileMap[task.assigned_to] || "Team member") : 'Unassigned') + '</div>' +
    '<div class="d-flex align-items-center justify-content-between gap-2 mt-3"><span class="small text-secondary text-capitalize">' + escapeHtml(task.status.replace("_"," ")) + '</span><div class="d-flex align-items-center gap-2">' + (isManager || task.reported_by === currentUser.id ? '<button class="btn btn-sm btn-light border edit-maintenance" data-task-id="' + escapeHtml(task.id) + '" aria-label="Edit maintenance task"><i class="bi bi-pencil"></i></button>' : '') + '<select class="form-select form-select-sm maintenance-status" data-task-id="' + escapeHtml(task.id) + '" aria-label="Update task status" style="max-width:145px" '+ (isManager || task.reported_by === currentUser.id || task.assigned_to === currentUser.id ? "" : "disabled") + '><option value="open" ' + (task.status === "open" ? "selected" : "") + '>Open</option><option value="in_progress" ' + (task.status === "in_progress" ? "selected" : "") + '>In progress</option><option value="waiting" ' + (task.status === "waiting" ? "selected" : "") + '>Waiting</option><option value="completed" ' + (task.status === "completed" ? "selected" : "") + '>Completed</option><option value="cancelled" ' + (task.status === "cancelled" ? "selected" : "") + '>Cancelled</option></select></div></div></article></div>'
  ).join("") : '<div class="empty w-100"><i class="bi bi-tools"></i>No maintenance tasks have been logged.</div>';
}

byId("workspaceForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const name = form.elements.name.value.trim();
  const base = slugify(name);
  if (!base) return;
  const button = byId("createWorkspaceButton");
  button.disabled = true;
  button.textContent = "Creating workspace…";
  try {
    const slug = base + "-" + crypto.randomUUID().slice(0,6);
    const { data: workspaceId, error } = await supa.rpc("create_workspace", {
      p_name: name,
      p_slug: slug
    });
    if (error) throw error;
    if (!workspaceId) throw new Error("The workspace was not created. Please try again.");
    byId("setupMessage").textContent = "Your venue is ready. Opening your workspace…";
    await loadMemberships();
  } catch (error) {
    byId("setupMessage").textContent = error.message || "We could not create your workspace.";
    byId("setupMessage").style.background = "#fff0f0";
    byId("setupMessage").style.color = "#9b2929";
  } finally {
    button.disabled = false;
    button.textContent = "Create venue workspace";
  }
});

byId("venueSettingsForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!activeWorkspace || !["owner","admin"].includes(activeWorkspace.role)) return;
  const button = byId("saveVenueSettings");
  const name = event.currentTarget.elements.name.value.trim();
  if (!name) return;
  button.disabled = true;
  try {
    const { error } = await supa.from("workspaces").update({name}).eq("id", activeWorkspace.workspace_id);
    if (error) throw error;
    activeWorkspace.workspaces.name = name;
    memberships = memberships.map((membership) => membership.workspace_id === activeWorkspace.workspace_id ? activeWorkspace : membership);
    byId("topVenueName").textContent = name; byId("footerVenue").textContent = name;
    showAppMessage("Venue details updated.");
  } catch (error) { showAppMessage(error.message || "Could not update venue details.", true); }
  finally { button.disabled = false; }
});
byId("profileSettingsForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = byId("saveProfileSettings");
  button.disabled = true;
  try {
    const display_name = event.currentTarget.elements.display_name.value.trim();
    const { error } = await supa.from("profiles").upsert({id:currentUser.id,display_name,updated_at:new Date().toISOString()});
    if (error) throw error;
    byId("avatar").textContent = (display_name || currentUser.email || "U").slice(0,1).toUpperCase();
    showAppMessage("Your profile has been updated.");
    await loadDashboard();
  } catch (error) { showAppMessage(error.message || "Could not update your profile.", true); }
  finally { button.disabled = false; }
});
byId("stockForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!activeWorkspace || !["owner","admin","manager"].includes(activeWorkspace.role)) return;
  const form = event.currentTarget, button = byId("saveStockButton");
  button.disabled = true;
  try {
    const values = {
      name: form.elements.name.value.trim(),
      category: form.elements.category.value.trim() || "Uncategorised",
      unit: form.elements.unit.value.trim() || "each",
      par_level: Number(form.elements.par.value || 0),
      unit_cost: form.elements.unit_cost.value === "" ? null : Number(form.elements.unit_cost.value),
      barcode: form.elements.barcode.value.trim() || null,
      notes: form.elements.notes.value.trim() || null
    };
    if (editingStockItemId) {
      const { error } = await supa.from("stock_items").update(values).eq("id", editingStockItemId).eq("workspace_id", activeWorkspace.workspace_id);
      if (error) throw error;
      showAppMessage("Inventory item updated. Use stock movements to change its on-hand quantity.");
    } else {
      const initialQuantity = Number(form.elements.quantity.value || 0);
      const { data: item, error } = await supa.from("stock_items").insert({
        workspace_id: activeWorkspace.workspace_id, ...values, current_quantity: 0, created_by: currentUser.id
      }).select("id").single();
      if (error) throw error;
      if (initialQuantity > 0) {
        const { error: movementError } = await supa.from("stock_movements").insert({
          workspace_id: activeWorkspace.workspace_id, stock_item_id: item.id,
          movement_type: "adjustment", quantity: initialQuantity,
          reason: "Opening stock balance", created_by: currentUser.id
        });
        if (movementError) { await supa.from("stock_items").delete().eq("id", item.id); throw movementError; }
      }
      showAppMessage("Stock item added.");
    }
    bootstrap.Modal.getOrCreateInstance(byId("stockModal")).hide();
    form.reset(); editingStockItemId = null;
    byId("stockModalTitle").textContent = "Add stock item";
    byId("stockQuantityField").classList.remove("hidden");
    form.elements.unit.value = "each"; form.elements.quantity.value = "0"; form.elements.par.value = "0";
    await loadDashboard();
  } catch (error) { showAppMessage(error.message || "Could not save the stock item.", true); }
  finally { button.disabled = false; }
});
byId("stockRows").addEventListener("click", async (event) => {
  const edit = event.target.closest(".edit-stock"), archive = event.target.closest(".archive-stock");
  if (!edit && !archive) return;
  if (!activeWorkspace || !["owner","admin","manager"].includes(activeWorkspace.role)) return;
  const item = stockItemsForOrders.find((entry) => entry.id === (edit || archive).dataset.itemId);
  if (archive) {
    if (!window.confirm("Archive this item? It will leave active inventory but its movement history will remain.")) return;
    archive.disabled = true;
    try {
      const { error } = await supa.from("stock_items").update({is_active:false}).eq("id", archive.dataset.itemId).eq("workspace_id", activeWorkspace.workspace_id);
      if (error) throw error;
      showAppMessage("Inventory item archived."); await loadDashboard();
    } catch (error) { showAppMessage(error.message || "Could not archive this item.", true); }
    return;
  }
  if (!item) return;
  editingStockItemId = item.id;
  const form = byId("stockForm");
  form.elements.name.value = item.name;
  form.elements.category.value = item.category || "";
  form.elements.unit.value = item.unit || "each";
  form.elements.par.value = item.par_level ?? 0;
  form.elements.unit_cost.value = item.unit_cost ?? "";
  form.elements.barcode.value = item.barcode || "";
  form.elements.notes.value = item.notes || "";
  byId("stockQuantityField").classList.add("hidden");
  byId("stockModalTitle").textContent = "Edit inventory item";
  bootstrap.Modal.getOrCreateInstance(byId("stockModal")).show();
});
byId("stockModal").addEventListener("hidden.bs.modal", () => {
  if (!editingStockItemId) return;
  editingStockItemId = null; byId("stockForm").reset();
  byId("stockQuantityField").classList.remove("hidden");
  byId("stockModalTitle").textContent = "Add stock item";
});

byId("movementForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!activeWorkspace) return;
  const form = event.currentTarget;
  const button = byId("saveMovementButton");
  button.disabled = true;
  try {
    const { error } = await supa.from("stock_movements").insert({
      workspace_id: activeWorkspace.workspace_id,
      stock_item_id: form.elements.stock_item_id.value,
      movement_type: form.elements.movement_type.value,
      quantity: Number(form.elements.quantity.value),
      reason: form.elements.reason.value.trim() || null,
      created_by: currentUser.id
    });
    if (error) throw error;
    bootstrap.Modal.getOrCreateInstance(byId("movementModal")).hide();
    form.reset();
    showAppMessage("Stock movement recorded and inventory updated.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not record the stock movement.", true);
  } finally { button.disabled = false; }
});

byId("handoverForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = byId("saveHandoverButton");
  button.disabled = true;
  try {
    const { error } = await supa.from("handover_notes").insert({
      workspace_id: activeWorkspace.workspace_id,
      title: form.elements.title.value.trim(),
      body: form.elements.body.value.trim(),
      priority: form.elements.priority.value,
      created_by: currentUser.id
    });
    if (error) throw error;
    bootstrap.Modal.getOrCreateInstance(byId("handoverModal")).hide();
    form.reset();
    showAppMessage("Handover note saved.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not save the handover note.", true);
  } finally { button.disabled = false; }
});

byId("handoverRows").addEventListener("click",async(event)=>{
 const button=event.target.closest(".handover-status");if(!button)return;
 button.disabled=true;
 try{
  const {error}=await supa.from("handover_notes").update({status:button.dataset.nextStatus})
   .eq("id",button.dataset.noteId).eq("workspace_id",activeWorkspace.workspace_id);
  if(error)throw error;
  showAppMessage(button.dataset.nextStatus==="resolved"?"Handover note resolved.":"Handover note picked up.");await loadDashboard();
 }catch(error){showAppMessage(error.message||"Could not update this handover note.",true);await loadDashboard();}
 finally{button.disabled=false;}
});

byId("templateForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!activeWorkspace || !["owner","admin","manager"].includes(activeWorkspace.role)) return;
  const form = event.currentTarget;
  const labels = form.elements.items.value.split("\n").map((item) => item.trim()).filter(Boolean);
  if (!labels.length) return showAppMessage("Add at least one checklist task.", true);
  const button = byId("saveTemplateButton");
  button.disabled = true;
  try {
    const items = labels.map((label) => ({ id: crypto.randomUUID(), label, done: false }));
    const { error } = await supa.from("checklist_templates").insert({
      workspace_id: activeWorkspace.workspace_id,
      name: form.elements.name.value.trim(),
      description: form.elements.description.value.trim() || null,
      frequency: form.elements.frequency.value,
      items,
      created_by: currentUser.id
    });
    if (error) throw error;
    bootstrap.Modal.getOrCreateInstance(byId("templateModal")).hide();
    form.reset();
    showAppMessage("Checklist template created.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not create the checklist template.", true);
  } finally { button.disabled = false; }
});

byId("templateRows").addEventListener("click", async (event) => {
  const button = event.target.closest(".start-checklist");
  if (!button) return;
  button.disabled = true;
  try {
    const template = templatesForStart.find((item) => item.id === button.dataset.templateId);
    if (!template) throw new Error("Checklist template not found. Refresh and try again.");
    const items = (template.items || []).map((item) => ({ id: item.id || crypto.randomUUID(), label: item.label || item.name || String(item), done: false }));
    const { error } = await supa.from("checklist_runs").insert({
      workspace_id: activeWorkspace.workspace_id,
      template_id: template.id,
      template_name: template.name,
      items,
      status: "in_progress"
    });
    if (error) throw error;
    showAppMessage("Checklist started.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not start the checklist.", true);
  } finally { button.disabled = false; }
});

byId("checklistRunRows").addEventListener("change", async (event) => {
  const checkbox = event.target.closest(".checklist-item-toggle");
  if (!checkbox) return;
  checkbox.disabled = true;
  try {
    const { error } = await supa.rpc("set_checklist_item", {
      p_run_id: checkbox.dataset.runId,
      p_item_index: Number(checkbox.dataset.itemIndex),
      p_done: checkbox.checked
    });
    if (error) throw error;
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not update the checklist.", true);
    await loadDashboard();
  }
});

byId("checklistRunRows").addEventListener("click", async (event) => {
  const button = event.target.closest(".complete-checklist");
  if (!button) return;
  button.disabled = true;
  try {
    const { error } = await supa.rpc("complete_checklist_run", { p_run_id: button.dataset.runId });
    if (error) throw error;
    showAppMessage("Checklist completed and recorded.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not complete the checklist.", true);
    await loadDashboard();
  }
});

byId("startStocktakeButton").addEventListener("click", async () => {
  const button = byId("startStocktakeButton");
  button.disabled = true;
  try {
    const { data: items, error: stockError } = await supa.from("stock_items").select("id,name,unit,current_quantity").eq("workspace_id", activeWorkspace.workspace_id).eq("is_active", true).order("name");
    if (stockError) throw stockError;
    if (!items.length) throw new Error("Add stock items before starting a stocktake.");
    const snapshot = items.map((item) => ({
      stock_item_id: item.id,
      item_name: item.name,
      unit: item.unit,
      expected_quantity: Number(item.current_quantity),
      counted_quantity: null
    }));
    const title = "Stocktake · " + new Date().toLocaleString();
    const { error } = await supa.from("stocktakes").insert({
      workspace_id: activeWorkspace.workspace_id,
      title,
      items: snapshot,
      created_by: currentUser.id
    });
    if (error) throw error;
    showAppMessage("Stocktake started. Enter the physical count for each item.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not start a stocktake.", true);
  } finally { button.disabled = false; }
});

byId("stocktakeRows").addEventListener("change", async (event) => {
  const input = event.target.closest(".stocktake-count");
  if (!input) return;
  const session = stocktakesForUI.find((item) => item.id === input.dataset.stocktakeId);
  if (!session) return;
  const value = input.value === "" ? null : Number(input.value);
  if (value !== null && (!Number.isFinite(value) || value < 0)) {
    showAppMessage("Enter a valid non-negative count.", true);
    return;
  }
  input.disabled = true;
  try {
    const { error } = await supa.rpc("set_stocktake_count", {
      p_stocktake_id: session.id,
      p_item_index: Number(input.dataset.itemIndex),
      p_counted_quantity: value
    });
    if (error) throw error;
    showAppMessage("Stock count saved.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not save this stock count.", true);
    await loadDashboard();
  }
});

byId("stocktakeRows").addEventListener("click", async (event) => {
  const button = event.target.closest(".complete-stocktake");
  if (!button || !["owner","admin","manager"].includes(activeWorkspace.role)) return;
  const session = stocktakesForUI.find((item) => item.id === button.dataset.stocktakeId);
  if (!session) return;
  const items = Array.isArray(session.items) ? session.items : [];
  if (!items.length || items.some((item) => item.counted_quantity === null || item.counted_quantity === undefined || item.counted_quantity === "")) {
    showAppMessage("Count every item before completing the stocktake.", true);
    return;
  }
  button.disabled = true;
  try {
    const { error } = await supa.rpc("complete_stocktake", { p_stocktake_id: session.id });
    if (error) throw error;
    showAppMessage("Stocktake reconciled. Inventory and movement history have been updated.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not complete this stocktake.", true);
    await loadDashboard();
  }
});

function addOrderLineRow() {
  const row = document.createElement("div");
  row.className = "order-line-row border rounded-3 p-2";
  const itemOptions = '<option value="">Not linked to inventory</option>' + stockItemsForOrders.map((item) => '<option value="' + escapeHtml(item.id) + '" data-name="' + escapeHtml(item.name) + '" data-unit="' + escapeHtml(item.unit) + '">' + escapeHtml(item.name) + '</option>').join("");
  row.innerHTML = '<div class="row g-2 align-items-end"><div class="col-md-4"><label class="form-label small mb-1">Inventory item</label><select class="form-select order-stock-link" name="stock_item_id">' + itemOptions + '</select></div><div class="col-md-4"><label class="form-label small mb-1">Order description</label><input class="form-control" name="item_name" required maxlength="160" placeholder="e.g. Tennents Lager"></div><div class="col-4 col-md-1"><label class="form-label small mb-1">Qty</label><input class="form-control" name="quantity" type="number" min="0.001" step="0.001" required value="1"></div><div class="col-4 col-md-2"><label class="form-label small mb-1">Unit</label><input class="form-control" name="unit" required maxlength="40" value="each"></div><div class="col-4 col-md-2"><label class="form-label small mb-1">Unit £</label><input class="form-control" name="unit_cost" type="number" min="0" step="0.01" placeholder="Required" value=""></div><div class="col-md-1 text-end"><button type="button" class="btn btn-light border remove-order-line" aria-label="Remove line"><i class="bi bi-trash"></i></button></div></div>';
  byId("orderLineRows").appendChild(row);
}
byId("orderLineRows").addEventListener("change", (event) => {
  const select = event.target.closest(".order-stock-link");
  if (!select) return;
  const option = select.selectedOptions[0];
  const row = select.closest(".order-line-row");
  if (option?.dataset.name) row.querySelector('[name="item_name"]').value = option.dataset.name;
  if (option?.dataset.unit) row.querySelector('[name="unit"]').value = option.dataset.unit;
});

// Product Catalogue Importer — CSV preview, duplicate detection and explicit approval.
let catalogueImportRows = [];
function parseCatalogueCsv(text) {
  const source=String(text??"").replace(/^\uFEFF/,"");
  const rows=[]; let row=[],field="",quoted=false,closedQuote=false;
  for(let i=0;i<source.length;i++){
    const ch=source[i];
    if(quoted){
      if(ch==='"'&&source[i+1]==='"'){field+='"';i++;}
      else if(ch==='"'){quoted=false;closedQuote=true;}
      else field+=ch;
      continue;
    }
    if(closedQuote&&ch!==","&&ch!=="\n"&&ch!=="\r"){
      if(/\s/.test(ch))continue;
      throw new Error("The CSV contains unexpected text after a quoted field.");
    }
    if(ch==='"'){
      if(field.length)throw new Error("The CSV contains a quote inside an unquoted field.");
      quoted=true;
    }else if(ch===","){row.push(field.trim());field="";closedQuote=false;}
    else if(ch==="\n"||ch==="\r"){
      if(ch==="\r"&&source[i+1]==="\n")i++;
      row.push(field.trim());if(row.some(v=>v!==""))rows.push(row);
      row=[];field="";closedQuote=false;
    }else field+=ch;
  }
  if(quoted)throw new Error("The CSV has an unclosed quotation mark.");
  row.push(field.trim());if(row.some(v=>v!==""))rows.push(row);
  return rows;
}
function prepareCatalogue(text) {
  const raw=parseCatalogueCsv(text);
  if(!raw.length) throw new Error("The catalogue is empty.");
  const header=raw[0].map(v=>v.toLowerCase().replace(/[^a-z0-9]+/g,""));
  const hasHeader=header.some(v=>["name","item","product","productname"].includes(v));
  const columns=hasHeader?header:null;
  const data=hasHeader?raw.slice(1):raw;
  const field=(row,names,index, fallback="")=>{const pos=columns?columns.findIndex(v=>names.includes(v)):index;return pos>=0?(row[pos]??fallback).trim():fallback;};
  const seen=new Set();
  catalogueImportRows=data.map((row)=>{
    const name=field(row,["name","item","product","productname"],0);
    const category=field(row,["category","group","department"],1,"Uncategorised")||"Uncategorised";
    const unit=field(row,["unit","uom","pack"],2,"each")||"each";
    const par=Number(field(row,["parlevel","par","targetstock","target"],3,"0")||0);
    const rawCost=field(row,["unitcost","cost","price","unitprice"],4,"");
    const cost=rawCost===""?null:Number(rawCost);
    if(!name||!Number.isFinite(par)||par<0||(cost!==null&&(!Number.isFinite(cost)||cost<0))) throw new Error("Check product names, par levels and costs. Par must be zero or greater; leave cost blank if unknown.");
    const key=normaliseStockName(name);
    const duplicate=seen.has(key); seen.add(key);
    const exists=stockItemsForOrders.some(item=>normaliseStockName(item.name)===key);
    return {name,category,unit,par_level:par,unit_cost:cost,exists,duplicate};
  });
  if(!catalogueImportRows.length) throw new Error("No product rows found below the header.");
}
function renderCatalogueReview() {
  byId("catalogueRows").innerHTML=catalogueImportRows.map((row,index)=>'<tr><td class="fw-semibold">'+escapeHtml(row.name)+'</td><td>'+escapeHtml(row.category)+'</td><td>'+escapeHtml(row.unit)+'</td><td class="text-end">'+row.par_level+'</td><td class="text-end">'+(row.unit_cost===null?'Not set':'£'+Number(row.unit_cost).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2}))+'</td><td>'+(row.duplicate?'<span class="status">Duplicate line</span>':row.exists?'<span class="status">Already in stock</span>':'<span class="status">New item</span>')+'</td></tr>').join("");
  const addable=catalogueImportRows.filter(row=>!row.exists&&!row.duplicate).length;
  byId("catalogueCount").textContent=addable+" new · "+(catalogueImportRows.length-addable)+" skipped";
  byId("catalogueReview").classList.toggle("hidden",!catalogueImportRows.length);
  byId("saveCatalogue").disabled=addable===0;
}
byId("catalogueFile").addEventListener("change",async event=>{
  const file=event.target.files?.[0]; if(!file)return;
  if(file.size>2*1024*1024){byId("catalogueStatus").textContent="CSV must be 2 MB or smaller.";event.target.value="";return;}
  try{byId("catalogueInput").value=await file.text();byId("catalogueStatus").textContent=file.name+" loaded. Preview before importing.";}
  catch(error){byId("catalogueStatus").textContent="Could not read this file.";}
});
byId("processCatalogue").addEventListener("click",()=>{
  if(!activeWorkspace||!["owner","admin","manager"].includes(activeWorkspace.role))return;
  try{prepareCatalogue(byId("catalogueInput").value);renderCatalogueReview();byId("catalogueStatus").textContent="Review the new products before saving.";}
  catch(error){catalogueImportRows=[];renderCatalogueReview();byId("catalogueStatus").textContent=error.message;}
});
byId("saveCatalogue").addEventListener("click",async()=>{
  if(!activeWorkspace||!["owner","admin","manager"].includes(activeWorkspace.role))return;
  const rows=catalogueImportRows.filter(row=>!row.exists&&!row.duplicate);
  if(!rows.length)return;
  const invalidRow=rows.find(row=>!row.name||!Number.isFinite(row.par_level)||row.par_level<0||(row.unit_cost!==null&&(!Number.isFinite(row.unit_cost)||row.unit_cost<0)));
  if(invalidRow){showAppMessage("Catalogue import failed. No products were saved. Check the product details and try again.",true);return;}
  if(!window.confirm("Add "+rows.length+" new product(s) to this venue's inventory? Opening stock will remain zero."))return;
  const button=byId("saveCatalogue");button.disabled=true;
  try{
    const products=rows.map(row=>({
      name:row.name,category:row.category,unit:row.unit,
      par_level:row.par_level,unit_cost:row.unit_cost
    }));
    const {data,error}=await supa.rpc("import_stock_catalogue",{
      p_workspace_id:activeWorkspace.workspace_id,
      p_products:products
    });
    if(error)throw error;
    const saved=Number(data)||0;
    catalogueImportRows=[];byId("catalogueInput").value="";byId("catalogueFile").value="";renderCatalogueReview();
    byId("catalogueStatus").textContent=saved+" new product(s) added. Opening stock is zero.";
    showAppMessage(saved+" catalogue item(s) added to inventory.");await loadDashboard();
  }catch(error){
    showAppMessage("Catalogue import failed. No products were saved. Check the product details and try again.",true);
  }
  finally{button.disabled=false;}
});
byId("suggestRestockButton").addEventListener("click", () => {
  if (!activeWorkspace || !["owner","admin","manager"].includes(activeWorkspace.role)) return;
  const suggestions = stockItemsForOrders.filter(item => Number(item.par_level || 0) > Number(item.current_quantity || 0))
    .map(item => ({ item, quantity: Number(item.par_level) - Number(item.current_quantity || 0) }))
    .filter(row => row.quantity > 0)
    .sort((a,b) => a.item.category.localeCompare(b.item.category) || a.item.name.localeCompare(b.item.name));
  if (!suggestions.length) {
    showAppMessage("Nothing needs replenishing against the par levels. Update par levels in inventory to enable restock suggestions.");
    return;
  }
  byId("orderLineRows").innerHTML = "";
  suggestions.forEach(({item,quantity}) => {
    addOrderLineRow();
    const row = byId("orderLineRows").lastElementChild;
    row.querySelector('[name="stock_item_id"]').value = item.id;
    row.querySelector('[name="item_name"]').value = item.name;
    row.querySelector('[name="quantity"]').value = quantity;
    row.querySelector('[name="unit"]').value = item.unit || "each";
    row.querySelector('[name="unit_cost"]').value = item.unit_cost === null || item.unit_cost === undefined || item.unit_cost === "" ? "" : Number(item.unit_cost).toFixed(2);
  });
  byId("orderForm").elements.supplier_name.value = "";
  byId("orderForm").elements.notes.value = "Suggested quantities based on current stock versus par levels. Review before sending.";
  bootstrap.Modal.getOrCreateInstance(byId("orderModal")).show();
  showAppMessage(suggestions.length + " restock suggestion(s) prepared. Check quantities, prices and supplier before saving.");
});
byId("addOrderLineButton").addEventListener("click", addOrderLineRow);
byId("orderLineRows").addEventListener("click", (event) => {
  const remove = event.target.closest(".remove-order-line");
  if (!remove) return;
  if (byId("orderLineRows").querySelectorAll(".order-line-row").length > 1) remove.closest(".order-line-row").remove();
});
byId("orderModal").addEventListener("show.bs.modal", () => { if (!byId("orderLineRows").children.length) addOrderLineRow(); });
byId("orderForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!activeWorkspace || !["owner","admin","manager"].includes(activeWorkspace.role)) return;
  const form = event.currentTarget;
  const button = byId("saveOrderButton");
  const lines = [...byId("orderLineRows").querySelectorAll(".order-line-row")].map((row) => ({
    stock_item_id: row.querySelector('[name="stock_item_id"]').value || null,
    item_name: row.querySelector('[name="item_name"]').value.trim(),
    quantity: Number(row.querySelector('[name="quantity"]').value),
    unit: row.querySelector('[name="unit"]').value.trim() || "each",
    unit_cost: row.querySelector('[name="unit_cost"]').value.trim() === "" ? null : Number(row.querySelector('[name="unit_cost"]').value)
  }));
  if (!lines.length || lines.some((line) => !line.item_name || !(line.quantity > 0) || line.unit_cost === null || !Number.isFinite(line.unit_cost) || line.unit_cost < 0)) {
    showAppMessage("Enter a unit cost for every order line. Use 0.00 only when the item is genuinely free.", true); return;
  }
  button.disabled = true;
  try {
    const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.unit_cost, 0);
    const orderNumber = "PO-" + Date.now().toString(36).toUpperCase();
    const { data: orderId, error } = await supa.rpc("create_purchase_order", {
      p_workspace_id: activeWorkspace.workspace_id,
      p_order_number: orderNumber,
      p_supplier_name: form.elements.supplier_name.value.trim(),
      p_notes: form.elements.notes.value.trim() || null,
      p_lines: lines
    });
    if (error) throw error;
    if (!orderId) throw new Error("The purchase order was not created.");
    bootstrap.Modal.getOrCreateInstance(byId("orderModal")).hide();
    form.reset(); byId("orderLineRows").innerHTML = "";
    showAppMessage("Purchase order " + orderNumber + " saved as a draft.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not create the purchase order.", true);
  } finally { button.disabled = false; }
});
byId("orderRows").addEventListener("change", async (event) => {
  const select = event.target.closest(".order-status");
  if (!select || !["owner","admin","manager"].includes(activeWorkspace.role)) return;
  select.disabled = true;
  try {
    const status = select.value;
    const updates = { status };
    if (status === "submitted") updates.submitted_at = new Date().toISOString();
    const { error } = await supa.from("purchase_orders").update(updates).eq("id", select.dataset.orderId).eq("workspace_id", activeWorkspace.workspace_id);
    if (error) throw error;
    showAppMessage("Purchase order status updated.");
  } catch (error) {
    showAppMessage(error.message || "Could not update the order status.", true);
  } finally { await loadDashboard(); }
});
let receivingOrderId = null;
byId("orderRows").addEventListener("click", async (event) => {
  const button = event.target.closest(".receive-order");
  if (!button || !activeWorkspace || !["owner","admin","manager"].includes(activeWorkspace.role)) return;
  button.disabled = true;
  try {
    const { data: lines, error } = await supa.from("purchase_order_lines")
      .select("id,item_name,quantity,received_quantity,unit,stock_item_id")
      .eq("purchase_order_id", button.dataset.orderId);
    if (error) throw error;
    if (!lines.length || lines.some((line) => !line.stock_item_id)) {
      throw new Error("Link every order line to an inventory item before receiving this order.");
    }
    receivingOrderId = button.dataset.orderId;
    byId("receiveOrderTitle").textContent = "Receive delivery";
    byId("receiveOrderLines").innerHTML = lines.map((line) => {
      const ordered = Number(line.quantity);
      const received = Number(line.received_quantity || 0);
      const remaining = Math.max(0, ordered - received);
      const complete = remaining <= 0;
      return '<div class="row align-items-center g-2 border-bottom py-2"><div class="col"><div class="fw-semibold small">' + escapeHtml(line.item_name) + (complete ? ' <span class="badge text-bg-success ms-1">Complete</span>' : '') + '</div><div class="small text-secondary">' + received.toLocaleString() + ' of ' + ordered.toLocaleString() + ' ' + escapeHtml(line.unit) + ' received · ' + remaining.toLocaleString() + ' outstanding</div></div><div class="col-4 col-md-3"><label class="form-label small mb-1">Received now</label><input class="form-control form-control-sm receive-quantity" type="number" min="0" max="' + remaining + '" step="0.001" value="' + remaining + '" data-line-id="' + escapeHtml(line.id) + '" aria-label="Quantity received for ' + escapeHtml(line.item_name) + '"' + (complete ? ' disabled' : '') + '></div></div>';
    }).join("");
    bootstrap.Modal.getOrCreateInstance(byId("receiveOrderModal")).show();
  } catch (error) {
    showAppMessage(error.message || "Could not load delivery lines.", true);
  } finally { button.disabled = false; }
});
byId("receiveOrderForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!receivingOrderId || !activeWorkspace) return;
  const button = byId("confirmReceiveOrder");
  button.disabled = true;
  try {
    const inputs = [...byId("receiveOrderLines").querySelectorAll(".receive-quantity:not(:disabled)")];
    const receipts = inputs.map((input) => {
      const quantity = input.value.trim() === "" ? NaN : Number(input.value);
      const maximum = Number(input.max);
      if (!Number.isFinite(quantity) || quantity < 0 || quantity > maximum) {
        throw new Error("Check each received quantity. Values must be between zero and the outstanding amount.");
      }
      return {line_id:input.dataset.lineId,quantity};
    }).filter((entry) => entry.quantity > 0);
    if (!receipts.length) throw new Error("Enter at least one quantity received.");
    const { data, error } = await supa.rpc("receive_purchase_order", {
      p_order_id: receivingOrderId,
      p_receipts: receipts
    });
    if (error) throw error;
    bootstrap.Modal.getOrCreateInstance(byId("receiveOrderModal")).hide();
    receivingOrderId = null;
    showAppMessage(data.status === "received" ? "Delivery completed. Stock levels and receipt history updated." : "Part delivery recorded. Outstanding quantities remain on the order.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not record this delivery.", true);
  } finally { button.disabled = false; }
});



byId("clockInButton").addEventListener("click",async()=>{
 const button=byId("clockInButton");if(!activeWorkspace)return;button.disabled=true;
 try{
  const {data:nextShift,error:shiftError}=await supa.from("staff_shifts").select("id,starts_at")
   .eq("workspace_id",activeWorkspace.workspace_id).eq("staff_user_id",currentUser.id)
   .eq("status","scheduled").gte("ends_at",new Date().toISOString()).order("starts_at").limit(1).maybeSingle();
  if(shiftError)throw shiftError;
  const {error}=await supa.rpc("staff_clock_in",{p_workspace_id:activeWorkspace.workspace_id,p_shift_id:nextShift?.id||null});
  if(error)throw error;showAppMessage("Clocked in. Have a good shift.");await loadDashboard();
 }catch(error){showAppMessage(error.message||"Could not clock in.",true);}
 finally{button.disabled=false;}
});
byId("breakButton").addEventListener("click",async()=>{
 if(!activeWorkspace)return;const button=byId("breakButton");button.disabled=true;
 try{
  const {data:entry,error:findError}=await supa.from("staff_time_entries").select("id,status")
   .eq("workspace_id",activeWorkspace.workspace_id).eq("user_id",currentUser.id)
   .is("clocked_out_at",null).maybeSingle();
  if(findError)throw findError;if(!entry)throw new Error("No active time entry was found.");
  const action=entry.status==="on_break"?"end":"start";
  const {error}=await supa.rpc("staff_set_break",{p_time_entry_id:entry.id,p_action:action});
  if(error)throw error;
  showAppMessage(action==="start"?"Break started.":"Break ended. Welcome back.");await loadDashboard();
 }catch(error){showAppMessage(error.message||"Could not update break.",true);}
 finally{button.disabled=false;}
});
byId("clockOutButton").addEventListener("click",async()=>{
 if(!activeWorkspace)return;const button=byId("clockOutButton");button.disabled=true;
 try{
  const {data:entry,error:findError}=await supa.from("staff_time_entries").select("id")
   .eq("workspace_id",activeWorkspace.workspace_id).eq("user_id",currentUser.id)
   .is("clocked_out_at",null).maybeSingle();
  if(findError)throw findError;if(!entry)throw new Error("No active time entry was found.");
  const {error}=await supa.rpc("staff_clock_out",{p_time_entry_id:entry.id});
  if(error)throw error;
  showAppMessage("Clocked out. Your hours have been recorded.");await loadDashboard();
 }catch(error){showAppMessage(error.message||"Could not clock out.",true);}
 finally{button.disabled=false;}
});
const toLocalDateTime=value=>{const d=new Date(value);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
byId("timeEntryRows").addEventListener("click",event=>{
 const button=event.target.closest(".edit-time-entry");if(!button||!["owner","admin","manager"].includes(activeWorkspace?.role))return;
 const entry=timeEntriesForUI.find(item=>item.id===button.dataset.id);if(!entry)return;
 editingTimeEntryId=entry.id;
 const breakMinutes=entry.status==="corrected"?Number(entry.break_minutes||0):(entry.staff_time_entry_breaks||[]).reduce((sum,br)=>{
  const stop=br.ended_at?new Date(br.ended_at).getTime():(entry.status==="on_break"?Date.now():0);
  return sum+(stop>new Date(br.started_at).getTime()?Math.floor((stop-new Date(br.started_at).getTime())/60000):0);
 },Number(entry.break_minutes||0));
 const form=byId("timeEntryCorrectionForm");
 form.elements.clocked_in_at.value=toLocalDateTime(entry.clocked_in_at);
 form.elements.clocked_out_at.value=entry.clocked_out_at?toLocalDateTime(entry.clocked_out_at):"";
 form.elements.break_minutes.value=String(breakMinutes);
 form.elements.manager_note.value=entry.manager_note||"";
 bootstrap.Modal.getOrCreateInstance(byId("timeEntryCorrectionModal")).show();
});
byId("timeEntryCorrectionForm").addEventListener("submit",async event=>{
 event.preventDefault();
 if(!editingTimeEntryId||!["owner","admin","manager"].includes(activeWorkspace?.role))return;
 const form=event.currentTarget,button=byId("saveTimeCorrectionButton");button.disabled=true;
 try{
  const startsAt=new Date(form.elements.clocked_in_at.value);
  const endsValue=form.elements.clocked_out_at.value;
  const endsAt=endsValue?new Date(endsValue):null;
  const breakMinutes=Number(form.elements.break_minutes.value);
  const reason=form.elements.manager_note.value.trim();
  if(!Number.isFinite(startsAt.getTime())||!endsAt||!Number.isFinite(endsAt.getTime())||endsAt<=startsAt)throw new Error("Enter a valid clock-out time after clock-in. Corrected entries must be closed.");
  if(!Number.isInteger(breakMinutes)||breakMinutes<0)throw new Error("Break minutes must be a whole number of zero or more.");
  if(endsAt&&breakMinutes>(endsAt-startsAt)/60000)throw new Error("Break time cannot exceed the total shift length.");
  if(!reason)throw new Error("Please provide a reason for this correction.");
  const {error}=await supa.from("staff_time_entries").update({
   clocked_in_at:startsAt.toISOString(),clocked_out_at:endsAt?.toISOString()||null,
   break_minutes:breakMinutes,status:"corrected",
   manager_note:reason,corrected_by:currentUser.id,corrected_at:new Date().toISOString()
  }).eq("id",editingTimeEntryId).eq("workspace_id",activeWorkspace.workspace_id);
  if(error)throw error;
  bootstrap.Modal.getOrCreateInstance(byId("timeEntryCorrectionModal")).hide();
  editingTimeEntryId=null;form.reset();
  showAppMessage("Timesheet correction saved with its audit reason.");await loadDashboard();
 }catch(error){showAppMessage(error.message||"Could not correct this entry.",true);}
 finally{button.disabled=false;}
});
byId("timeEntryCorrectionModal").addEventListener("hidden.bs.modal",()=>{
 editingTimeEntryId=null;byId("timeEntryCorrectionForm").reset();
});
byId("availabilityForm").addEventListener("submit", async (event) => {
 event.preventDefault(); const form=event.currentTarget, button=byId("saveAvailabilityButton"); button.disabled=true;
 try {
  if(form.elements.ends_at.value<=form.elements.starts_at.value) throw new Error("Finish time must be after start time.");
  const {error}=await supa.from("staff_availability").insert({workspace_id:activeWorkspace.workspace_id,user_id:currentUser.id,day_of_week:Number(form.elements.day_of_week.value),starts_at:form.elements.starts_at.value,ends_at:form.elements.ends_at.value});
  if(error) throw error; form.reset(); showAppMessage("Availability added."); await loadDashboard();
 } catch(error){showAppMessage(error.message||"Could not save availability.",true);} finally{button.disabled=false;}
});
byId("availabilityRows").addEventListener("click",async(event)=>{
 const button=event.target.closest(".delete-availability"); if(!button)return; button.disabled=true;
 try{const {error}=await supa.from("staff_availability").delete().eq("id",button.dataset.id).eq("workspace_id",activeWorkspace.workspace_id);if(error)throw error;showAppMessage("Availability removed.");await loadDashboard();}
 catch(error){showAppMessage(error.message||"Could not remove availability.",true);button.disabled=false;}
});
byId("shiftSwapForm").addEventListener("submit",async(event)=>{
 event.preventDefault();const form=event.currentTarget,button=byId("submitSwapButton");button.disabled=true;
 try{const {error}=await supa.from("staff_shift_swap_requests").insert({workspace_id:activeWorkspace.workspace_id,shift_id:form.elements.shift_id.value,requester_user_id:currentUser.id,target_user_id:form.elements.target_user_id.value||null,message:form.elements.message.value.trim()||null});if(error)throw error;form.reset();showAppMessage("Shift cover request sent. A manager must approve any change to the rota.");await loadDashboard();}
 catch(error){showAppMessage(error.message||"Could not submit shift cover request.",true);}finally{button.disabled=false;}
});
byId("shiftSwapRows").addEventListener("click",async(event)=>{
 const button=event.target.closest(".accept-swap,.approve-swap,.reject-swap,.cancel-swap");if(!button)return;button.disabled=true;
 try{
  const decision=button.classList.contains("accept-swap")?"accepted":button.classList.contains("approve-swap")?"approved":button.classList.contains("reject-swap")?"rejected":"cancelled";
  const request=(swapRequests.data||[]).find((item)=>item.id===button.dataset.id);
  if(!request)throw new Error("This shift cover request is no longer available.");
  if(decision==="approved"){
   const {error}=await supa.rpc("approve_staff_shift_swap",{p_request_id:request.id});
   if(error)throw error;
  }else{
   const updates={status:decision};
   if(decision==="accepted"&&!request.target_user_id)updates.target_user_id=currentUser.id;
   let query=supa.from("staff_shift_swap_requests").update(updates).eq("id",button.dataset.id).eq("workspace_id",activeWorkspace.workspace_id);
   if(["accepted","cancelled","rejected"].includes(decision))query=query.eq("status","pending");
   const {error}=await query;if(error)throw error;
  }
  showAppMessage(decision==="approved"?"Shift swap approved and rota assignment updated.":"Shift cover request "+decision+".");await loadDashboard();
 }catch(error){showAppMessage(error.message||"Could not update shift cover request.",true);button.disabled=false;}
});

const applyTimesheetDates=()=>{if(byId("timesheetTo").value<byId("timesheetFrom").value){showAppMessage("The end date must be on or after the start date.",true);return;}loadDashboard();};
byId("timesheetApplyFilter").addEventListener("click",applyTimesheetDates);
byId("timesheetFrom").addEventListener("change",()=>{if(byId("timesheetTo").value<byId("timesheetFrom").value)byId("timesheetTo").value=byId("timesheetFrom").value;});
byId("timesheetThisWeek").addEventListener("click",()=>{
 const now=new Date(),monday=new Date(now);monday.setHours(0,0,0,0);monday.setDate(now.getDate()-((now.getDay()+6)%7));
 const sunday=new Date(monday);sunday.setDate(monday.getDate()+6);
 const key=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
 byId("timesheetFrom").value=key(monday);byId("timesheetTo").value=key(sunday);loadDashboard();
});
byId("refreshPayrollButton").addEventListener("click",()=>loadDashboard());
byId("payrollStart").addEventListener("change",()=>{if(byId("payrollEnd").value<byId("payrollStart").value)byId("payrollEnd").value=byId("payrollStart").value;});
byId("payRateForm").addEventListener("submit",async event=>{
 event.preventDefault(); if(!["owner","admin","manager"].includes(activeWorkspace?.role))return;
 const form=event.currentTarget,button=byId("savePayRateButton");button.disabled=true;
 try{
  const values={workspace_id:activeWorkspace.workspace_id,user_id:form.elements.user_id.value,hourly_rate:Number(form.elements.hourly_rate.value),effective_from:form.elements.effective_from.value,created_by:currentUser.id};
  const {error}=await supa.from("staff_pay_rates").upsert(values,{onConflict:"workspace_id,user_id,effective_from"});if(error)throw error;
  form.reset();showAppMessage("Pay rate saved. Previous effective rates remain available for history.");await loadDashboard();
 }catch(error){showAppMessage(error.message||"Could not save pay rate.",true);}finally{button.disabled=false;}
});
byId("saveLabourSettingsButton").addEventListener("click",async()=>{
 if(!["owner","admin","manager"].includes(activeWorkspace?.role))return;
 const threshold=Number(byId("overtimeThreshold").value),multiplier=Number(byId("overtimeMultiplier").value);
 if(!(threshold>=1&&threshold<=168&&multiplier>=1&&multiplier<=5)){showAppMessage("Enter an overtime threshold from 1–168 hours and a multiplier from 1–5.",true);return;}
 const button=byId("saveLabourSettingsButton");button.disabled=true;
 try{const {error}=await supa.from("workspace_labour_settings").upsert({workspace_id:activeWorkspace.workspace_id,weekly_overtime_after_hours:threshold,overtime_multiplier:multiplier,updated_by:currentUser.id,updated_at:new Date().toISOString()},{onConflict:"workspace_id"});if(error)throw error;showAppMessage("Overtime rules saved.");await loadDashboard();}
 catch(error){showAppMessage(error.message||"Could not save overtime rules.",true);}finally{button.disabled=false;}
});
byId("exportPayrollButton").addEventListener("click",()=>{
 if(!["owner","admin","manager"].includes(activeWorkspace?.role))return;
 const openEntries=payrollExportRows.reduce((sum,row)=>sum+Number(row.open||0),0);
 const missingRates=payrollExportRows.filter(row=>row.rate===null).length;
 if(openEntries&&!confirm(openEntries+" shift(s) are still clocked in. Their hours are estimated up to now. Export anyway?"))return;
 if(missingRates&&!confirm(missingRates+" team member(s) have no pay rate configured. Their estimated costs will be blank. Export anyway?"))return;
 const rows=[["Team member","Hours","Overtime hours","Hourly rate GBP","Estimated cost GBP"],...payrollExportRows.map(r=>[r.name,r.hours.toFixed(2),r.overtime.toFixed(2),r.rate===null?"":r.rate.toFixed(2),r.cost===null?"":r.cost.toFixed(2)])];
 const csv=rows.map(row=>row.map(value=>'"'+String(value??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");
 const blob=new Blob([csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="tavernstack-labour-"+byId("payrollStart").value+"-to-"+byId("payrollEnd").value+".csv";a.click();URL.revokeObjectURL(url);
});
["rotaPrevWeek","rotaNextWeek","rotaThisWeek"].forEach(id=>byId(id).addEventListener("click",()=>{
 if(id==="rotaPrevWeek")rotaWeekOffset--;else if(id==="rotaNextWeek")rotaWeekOffset++;else rotaWeekOffset=0;
 loadDashboard();
}));
byId("shiftForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!activeWorkspace || !["owner","admin","manager"].includes(activeWorkspace.role)) return;
  const form = event.currentTarget, button = byId("saveShiftButton");
  button.disabled = true;
  try {
    const startsAt = new Date(form.elements.starts_at.value), endsAt = new Date(form.elements.ends_at.value);
    if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || endsAt <= startsAt) throw new Error("The finish time must be after the start time.");
    const staffId=form.elements.staff_user_id.value;
    const {data:overlaps,error:overlapError}=await supa.from("staff_shifts").select("id,starts_at,ends_at").eq("workspace_id",activeWorkspace.workspace_id).eq("staff_user_id",staffId).neq("status","cancelled").lt("starts_at",endsAt.toISOString()).gt("ends_at",startsAt.toISOString()).limit(1);
    if(overlapError)throw overlapError;
    if(overlaps?.length)throw new Error("This team member already has a shift overlapping that time. Check the rota before saving.");
    const { error } = await supa.from("staff_shifts").insert({
      workspace_id: activeWorkspace.workspace_id, staff_user_id: form.elements.staff_user_id.value,
      starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString(),
      role_label: form.elements.role_label.value.trim() || null, notes: form.elements.notes.value.trim() || null,
      created_by: currentUser.id
    });
    if (error) throw error;
    form.reset(); showAppMessage("Shift added to the rota."); await loadDashboard();
  } catch (error) { showAppMessage(error.message || "Could not add the shift.", true); }
  finally { button.disabled = false; }
});
byId("shiftRows").addEventListener("click", async (event) => {
  const button = event.target.closest(".cancel-shift");
  if (!button || !activeWorkspace || !["owner","admin","manager"].includes(activeWorkspace.role)) return;
  if (!confirm("Cancel this shift?")) return;
  button.disabled = true;
  const { error } = await supa.from("staff_shifts").update({status:"cancelled"}).eq("id",button.dataset.shiftId).eq("workspace_id",activeWorkspace.workspace_id);
  if (error) { showAppMessage(error.message || "Could not cancel the shift.",true); button.disabled = false; return; }
  showAppMessage("Shift cancelled."); await loadDashboard();
});

byId("leaveRequestForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!activeWorkspace || !currentUser) return;
  const form = event.currentTarget;
  const button = byId("saveLeaveRequestButton");
  const startsOn = form.elements.starts_on.value;
  const endsOn = form.elements.ends_on.value;
  if (endsOn < startsOn) {
    showAppMessage("The end date must be on or after the start date.", true);
    return;
  }
  button.disabled = true;
  try {
    const { error } = await supa.rpc("submit_staff_leave_request", {
      p_workspace_id: activeWorkspace.workspace_id,
      p_starts_on: startsOn,
      p_ends_on: endsOn,
      p_reason: form.elements.reason.value.trim() || null
    });
    if (error) throw error;
    form.reset();
    showAppMessage("Leave request sent to your venue management team.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not submit the leave request.", true);
  } finally { button.disabled = false; }
});

byId("leaveRequestRows").addEventListener("click", async (event) => {
  const button = event.target.closest(".review-leave");
  if (!button || !["owner","admin","manager"].includes(activeWorkspace?.role)) return;
  button.disabled = true;
  try {
    let allowShiftConflicts = false;
    if (button.dataset.decision === "approved") {
      const { data: request, error: requestError } = await supa.from("staff_leave_requests")
        .select("user_id,starts_on,ends_on").eq("id", button.dataset.requestId)
        .eq("workspace_id", activeWorkspace.workspace_id).eq("status", "pending").single();
      if (requestError) throw requestError;
      const leaveStart = new Date(request.starts_on + "T00:00:00");
      const leaveEnd = new Date(request.ends_on + "T00:00:00");
      leaveEnd.setDate(leaveEnd.getDate() + 1);
      const { data: conflicts, error: conflictError } = await supa.from("staff_shifts")
        .select("id,starts_at,ends_at,role_label").eq("workspace_id", activeWorkspace.workspace_id)
        .eq("staff_user_id", request.user_id).not("status", "in", '("cancelled","completed")')
        .lt("starts_at", leaveEnd.toISOString()).gt("ends_at", leaveStart.toISOString());
      if (conflictError) throw conflictError;
      if (conflicts?.length) {
        const detail = conflicts.slice(0, 3).map(shift => new Date(shift.starts_at).toLocaleString("en-GB")).join("\n");
        const more = conflicts.length > 3 ? "\n…and " + (conflicts.length - 3) + " more." : "";
        if (!window.confirm("This leave overlaps "+conflicts.length+" scheduled shift(s):\n"+detail+more+"\n\nApprove leave anyway? The rota will not be changed automatically.")) return;
        allowShiftConflicts = true;
      }
    }
    const { error } = await supa.rpc("review_staff_leave_request", {
      p_request_id: button.dataset.requestId,
      p_decision: button.dataset.decision,
      p_allow_shift_conflicts: allowShiftConflicts
    });
    if (error) throw error;
    showAppMessage(button.dataset.decision === "approved" ? "Leave request approved." : "Leave request declined.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not review this leave request.", true);
  } finally { button.disabled = false; }
});

byId("incidentForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!activeWorkspace || !currentUser) return;
  const form=event.currentTarget,button=byId("saveIncidentButton");
  button.disabled=true;
  try {
    const occurredValue=form.elements.occurred_at.value;
    const occurredAt=occurredValue?new Date(occurredValue).toISOString():new Date().toISOString();
    const {error}=await supa.from("venue_incidents").insert({
      workspace_id:activeWorkspace.workspace_id,
      category:form.elements.category.value,
      severity:form.elements.severity.value,
      title:form.elements.title.value.trim(),
      occurred_at:occurredAt,
      location:form.elements.location.value.trim()||null,
      details:form.elements.details.value.trim(),
      immediate_action:form.elements.immediate_action.value.trim()||null,
      reported_by:currentUser.id
    });
    if(error)throw error;
    form.reset();
    showAppMessage("Incident report saved. Access is limited to you and venue management.");
    await loadDashboard();
  } catch(error) {
    showAppMessage(error.message||"Could not save the incident report.",true);
  } finally {button.disabled=false;}
});

byId("incidentRows").addEventListener("change", async (event) => {
  const select=event.target.closest(".incident-status");
  if(!select||!["owner","admin","manager"].includes(activeWorkspace?.role))return;
  const previous=select.dataset.previousStatus||"open";
  select.disabled=true;
  try {
    const {error}=await supa.from("venue_incidents").update({status:select.value}).eq("id",select.dataset.incidentId).eq("workspace_id",activeWorkspace.workspace_id);
    if(error)throw error;
    showAppMessage("Incident status updated.");
    await loadDashboard();
  } catch(error) {
    showAppMessage(error.message||"Could not update incident status.",true);
    select.value=previous;
  } finally {select.disabled=false;}
});

byId("complianceForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!activeWorkspace) return;
  const form = event.currentTarget;
  const button = byId("saveComplianceButton");
  button.disabled = true;
  try {
    const due = form.elements.due_at.value;
    const { error } = await supa.from("compliance_checks").insert({
      workspace_id: activeWorkspace.workspace_id, category: form.elements.category.value,
      check_name: form.elements.check_name.value.trim(), result: form.elements.result.value,
      measured_value: form.elements.measured_value.value.trim() || null,
      notes: form.elements.notes.value.trim() || null,
      due_at: due ? new Date(due + "T12:00:00").toISOString() : null, checked_by: currentUser.id
    });
    if (error) throw error;
    form.reset(); showAppMessage("Compliance record saved to the venue audit log."); await loadDashboard();
  } catch (error) { showAppMessage(error.message || "Could not save the compliance record.", true); }
  finally { button.disabled = false; }
});

byId("maintenanceForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!activeWorkspace) return;
  const form = event.currentTarget;
  const button = byId("saveMaintenanceButton");
  button.disabled = true;
  const isEditing = Boolean(editingMaintenanceTaskId);
  try {
    const dueAt = form.elements.due_date.value ? new Date(form.elements.due_date.value + "T12:00:00").toISOString() : null;
    const values = {title:form.elements.title.value.trim(),description:form.elements.description.value.trim() || null,location:form.elements.location.value.trim() || null,priority:form.elements.priority.value,due_at:dueAt,assigned_to:form.elements.assigned_to.value || null};
    const result = isEditing
      ? await supa.from("maintenance_tasks").update(values).eq("id",editingMaintenanceTaskId).eq("workspace_id",activeWorkspace.workspace_id)
      : await supa.from("maintenance_tasks").insert({...values,workspace_id:activeWorkspace.workspace_id,reported_by:currentUser.id});
    if (result.error) throw result.error;
    bootstrap.Modal.getOrCreateInstance(byId("maintenanceModal")).hide();
    form.reset();
    editingMaintenanceTaskId = null;
    byId("saveMaintenanceButton").textContent = "Save task";
    byId("maintenanceModal").querySelector(".modal-title").textContent = "Log maintenance task";
    showAppMessage(isEditing ? "Maintenance task updated." : "Maintenance task logged.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not save the maintenance task.", true);
  } finally { button.disabled = false; }
});

byId("maintenanceRows").addEventListener("click", (event) => {
  const button = event.target.closest(".edit-maintenance");
  if (!button) return;
  const task = maintenanceTasksForUI.find((item) => item.id === button.dataset.taskId);
  if (!task) return;
  editingMaintenanceTaskId = task.id;
  const form = byId("maintenanceForm");
  form.elements.title.value = task.title || "";
  form.elements.description.value = task.description || "";
  form.elements.location.value = task.location || "";
  form.elements.priority.value = task.priority || "normal";
  form.elements.due_date.value = task.due_at ? new Date(task.due_at).toISOString().slice(0,10) : "";
  form.elements.assigned_to.value = task.assigned_to || "";
  byId("saveMaintenanceButton").textContent = "Save changes";
  byId("maintenanceModal").querySelector(".modal-title").textContent = "Edit maintenance task";
  bootstrap.Modal.getOrCreateInstance(byId("maintenanceModal")).show();
});

byId("maintenanceModal").addEventListener("hidden.bs.modal", () => {
  editingMaintenanceTaskId = null;
  byId("maintenanceForm").reset();
  byId("saveMaintenanceButton").textContent = "Save task";
  byId("maintenanceModal").querySelector(".modal-title").textContent = "Log maintenance task";
});

byId("maintenanceRows").addEventListener("change", async (event) => {
  const select = event.target.closest(".maintenance-status");
  if (!select) return;
  const previous = select.dataset.previous || "";
  select.disabled = true;
  try {
    const status = select.value;
    const updates = { status, completed_at: status === "completed" ? new Date().toISOString() : null };
    const { error } = await supa.from("maintenance_tasks").update(updates).eq("id", select.dataset.taskId).eq("workspace_id", activeWorkspace.workspace_id);
    if (error) throw error;
    showAppMessage("Maintenance task status updated.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not update this task. You may not have permission.", true);
    await loadDashboard();
  } finally { select.disabled = false; }
});

byId("requestAccessForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = byId("requestAccessButton");
  button.disabled = true;
  try {
    const workspaceId = form.elements.workspace_id.value.trim();
    const { error } = await supa.from("access_requests").insert({
      workspace_id: workspaceId,
      user_id: currentUser.id,
      message: form.elements.message.value.trim() || null
    });
    if (error) throw error;
    byId("requestAccessMessage").textContent = "Request sent. The venue owner or administrator can now review it.";
    form.reset();
  } catch (error) {
    byId("requestAccessMessage").textContent = error.message || "Could not send your access request.";
  } finally { button.disabled = false; }
});

byId("copyWorkspaceCode").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(activeWorkspace.workspace_id);
    showAppMessage("Workspace code copied. Share it with your team.");
  } catch {
    showAppMessage("Workspace code: " + activeWorkspace.workspace_id);
  }
});

byId("teamRows").addEventListener("change", async (event) => {
  const select = event.target.closest(".member-role");
  if (!select || !["owner","admin"].includes(activeWorkspace.role)) return;
  select.disabled = true;
  try {
    const { error } = await supa.from("workspace_members").update({ role: select.value }).eq("id", select.dataset.memberId).eq("workspace_id", activeWorkspace.workspace_id);
    if (error) throw error;
    showAppMessage("Team member role updated.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not update this role.", true);
    await loadDashboard();
  }
});

byId("teamRows").addEventListener("click", async (event) => {
  const button = event.target.closest(".remove-member");
  if (!button || !["owner","admin"].includes(activeWorkspace.role)) return;
  if (!window.confirm("Remove this person from the venue workspace?")) return;
  button.disabled = true;
  try {
    const { error } = await supa.from("workspace_members").delete().eq("id", button.dataset.memberId).eq("workspace_id", activeWorkspace.workspace_id);
    if (error) throw error;
    showAppMessage("Team member removed.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not remove this team member.", true);
    await loadDashboard();
  }
});

byId("accessRequestRows").addEventListener("click", async (event) => {
  const approve = event.target.closest(".approve-access");
  const reject = event.target.closest(".reject-access");
  if ((!approve && !reject) || !["owner","admin"].includes(activeWorkspace.role)) return;
  const request = accessRequestsForUI.find((item) => item.id === (approve || reject).dataset.requestId);
  if (!request) return;
  const button = approve || reject;
  button.disabled = true;
  try {
    const { error } = await supa.rpc("review_access_request", {
      p_request_id: request.id,
      p_decision: approve ? "approved" : "rejected"
    });
    if (error) throw error;
    showAppMessage(approve ? "Access approved. The new member can now sign in." : "Access request declined.");
    await loadDashboard();
  } catch (error) {
    showAppMessage(error.message || "Could not process this access request.", true);
    await loadDashboard();
  }
});


// Smart Stock Import — deterministic parsing with a mandatory human review before writes.
let smartStockImportRows = [];
const normaliseStockName = (value) => String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
function parseStockImportLine(line) {
  let parts = line.includes("\t") ? line.split("\t") : (line.includes(",") ? line.split(",") : null);
  let name="", quantity="", unit="", category="";
  if (parts && parts.length >= 2) {
    name = (parts[0] || "").trim().replace(/^["']|["']$/g,"");
    quantity = (parts[1] || "").trim().replace(/,/g,"");
    unit = (parts[2] || "").trim();
    category = (parts[3] || "").trim();
  } else {
    let match = line.trim().match(/^(\d+(?:\.\d+)?)\s*[x×]?\s+(.+)$/i);
    if (match) { quantity = match[1]; name = match[2].trim(); }
    else {
      match = line.trim().match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*([a-zA-Z][a-zA-Z-]*)?$/);
      if (match) { name = match[1].trim(); quantity = match[2]; unit = match[3] || ""; }
      else throw new Error("Could not read a quantity from: " + line);
    }
  }
  const parsedQuantity = Number(quantity);
  if (!name || !Number.isFinite(parsedQuantity) || parsedQuantity <= 0) throw new Error("Check the item name and positive quantity on: " + line);
  const matchItem = stockItemsForOrders.find(item => normaliseStockName(item.name) === normaliseStockName(name));
  return { name, quantity: parsedQuantity, unit: unit || matchItem?.unit || "each", category: category || matchItem?.category || "Uncategorised" };
}
function renderStockImportReview() {
  const body = byId("stockImportRows");
  if (!body) return;
  body.innerHTML = smartStockImportRows.map((row,index) => '<tr><td><input class="form-control form-control-sm stock-import-field" data-index="'+index+'" data-field="name" value="'+escapeHtml(row.name)+'" aria-label="Item name"></td><td><input class="form-control form-control-sm stock-import-field" data-index="'+index+'" data-field="quantity" type="number" min="0.001" step="0.001" value="'+escapeHtml(row.quantity)+'" aria-label="Quantity"></td><td><input class="form-control form-control-sm stock-import-field" data-index="'+index+'" data-field="unit" value="'+escapeHtml(row.unit)+'" aria-label="Unit"></td><td><input class="form-control form-control-sm stock-import-field" data-index="'+index+'" data-field="category" value="'+escapeHtml(row.category)+'" aria-label="Category"></td><td><button type="button" class="btn btn-sm btn-light border remove-stock-import" data-index="'+index+'" aria-label="Remove line"><i class="bi bi-x-lg"></i></button></td></tr>').join("");
  byId("stockImportCount").textContent = smartStockImportRows.length + " line(s) ready for review";
  byId("stockImportReview").classList.toggle("hidden", smartStockImportRows.length === 0);
  byId("approveStockImport").disabled = smartStockImportRows.length === 0;
}
byId("processStockImport").addEventListener("click", () => {
  if (!activeWorkspace || !["owner","admin","manager"].includes(activeWorkspace.role)) return;
  const lines = byId("stockImportInput").value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  if (!lines.length) { byId("stockImportStatus").textContent = "Paste a delivery list first."; return; }
  try {
    smartStockImportRows = lines.map(parseStockImportLine);
    renderStockImportReview();
    byId("stockImportStatus").textContent = "Ready to review. No stock has changed.";
  } catch(error) {
    smartStockImportRows = [];
    renderStockImportReview();
    byId("stockImportStatus").textContent = error.message;
  }
});
byId("stockImportRows").addEventListener("input", event => {
  const field=event.target.closest(".stock-import-field"); if(!field) return;
  const row=smartStockImportRows[Number(field.dataset.index)]; if(!row) return;
  row[field.dataset.field]=field.dataset.field==="quantity"?Number(field.value):field.value;
});
byId("stockImportRows").addEventListener("click", event => {
  const button=event.target.closest(".remove-stock-import"); if(!button) return;
  smartStockImportRows.splice(Number(button.dataset.index),1); renderStockImportReview();
});
byId("clearStockImport").addEventListener("click", () => {
  smartStockImportRows=[]; byId("stockImportInput").value=""; byId("stockImportStatus").textContent="Cleared. Nothing was saved."; renderStockImportReview();
});
byId("approveStockImport").addEventListener("click", async () => {
  if(!activeWorkspace||!["owner","admin","manager"].includes(activeWorkspace.role)||!smartStockImportRows.length)return;
  const invalid=smartStockImportRows.find(row=>!row.name.trim()||!Number.isFinite(Number(row.quantity))||Number(row.quantity)<=0||!row.unit.trim());
  if(invalid){showAppMessage("Correct every item name, positive quantity and unit before saving.",true);return;}
  if(!window.confirm("Approve "+smartStockImportRows.length+" delivery line(s) and update live stock?"))return;
  const button=byId("approveStockImport");button.disabled=true;
  try{
    const {data,error}=await supa.rpc("import_stock_delivery",{
      p_workspace_id:activeWorkspace.workspace_id,
      p_lines:smartStockImportRows.map(row=>({name:row.name.trim(),quantity:Number(row.quantity),unit:row.unit.trim(),category:row.category.trim()||"Uncategorised"}))
    });
    if(error)throw error;
    const saved=Number(data||0);
    smartStockImportRows=[];byId("stockImportInput").value="";renderStockImportReview();
    byId("stockImportStatus").textContent=saved+" delivery line(s) saved atomically.";
    showAppMessage(saved+" delivery line(s) approved. Inventory has been refreshed.");
    await loadDashboard();
  }catch(error){
    showAppMessage("Nothing was imported. "+(error.message||"Check the lines and try again."),true);
  }finally{button.disabled=false;}
});

// Smart Rota Importer — preview, staff matching, conflict checks and manager approval.
let rotaImportRows=[];
function prepareRotaImport(text){
  const raw=parseCatalogueCsv(text);
  if(!raw.length)throw new Error("The rota file is empty.");
  const header=raw[0].map(v=>v.toLowerCase().replace(/[^a-z0-9]+/g,""));
  const hasHeader=header.some(v=>["staff","staffname","team member","teammember","employee","name"].includes(v));
  const cols=hasHeader?header:null, data=hasHeader?raw.slice(1):raw;
  const get=(row,names,index)=>{const pos=cols?cols.findIndex(v=>names.includes(v)):index;return pos>=0?(row[pos]||"").trim():"";};
  const options=[...byId("shiftStaff").options].filter(o=>o.value);
  rotaImportRows=data.map((row)=>{
    const staff=get(row,["staff","staffname","teammember","employee","name"],0);
    const role=get(row,["role","position","job"],1);
    const starts=get(row,["starts","start","startsat","starttime","from"],2);
    const ends=get(row,["ends","end","endsat","endtime","to"],3);
    const notes=get(row,["notes","note","details"],4);
    const member=options.find(o=>o.textContent.trim().toLowerCase()===staff.toLowerCase());
    const start=new Date(starts),finish=new Date(ends);
    if(!staff||!member)throw new Error('Team member "'+staff+'" does not match an active member in this venue.');
    if(!Number.isFinite(start.getTime())||!Number.isFinite(finish.getTime())||finish<=start)throw new Error("Enter valid start and finish dates for "+staff+". Use ISO dates such as 2026-12-19T17:00.");
    return {staff_user_id:member.value,staff_name:member.textContent.trim(),role_label:role,starts_at:start.toISOString(),ends_at:finish.toISOString(),notes};
  });
  if(!rotaImportRows.length)throw new Error("No shift rows found.");
  const seen=new Set();
  for(const row of rotaImportRows){const key=row.staff_user_id+"|"+row.starts_at+"|"+row.ends_at;if(seen.has(key))throw new Error("The CSV contains a duplicate shift for "+row.staff_name+".");seen.add(key);}
}
function renderRotaImport(){
  byId("rotaImportRows").innerHTML=rotaImportRows.map(row=>'<tr><td class="fw-semibold">'+escapeHtml(row.staff_name)+'</td><td>'+escapeHtml(row.role_label||"—")+'</td><td>'+new Date(row.starts_at).toLocaleString("en-GB")+'</td><td>'+new Date(row.ends_at).toLocaleString("en-GB")+'</td></tr>').join("");
  byId("rotaImportCount").textContent=rotaImportRows.length+" shift(s) ready";
  byId("rotaImportReview").classList.toggle("hidden",!rotaImportRows.length);
  byId("publishRotaImport").disabled=!rotaImportRows.length;
}
byId("rotaImportFile").addEventListener("change",async event=>{
  const file=event.target.files?.[0];if(!file)return;
  if(file.size>2*1024*1024){byId("rotaImportStatus").textContent="CSV must be 2 MB or smaller.";event.target.value="";return;}
  try{byId("rotaImportInput").value=await file.text();byId("rotaImportStatus").textContent=file.name+" loaded. Preview before publishing.";}
  catch(error){byId("rotaImportStatus").textContent="Could not read this file.";}
});
byId("previewRotaImport").addEventListener("click",()=>{
  if(!activeWorkspace||!["owner","admin","manager"].includes(activeWorkspace.role))return;
  try{prepareRotaImport(byId("rotaImportInput").value);renderRotaImport();byId("rotaImportStatus").textContent="Review every shift before publishing.";}
  catch(error){rotaImportRows=[];renderRotaImport();byId("rotaImportStatus").textContent=error.message;}
});
byId("publishRotaImport").addEventListener("click",async()=>{
  if(!activeWorkspace||!["owner","admin","manager"].includes(activeWorkspace.role)||!rotaImportRows.length)return;
  if(!window.confirm("Publish "+rotaImportRows.length+" reviewed shift(s) to the venue rota? All shifts will save together, or none will."))return;
  const button=byId("publishRotaImport");button.disabled=true;
  try{
    const {data,error}=await supa.rpc("import_rota_shifts",{
      p_workspace_id:activeWorkspace.workspace_id,
      p_shifts:rotaImportRows.map(row=>({staff_user_id:row.staff_user_id,starts_at:row.starts_at,ends_at:row.ends_at,role_label:row.role_label||null,notes:row.notes||null}))
    });
    if(error)throw error;
    const saved=Number(data||0);
    rotaImportRows=[];byId("rotaImportInput").value="";byId("rotaImportFile").value="";renderRotaImport();
    byId("rotaImportStatus").textContent=saved+" shift(s) published atomically.";
    showAppMessage(saved+" rota shift(s) published.");
    await loadDashboard();
  }catch(error){
    showAppMessage("No rota shifts were published. "+(error.message||"Resolve any overlaps and try again."),true);
  }finally{button.disabled=false;}
});

// Deterministic weekly management report from saved workspace records.
byId("generateManagementReport").addEventListener("click",()=>{
  if(!managementReportData){showAppMessage("Workspace data is still loading.",true);return;}
  const data=managementReportData,now=new Date(),weekStart=new Date(now);weekStart.setHours(0,0,0,0);weekStart.setDate(now.getDate()-((now.getDay()+6)%7));
  const weekEnd=new Date(weekStart);weekEnd.setDate(weekStart.getDate()+7);
  const inWeek=value=>{const d=new Date(value);return d>=weekStart&&d<weekEnd;};
  const lowStock=data.stockItems.filter(item=>Number(item.current_quantity||0)<=Number(item.par_level||0)&&Number(item.par_level||0)>0);
  const openMaintenance=data.maintenance.filter(task=>!["completed","cancelled"].includes(task.status));
  const overdueMaintenance=openMaintenance.filter(task=>task.due_at&&new Date(task.due_at)<now);
  const failedChecks=data.compliance.filter(check=>["fail","action_required"].includes(check.result));
  const overdueChecks=data.compliance.filter(check=>check.due_at&&new Date(check.due_at)<now&&!["pass","not_applicable"].includes(check.result));
  const upcomingShifts=data.shifts.filter(shift=>shift.status!=="cancelled"&&new Date(shift.starts_at)>=now&&new Date(shift.starts_at)<new Date(now.getTime()+7*86400000));
  const pendingLeave=data.leaveRequests.filter(request=>request.status==="pending");
  const openIncidents=data.incidents.filter(incident=>incident.status!=="resolved");
  const seriousIncidents=openIncidents.filter(incident=>["high","critical"].includes(incident.severity));
  const openOrders=data.orders.filter(order=>["draft","submitted","part_received"].includes(order.status));
  const recentMovements=data.movements.filter(movement=>inWeek(movement.created_at));
  const deliveries=recentMovements.filter(m=>m.movement_type==="delivery").length;
  const waste=recentMovements.filter(m=>m.movement_type==="waste").length;
  const breakMinutes=entry=>entry.status==="corrected"?Number(entry.break_minutes||0):(entry.staff_time_entry_breaks||[]).reduce((sum,b)=>{const stop=b.ended_at?new Date(b.ended_at).getTime():(entry.status==="on_break"?Date.now():0);return sum+(stop>new Date(b.started_at).getTime()?Math.floor((stop-new Date(b.started_at).getTime())/60000):0);},Number(entry.break_minutes||0));
  const hours=data.timeEntries.filter(e=>inWeek(e.clocked_in_at)).reduce((sum,e)=>{const end=e.clocked_out_at?new Date(e.clocked_out_at).getTime():Date.now();return sum+Math.max(0,end-new Date(e.clocked_in_at).getTime()-breakMinutes(e)*60000)/3600000;},0);
  const dateLabel=d=>d.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
  const lines=[
    "TAVERNSTACK · WEEKLY MANAGER REPORT",
    data.venue+" · "+dateLabel(weekStart)+" to "+dateLabel(new Date(weekEnd.getTime()-86400000)),
    "",
    "OPERATIONAL SNAPSHOT",
    "• Stock items below par: "+lowStock.length,
    "• Deliveries recorded this week: "+deliveries,
    "• Waste movements this week: "+waste,
    "• Open purchase orders: "+openOrders.length,
    "• Open maintenance tasks: "+openMaintenance.length,
    "• Overdue maintenance tasks: "+overdueMaintenance.length,
    "• Failed / action-required compliance records: "+failedChecks.length,
    "• Overdue compliance records: "+overdueChecks.length,
    "• Upcoming shifts in next 7 days: "+upcomingShifts.length,
    "• Pending leave requests: "+pendingLeave.length,
    "• Open incident reports: "+openIncidents.length,
    "• High / critical open incidents: "+seriousIncidents.length,
    "• Recorded staff hours this week: "+hours.toFixed(2),
    "",
    "ITEMS TO REVIEW",
    ...(lowStock.length?lowStock.slice(0,10).map(item=>"• Low stock: "+item.name+" ("+item.current_quantity+" "+item.unit+" on hand; par "+item.par_level+")"):["• No below-par stock items in the loaded inventory."]),
    ...(overdueMaintenance.length?overdueMaintenance.slice(0,8).map(task=>"• Overdue maintenance: "+task.title+(task.location?" — "+task.location:"")):["• No overdue maintenance tasks recorded."]),
    ...(failedChecks.length?failedChecks.slice(0,8).map(check=>"• Compliance follow-up: "+check.check_name+" ("+check.result.replace("_"," ")+")"):["• No failed or action-required compliance checks in the loaded records."]),
    ...(seriousIncidents.length?seriousIncidents.slice(0,8).map(incident=>"• Serious incident ("+incident.severity+"): "+incident.title):["• No high or critical open incidents in the loaded records."]),
    "",
    "This report is generated from recorded workspace data. It is not a substitute for checking the underlying records."
  ];
  byId("managementReportOutput").value=lines.join("\n");
  byId("copyManagementReport").disabled=false;
});
byId("copyManagementReport").addEventListener("click",async()=>{
  const reportText=byId("managementReportOutput").value;if(!reportText)return;
  try{await navigator.clipboard.writeText(reportText);showAppMessage("Weekly manager report copied.");}
  catch(error){byId("managementReportOutput").focus();byId("managementReportOutput").select();showAppMessage("Select the report text and copy it manually.",true);}
});
byId("exportInventoryButton").addEventListener("click", () => {
  if (!activeWorkspace || !["owner","admin","manager"].includes(activeWorkspace.role)) { showAppMessage("Only venue managers can export inventory.", true); return; }
  const query=byId("stockSearch").value.trim().toLowerCase(),category=byId("stockCategoryFilter").value,level=byId("stockLevelFilter").value;
  const rows=inventoryExportRows.filter(item=>{
    const low=Number(item.par_level)>0&&Number(item.current_quantity)<=Number(item.par_level);
    return (!query||(item.name+" "+(item.barcode||"")).toLowerCase().includes(query))&&(!category||item.category===category)&&(level!=="low"||low);
  }).map(item=>({item:item.name,category:item.category,on_hand:item.current_quantity,unit:item.unit,par_level:item.par_level,unit_cost:item.unit_cost,barcode:item.barcode||"",notes:item.notes||""}));
  downloadCsv("tavernstack-inventory-"+new Date().toISOString().slice(0,10)+".csv",rows);
});
byId("exportMovementsButton").addEventListener("click", () => {
  if (!activeWorkspace || !["owner","admin","manager"].includes(activeWorkspace.role)) { showAppMessage("Only venue managers can export stock movements.", true); return; }
  const rows=movementExportRows.map(m=>({item:m.stock_items?.name||"Archived item",movement:m.movement_type,quantity:m.quantity,unit:m.stock_items?.unit||"",reason:m.reason||"",reference:m.reference||"",date:m.created_at}));
  downloadCsv("tavernstack-stock-movements-"+new Date().toISOString().slice(0,10)+".csv",rows);
});
async function loadAiTaskHistory(){
  const host=byId("aiTaskHistory");
  if(!host||!activeWorkspace)return;
  host.textContent="Loading recent tasks…";
  const {data,error}=await supa.from("workspace_ai_task_runs")
    .select("id,task_type,status,created_at,completed_at")
    .eq("workspace_id",activeWorkspace.workspace_id)
    .order("created_at",{ascending:false}).limit(8);
  if(error){host.textContent="Task history is unavailable for this account.";return;}
  if(!data?.length){host.textContent="No AI tasks have been run in this venue yet.";return;}
  host.innerHTML=data.map(row=>'<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 border-bottom py-2"><span class="fw-semibold">'+escapeHtml(row.task_type.replace(/_/g," "))+'</span><span class="text-secondary">'+escapeHtml(row.status.replace(/_/g," "))+' · '+new Date(row.created_at).toLocaleString("en-GB")+'</span></div>').join("");
}
byId("aiSourceText").addEventListener("input",()=>{byId("aiCharCount").textContent=String(byId("aiSourceText").value.length);});
byId("runAiTask").addEventListener("click",async()=>{
  if(!activeWorkspace){showAppMessage("Choose a venue before running an AI task.",true);return;}
  const input=byId("aiSourceText").value.trim(),taskType=byId("aiTaskType").value;
  if(!input){byId("aiTaskStatus").textContent="Paste the source information first.";return;}
  if(input.length>30000){byId("aiTaskStatus").textContent="The source is too long. Maximum 30,000 characters.";return;}
  const button=byId("runAiTask");button.disabled=true;button.innerHTML='<span class="spinner-border spinner-border-sm me-2"></span>Processing…';
  byId("aiTaskStatus").textContent="Sending source text to your venue's configured AI provider…";
  byId("aiResultPanel").classList.add("hidden");
  try{
    const {data,error}=await supa.functions.invoke("tavernstack-ai",{body:{
      workspace_id:activeWorkspace.workspace_id,task_type:taskType,input_text:input
    }});
    if(error||data?.error)throw new Error(data?.error||error.message||"The AI task failed.");
    if(data?.status!=="ready_for_review"||!data?.result)throw new Error("The AI provider did not return a reviewable result.");
    aiLastDraft=data.result;aiLastTaskType=taskType;
    byId("useAiDraft").disabled=!["stock_delivery","product_catalogue","rota"].includes(taskType);
    byId("aiResultOutput").textContent=JSON.stringify(data.result,null,2);
    byId("aiResultMeta").textContent=taskType.replace(/_/g," ")+" · Ready for review · No venue records changed.";
    byId("aiResultPanel").classList.remove("hidden");
    byId("aiTaskStatus").textContent="Draft prepared. Check every field before using it.";
    await loadAiTaskHistory();
  }catch(error){
    byId("aiTaskStatus").textContent=error.message||"The AI task could not be completed.";
  }finally{button.disabled=false;button.innerHTML='<i class="bi bi-stars me-1"></i> Process with AI';}
});
byId("clearAiTask").addEventListener("click",()=>{
  byId("aiSourceText").value="";byId("aiCharCount").textContent="0";
  byId("aiResultOutput").textContent="";byId("aiResultPanel").classList.add("hidden");
  byId("aiTaskStatus").textContent="Cleared. Nothing was sent or saved.";
});
function aiCsvCell(value){const text=String(value??"");return '"'+text.replace(/"/g,'""')+'"';}
byId("useAiDraft").addEventListener("click",()=>{
  if(!aiLastDraft||!aiLastTaskType)return;
  try{
    if(aiLastTaskType==="stock_delivery"){
      const items=Array.isArray(aiLastDraft.items)?aiLastDraft.items:[];
      if(!items.length)throw new Error("The AI draft contains no stock lines.");
      byId("stockImportInput").value=items.map(item=>[item.name,item.quantity,item.unit,item.category].map(value=>String(value??"").replace(/,/g," ").trim()).join(", ")).join("\n");
      byId("processStockImport").click();
      document.querySelector('.portal-bottom-nav [data-view="inventory"]')?.click();
    }else if(aiLastTaskType==="product_catalogue"){
      const items=Array.isArray(aiLastDraft.items)?aiLastDraft.items:[];
      if(!items.length)throw new Error("The AI draft contains no catalogue products.");
      byId("catalogueInput").value=[["name","category","unit","par_level","unit_cost"],...items.map(item=>[item.name,item.category,item.unit,item.par_level,item.unit_cost])].map(row=>row.map(aiCsvCell).join(",")).join("\n");
      byId("processCatalogue").click();
      document.querySelector('.portal-bottom-nav [data-view="inventory"]')?.click();
    }else if(aiLastTaskType==="rota"){
      const shifts=Array.isArray(aiLastDraft.shifts)?aiLastDraft.shifts:[];
      if(!shifts.length)throw new Error("The AI draft contains no rota shifts.");
      byId("rotaImportInput").value=[["staff","role","starts_at","ends_at","notes"],...shifts.map(shift=>[shift.staff_name,shift.role,shift.starts_at,shift.ends_at,shift.notes])].map(row=>row.map(aiCsvCell).join(",")).join("\n");
      byId("previewRotaImport").click();
      document.querySelector('.portal-bottom-nav [data-view="people"]')?.click();
    }
    byId("aiTaskStatus").textContent="Draft transferred to the existing review screen. Correct and approve it there; nothing has been saved yet.";
  }catch(error){byId("aiTaskStatus").textContent=error.message||"Could not transfer this draft.";}
});
byId("copyAiResult").addEventListener("click",async()=>{
  const value=byId("aiResultOutput").textContent;if(!value)return;
  try{await navigator.clipboard.writeText(value);byId("aiTaskStatus").textContent="Draft copied to clipboard.";}
  catch(error){byId("aiTaskStatus").textContent="Clipboard unavailable. Select the result and copy it manually.";}
});

byId("signOutButton").addEventListener("click", async () => {
  await supa.auth.signOut();
  window.location.replace("../login.html");
});

(async function init() {
  if (!supa) { setLoadingDone(); showAppMessage("The database client could not load. Please refresh.", true); return; }
  try {
    const { data, error } = await supa.auth.getUser();
    if (error || !data.user) return window.location.replace("../login.html");
    currentUser = data.user;
    setupPortalNavigation();
    byId("userEmail").textContent = currentUser.email || "";
    byId("avatar").textContent = (currentUser.email || "U").slice(0,1).toUpperCase();
    const aiSettingsLink = document.createElement("a");
    aiSettingsLink.href = "../ai-settings.html";
    aiSettingsLink.className = "btn btn-sm btn-light border";
    aiSettingsLink.textContent = "AI settings";
    byId("signOutButton").parentElement.insertBefore(aiSettingsLink, byId("signOutButton"));
    const billingLink = document.createElement("a");
    billingLink.id = "workspaceBillingLink";
    billingLink.href = "../billing.html";
    billingLink.className = "btn btn-sm btn-light border";
    billingLink.textContent = "Billing";
    byId("signOutButton").parentElement.insertBefore(billingLink, byId("signOutButton"));
    const { data: platformAdmin } = await supa.from("platform_admins").select("role,is_active").eq("user_id", currentUser.id).maybeSingle();
    if (platformAdmin?.is_active) {
      const adminLink = document.createElement("a");
      adminLink.href = "../admin.html";
      adminLink.className = "btn btn-sm btn-light border";
      adminLink.textContent = "Platform admin";
      byId("signOutButton").parentElement.insertBefore(adminLink, byId("signOutButton"));
    }
    await loadMemberships();
  } catch (error) {
    console.error(error);
    showAppMessage(error.message || "Could not open your workspace.", true);
  } finally { setLoadingDone(); }
})();
