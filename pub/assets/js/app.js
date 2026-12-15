const SUPABASE_URL="https://nrueqeftisjayvfdnqgo.supabase.co";
const SUPABASE_KEY="sb_publishable_4BmGeuTr4RgoQGj8O-kNxw_Jkqu6P6p";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);

let user=null,workspaceId=null,workspaceName="Your workspace",userRole="staff",currentPage="dashboard",workspaceMemberships=[];
let pageRenderToken=0;
let organisationId=null,organisationRole=null,organisationOnlyMode=false,passwordSetupRequired=false;
let products=[],levels=[],movements=[],orders=[],members=[];
let currentShift=null,tasks=[],taskChecks=[];
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const isAdmin=()=>["owner","admin"].includes(userRole);
const isOwner=()=>userRole==="owner";
const isManager=()=>["owner","admin","manager"].includes(userRole);
function updateAdminNavGroup(){
 const group=document.querySelector(".admin-nav-group");
 if(!group)return;
 const visible=[...group.querySelectorAll("button[data-page]")].some(button=>!button.classList.contains("hidden")&&!button.classList.contains("org-mode-hidden"));
 group.classList.toggle("hidden",!visible);
}
function updateOrganisationNav(){
 const visible=["owner","admin"].includes(organisationRole||"");
 document.querySelectorAll('[data-page="organisation"]').forEach(el=>el.classList.toggle("hidden",!visible));
}
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`};
const money=n=>"£"+Number(n||0).toFixed(2);
const dateText=d=>d?new Date(d).toLocaleString("en-GB"):"—";

function toast(t){$("toastRoot").innerHTML=`<div class="toast">${esc(t)}</div>`;setTimeout(()=>$("toastRoot").innerHTML="",3500)}
function message(t,type=""){$("authMessage").innerHTML=`<div class="notice ${type}">${esc(t)}</div>`}
function showLogin(){$("loginFields").classList.remove("hidden");$("signupFields").classList.add("hidden");$("recoveryFields").classList.add("hidden");$("passwordSetupFields").classList.add("hidden");$("authMessage").innerHTML=""}
function showSignup(){$("loginFields").classList.add("hidden");$("signupFields").classList.remove("hidden");$("recoveryFields").classList.add("hidden");$("passwordSetupFields").classList.add("hidden");message("Public self-registration is disabled. Ask your manager for an invitation.");}
function showRecovery(){$("loginFields").classList.add("hidden");$("signupFields").classList.add("hidden");$("recoveryFields").classList.remove("hidden");$("passwordSetupFields").classList.add("hidden");$("authMessage").innerHTML=""}
function updateConnectionStatus(){
 const status=$("connectionStatus");
 if(!status)return;
 const online=navigator.onLine;
 status.classList.toggle("is-offline",!online);
 status.querySelector("i")?.classList.toggle("bi-wifi",online);
 status.querySelector("i")?.classList.toggle("bi-wifi-off",!online);
 const label=status.querySelector("span");
 if(label)label.textContent=online?"Online":"Offline";
 status.setAttribute("aria-label",online?"Connection available":"Offline — changes may need to sync");
}
window.addEventListener("online",updateConnectionStatus);
window.addEventListener("offline",updateConnectionStatus);
updateConnectionStatus();

function toggleMenu(){
 const sidebar=$("sidebar"),button=document.querySelector(".mobile-menu");
 const open=sidebar.classList.toggle("open");
 button?.setAttribute("aria-expanded",String(open));
 button?.setAttribute("aria-label",open?"Close navigation menu":"Open navigation menu");
}
// Keep disclosure labels accessible while allowing native <details> toggling.
document.addEventListener("toggle",event=>{
 if(event.target.matches?.("#sidebar .nav-group")){
  event.target.querySelector(":scope > summary")?.setAttribute("aria-expanded",String(event.target.open));
 }
},true);
document.querySelectorAll("#sidebar .nav-group>summary").forEach(summary=>{
 summary.setAttribute("aria-expanded",String(summary.parentElement.open));
});
function closeMenu(){
 $("sidebar").classList.remove("open");
 const button=document.querySelector(".mobile-menu");
 button?.setAttribute("aria-expanded","false");
 button?.setAttribute("aria-label","Open navigation menu");
}
document.addEventListener("click",event=>{
 const sidebar=$("sidebar");
 if(sidebar?.classList.contains("open")&&!sidebar.contains(event.target)&&!event.target.closest(".mobile-menu"))closeMenu();
});
document.addEventListener("keydown",event=>{if(event.key==="Escape")closeMenu();});
function closeModal(){$("modalRoot").innerHTML=""}

async function signIn(){
 const username=$("authUsername").value.trim().toLowerCase();
 const password=$("authPassword").value;
 if(!username||!password)return message("Enter your username and password.","error");
 const {data,error}=await db.functions.invoke("username-login",{body:{username,password}});
 if(error)return message(error.message||"Login failed.","error");
 if(!data?.session)return message(data?.error||"Login failed. Check your details.","error");
 const {data:sessionData,error:setError}=await db.auth.setSession({
  access_token:data.session.access_token,
  refresh_token:data.session.refresh_token
 });
 if(setError)return message(setError.message,"error");
 await startApp(sessionData.user);
}
async function signUp(){
 message("Public self-registration is disabled. Ask your manager for an invitation.","error");
}
async function resetPassword(){
 const email=$("recoveryEmail").value.trim();
 if(!email)return message("Enter your account email address.","error");
 const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname+"?setup_password=1"});
 message(error?error.message:"Password reset email sent. Open the link to choose a new password.");
}
function showPasswordSetup(inviteUsername=""){
 $("app").classList.add("hidden");$("auth").classList.remove("hidden");
 $("loginFields").classList.add("hidden");$("signupFields").classList.add("hidden");$("recoveryFields").classList.add("hidden");
 $("passwordSetupFields").classList.remove("hidden");
 message((inviteUsername ? "Your username is "+inviteUsername+". " : "")+"Choose a password to finish activating your account.");
}
async function savePassword(){
 const password=$("newAccountPassword").value;
 const confirmPassword=$("confirmAccountPassword").value;
 if(password.length<8)return message("Use a password with at least 8 characters.","error");
 if(password!==confirmPassword)return message("The passwords do not match.","error");
 const {error}=await db.auth.updateUser({password});
 if(error)return message(error.message,"error");
 $("newAccountPassword").value="";$("confirmAccountPassword").value="";
 passwordSetupRequired=false;
 message("Password saved. Loading your workspace…");
 await startApp(user);
}
async function signOut(){
 await db.auth.signOut();user=null;workspaceId=null;organisationId=null;organisationRole=null;organisationOnlyMode=false;passwordSetupRequired=false;updateOrganisationNav();currentShift=null;
 $("app").classList.add("hidden");$("auth").classList.remove("hidden");showLogin();
}
async function startApp(u){
 if(!u)return;
 user=u;
 const inviteParams=new URLSearchParams(location.search);
 const ownerInviteToken=inviteParams.get("owner_invite");
 const inviteToken=inviteParams.get("invite");
 const inviteUsername=inviteParams.get("username");
 const authHashParams=new URLSearchParams(location.hash.replace(/^#/,""));
 if(inviteParams.get("setup_password")==="1"||authHashParams.get("type")==="recovery")passwordSetupRequired=true;
 if(ownerInviteToken||inviteToken||passwordSetupRequired)history.replaceState({},document.title,location.pathname);
 let invitationFailed=false;
 if(ownerInviteToken){
  const {data:ownerInviteData,error:ownerInviteError}=await db.functions.invoke("organisation-access",{body:{action:"accept_platform_invitation",token:ownerInviteToken}});
  if(ownerInviteError||ownerInviteData?.error){message(ownerInviteData?.error||ownerInviteError.message||"Customer invitation could not be accepted.","error");invitationFailed=true;}
  else message((inviteUsername ? "Your username is "+inviteUsername+". " : "")+"Your organisation and first venue are ready.");
 }else if(inviteToken){
  const {data:inviteData,error:inviteError}=await db.functions.invoke("organisation-access",{body:{action:"accept_invitation",token:inviteToken}});
  if(inviteError||inviteData?.error){message(inviteData?.error||inviteError.message||"Invitation could not be accepted.","error");invitationFailed=true;}
  else message((inviteUsername ? "Your username is "+inviteUsername+". " : "")+"Invitation accepted.");
 }
 if(invitationFailed){
  passwordSetupRequired=false;$("app").classList.add("hidden");$("auth").classList.remove("hidden");
  $("loginFields").classList.remove("hidden");$("passwordSetupFields").classList.add("hidden");return;
 }
 if(passwordSetupRequired){showPasswordSetup(inviteUsername||"");return;}
 const {data:membershipRows,error}=await db.from("workspace_members").select("workspace_id,role,email").eq("user_id",u.id);
 if(error){$("app").classList.add("hidden");$("auth").classList.remove("hidden");return message("Could not verify workspace access: "+error.message,"error")}
 if(!membershipRows?.length){
  const {data:orgRows}=await db.from("organisation_members").select("organisation_id,role,status").eq("user_id",u.id).eq("status","active");
  if(orgRows?.length){
   const orgMember=orgRows[0];
   const {data:org}=await db.from("organisations").select("id,name").eq("id",orgMember.organisation_id).maybeSingle();
   if(org){
    organisationId=org.id;organisationRole=orgMember.role;organisationOnlyMode=true;updateOrganisationNav();workspaceId=null;workspaceMemberships=[];workspaceName=org.name;userRole="staff";
    $("workspaceName").textContent=org.name;$("workspaceEyebrowName").textContent=org.name.toUpperCase();$("workspaceFooter").textContent=org.name;
    $("workspaceSwitcher").classList.add("hidden");document.querySelector(".global-search-trigger")?.classList.add("hidden");
    $("auth").classList.add("hidden");$("app").classList.remove("hidden");
    $("userMini").textContent=(user.email||"")+"\nORGANISATION "+organisationRole.toUpperCase();
    $("roleBadge").textContent="ORG "+organisationRole.toUpperCase();
    document.querySelectorAll(".nav button[data-page]").forEach(b=>{if(b.dataset.page!=="organisation")b.classList.add("org-mode-hidden")});
    document.querySelectorAll(".organisation-admin").forEach(e=>e.classList.remove("hidden"));updateAdminNavGroup();
    await go("organisation");return;
   }
  }
  workspaceId=null;workspaceMemberships=[];$("app").classList.add("hidden");$("auth").classList.remove("hidden");
  $("loginFields").classList.add("hidden");$("signupFields").classList.add("hidden");$("recoveryFields").classList.add("hidden");
  $("authMessage").innerHTML=`<div class="notice warning"><strong>Venue access required</strong><br>Your account is not linked to a venue yet. Enter the join code supplied by your organisation owner or accept a venue invitation.</div>
   <label for="joinCodeInput" style="display:block;margin-top:14px">Venue join code</label><input id="joinCodeInput" autocomplete="one-time-code" placeholder="BS-XXXXX-XXXXX">
   <button class="primary" style="width:100%;margin-top:10px" onclick="organisationModule.requestJoin()">Use join code</button>
   <button style="width:100%;margin-top:10px" onclick="checkAccess()">Check access again</button><button style="width:100%;margin-top:8px" onclick="signOut()">Sign out</button>`;
  return;
 }
 const ids=[...new Set(membershipRows.map(m=>m.workspace_id))];
 const {data:workspaces,error:workspaceError}=await db.from("workspaces").select("id,name,organisation_id").in("id",ids);
 if(workspaceError||!workspaces?.length){$("app").classList.add("hidden");$("auth").classList.remove("hidden");return message("Could not load your venue access. Please try again.","error")}
 const names=new Map(workspaces.map(w=>[w.id,w]));
 workspaceMemberships=membershipRows.filter(m=>names.has(m.workspace_id)).map(m=>({...m,name:names.get(m.workspace_id).name||"Venue",organisation_id:names.get(m.workspace_id).organisation_id}));
 if(!workspaceMemberships.length){$("app").classList.add("hidden");$("auth").classList.remove("hidden");return message("Your venue access could not be matched. Please contact an administrator.","error")}
 const saved=localStorage.getItem("barstock.workspace."+u.id);
 const selected=workspaceMemberships.find(m=>m.workspace_id===saved)||workspaceMemberships[0];
 await activateWorkspace(selected.workspace_id);
}
async function activateWorkspace(id){
 const membership=workspaceMemberships.find(m=>m.workspace_id===id);
 if(!membership)return toast("You do not have access to that venue.");
 workspaceId=membership.workspace_id;userRole=membership.role;workspaceName=membership.name;organisationId=membership.organisation_id;organisationOnlyMode=false;
 const {data:orgMembership}=await db.from("organisation_members").select("role,status").eq("organisation_id",organisationId).eq("user_id",user.id).eq("status","active").maybeSingle();
 organisationRole=orgMembership?.role||null;updateOrganisationNav();
 document.querySelectorAll(".org-mode-hidden").forEach(e=>e.classList.remove("org-mode-hidden"));document.querySelector(".global-search-trigger")?.classList.remove("hidden");
 localStorage.setItem("barstock.workspace."+user.id,workspaceId);
 $("workspaceName").textContent=workspaceName;
 $("workspaceEyebrowName").textContent=workspaceName.toUpperCase();
 $("workspaceFooter").textContent=workspaceName;
 const selector=$("workspaceSwitcher");
 selector.innerHTML=workspaceMemberships.map(m=>`<option value="${esc(m.workspace_id)}">${esc(m.name)}</option>`).join("");
 selector.value=workspaceId;
 selector.classList.toggle("hidden",workspaceMemberships.length<2);
 $("auth").classList.add("hidden");$("app").classList.remove("hidden");
 $("userMini").textContent=(user.email||"")+"\n"+userRole.toUpperCase();
 $("roleBadge").textContent=userRole.toUpperCase();
 document.querySelectorAll(".admin-only").forEach(e=>e.classList.toggle("hidden",!isAdmin()));
 document.querySelectorAll(".manager-only").forEach(e=>e.classList.toggle("hidden",!isManager()));
 document.querySelectorAll(".audit-access").forEach(e=>e.classList.toggle("hidden",!(isAdmin()||userRole==="manager")));
 document.querySelectorAll(".organisation-admin").forEach(e=>e.classList.toggle("hidden",!["owner","admin"].includes(organisationRole||"")));updateAdminNavGroup();
 await loadData();await ensureShift();await go("dashboard");
}
async function switchWorkspace(id){
 if(!id||id===workspaceId)return;
 if(!workspaceMemberships.some(m=>m.workspace_id===id))return toast("You do not have access to that venue.");
 await activateWorkspace(id);
 toast("Venue switched");
}
async function checkAccess(){const {data}=await db.auth.getSession();if(data.session)await startApp(data.session.user)}
let authStarting=false;
db.auth.onAuthStateChange((event,session)=>{
 if(event==="PASSWORD_RECOVERY"&&session?.user){user=session.user;passwordSetupRequired=true;showPasswordSetup();}
 if(event==="SIGNED_IN"&&session?.user&&!workspaceId&&!authStarting){
  authStarting=true;setTimeout(()=>startApp(session.user).finally(()=>authStarting=false),0);
 }
});
(async()=>{const {data}=await db.auth.getSession();if(data.session)await startApp(data.session.user)})();

async function loadData(){
 const r=await Promise.all([
  db.from("products").select("*").eq("workspace_id",workspaceId).eq("active",true).order("sort_order"),
  db.from("stock_levels").select("*").eq("workspace_id",workspaceId),
  db.from("stock_movements").select("*").eq("workspace_id",workspaceId).order("created_at",{ascending:false}).limit(150),
  db.from("stock_orders").select("*,stock_order_items(*),supplier:suppliers(name)").eq("workspace_id",workspaceId).order("created_at",{ascending:false}).limit(100)
 ]);
 for(const x of r)if(x.error)console.error(x.error);
 products=r[0].data||[];levels=r[1].data||[];movements=r[2].data||[];orders=r[3].data||[];
}
async function refreshData(){if(!workspaceId)return go("organisation");await loadData();await renderPage();toast("Data refreshed")}

let globalSearchSequence=0;
function openGlobalSearch(){
 $("modalRoot").innerHTML=`<div class="modal-backdrop" onclick="if(event.target===this)closeModal()"><section class="modal-card global-search-modal" role="dialog" aria-modal="true" aria-labelledby="globalSearchTitle"><div class="section-head"><div><div class="eyebrow">BAR STOCK AI</div><h2 id="globalSearchTitle">Search workspace</h2></div><button class="icon-btn" onclick="closeModal()" aria-label="Close search"><i class="bi bi-x-lg"></i></button></div><input id="globalSearchInput" type="search" autocomplete="off" placeholder="Search products, suppliers, handovers, maintenance..." onkeydown="if(event.key==='Enter')runGlobalSearch()"><div class="muted small" style="margin:9px 0 14px">Search only checks records you are authorised to access in this venue.</div><div id="globalSearchResults"><div class="empty">Enter at least two characters to search.</div></div></section></div>`;
 setTimeout(()=>$("globalSearchInput")?.focus(),30);
}
async function runGlobalSearch(){
 const input=$("globalSearchInput"),host=$("globalSearchResults");
 const q=(input?.value||"").trim();
 if(q.length<2){host.innerHTML='<div class="empty">Enter at least two characters to search.</div>';return}
 const seq=++globalSearchSequence;
 host.innerHTML='<div class="empty"><span class="spinner-border spinner-border-sm" role="status"></span> Searching this venue...</div>';
 const pattern="%"+q+"%";
 const jobs=[
  ["Products","inventory","bi-box-seam",db.from("products").select("id,name,category").eq("workspace_id",workspaceId).eq("active",true).ilike("name",pattern).limit(6)],
  ["Suppliers","suppliers","bi-truck",db.from("suppliers").select("id,name,contact_name").eq("workspace_id",workspaceId).ilike("name",pattern).limit(5)],
  ["Handovers","handover","bi-journal-text",db.from("ops_handover_notes").select("id,title,note,status").eq("workspace_id",workspaceId).ilike("title",pattern).limit(5)],
  ["Maintenance","maintenance","bi-tools",db.from("ops_maintenance").select("id,title,location,status").eq("workspace_id",workspaceId).ilike("title",pattern).limit(5)],
  ["Events","events","bi-calendar-event",db.from("ops_events").select("id,title,event_type,starts_at").eq("workspace_id",workspaceId).ilike("title",pattern).limit(5)]
 ];
 const results=await Promise.all(jobs.map(async ([label,page,icon,query])=>({label,page,icon,...await query})));
 if(seq!==globalSearchSequence||!$("globalSearchResults"))return;
 const errors=results.filter(x=>x.error);
 const found=results.flatMap(group=>(group.data||[]).map(item=>({group,...item})));
 const rows=found.map(item=>{
  const detail=item.group.label==="Products"?item.category||"Product":item.group.label==="Suppliers"?item.contact_name||"Supplier":item.group.label==="Handovers"?item.note||item.status||"Handover":item.group.label==="Maintenance"?item.location||item.status||"Maintenance":item.event_type||dateText(item.starts_at);
  return `<button class="global-search-result" onclick="closeModal();go('${item.group.page}')"><span class="search-result-icon"><i class="bi ${item.group.icon}"></i></span><span class="search-result-copy"><strong>${esc(item.name||item.title)}</strong><small>${esc(item.group.label)} · ${esc(detail)}</small></span><i class="bi bi-arrow-up-right"></i></button>`;
 }).join("");
 host.innerHTML=(errors.length?'<div class="notice warning">Some record types could not be searched. Check your access and try again.</div>':"")+(rows||'<div class="empty">No matching records found in this venue.</div>');
}

function stockFor(id){return Number(levels.find(x=>x.product_id===id)?.quantity||0)}
function productName(id){return products.find(p=>p.id===id)?.name||"Unknown product"}
function levelStatus(p){return stockFor(p.id)<=Number(p.reorder_level??p.par_level??0)?"Low stock":"In stock"}

const pageNames={dashboard:"Dashboard",inventory:"Inventory",stocktake:"Stocktake",movements:"Stock movements",suppliers:"Suppliers",orders:"Create order",history:"Order history",operations:"Shift checklist",reports:"Operations reports",handover:"Handover notes",maintenance:"Maintenance",team:"Staff & approvals",settings:"Settings",organisation:"Organisation",events:"Events & functions",cellar:"Cellar & equipment",compliance:"Safety & compliance",cleaning:"Cleaning & hygiene",audit:"Activity history",pricing:"Product pricing",sales:"Till sales import","stock-value":"Stock value & GP"};
async function go(page){
 if(["team","settings","audit"].includes(page)&&!isAdmin())return toast("Administrator access required");
 if(page==="organisation"&&!isAdmin()&&!["owner","admin"].includes(organisationRole||""))return toast("Organisation owner/admin access required.");
 if(["pricing","sales","stock-value"].includes(page)&&!isManager())return toast("Manager access required");
 currentPage=page;document.querySelectorAll(".nav-group").forEach(group=>{if(group.querySelector(`[data-page="${page}"]`))group.open=true;});closeMenu();
 document.querySelectorAll("[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
 $("pageTitle").textContent=pageNames[page]||"Dashboard";
 $("todayLabel").textContent=new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
 await renderPage();
}
async function renderPage(){
 const renderId=++pageRenderToken;
 const page=currentPage;
 const host=$("pageContent");
 const pages={dashboard:renderDashboard,inventory:renderInventory,stocktake:renderStocktake,movements:renderMovements,suppliers:renderSuppliers,orders:renderOrders,history:renderHistory,operations:renderOperations,reports:renderReports,handover:renderHandover,maintenance:renderMaintenance,events:renderEvents,cellar:renderCellar,compliance:renderCompliance,cleaning:renderCleaning,audit:renderAuditLog,team:renderTeam,settings:renderSettings,organisation:()=>organisationModule.render(),pricing:renderPricing,sales:renderSalesImport,"stock-value":renderStockValueReport};
 host.setAttribute("aria-busy","true");
 host.classList.add("page-render-loading");
 try{
  const view=await (pages[page]||renderDashboard)();
  if(renderId!==pageRenderToken)return;
  host.innerHTML=typeof view==="string"?view:"";
  if(page==="operations")await loadOperationsUI();
  if(renderId!==pageRenderToken)return;
  if(page==="reports")await loadOperationsReports();
  if(renderId!==pageRenderToken)return;
  if(page==="pricing")await drawPricingRows();
  if(renderId!==pageRenderToken)return;
  if(page==="stock-value")await loadStockValueReport();
 }catch(error){
  console.error("Page render failed:",page,error);
  if(renderId===pageRenderToken){
   host.innerHTML='<section class="card page-error-state"><div class="eyebrow">WORKSPACE ERROR</div><h2>This page could not be loaded</h2><p class="muted">Your saved venue data has not been changed. Check your connection and try again.</p><button class="primary" onclick="go(\''+page+'\')">Try again</button></section>';
  }
 }finally{
  if(renderId===pageRenderToken){
   host.setAttribute("aria-busy","false");
   host.classList.remove("page-render-loading");
  }
 }
}
async function renderDashboard(){
 const low=products.filter(p=>stockFor(p.id)<=Number(p.reorder_level??p.par_level??0));
 const pending=orders.filter(o=>["draft","submitted"].includes(o.status));
 const recent=movements.slice(0,6),now=new Date().toISOString();
 const results=await Promise.all([
  db.from("ops_events").select("id,title,starts_at,event_type,expected_busy_level",{count:"exact"}).eq("workspace_id",workspaceId).gte("starts_at",now).order("starts_at",{ascending:true}).limit(5),
  db.from("ops_handover_notes").select("id,title,priority,status",{count:"exact"}).eq("workspace_id",workspaceId).neq("status","resolved").order("created_at",{ascending:false}).limit(5),
  db.from("ops_maintenance").select("id,title,location,priority,status",{count:"exact"}).eq("workspace_id",workspaceId).neq("status","completed").order("created_at",{ascending:false}).limit(5),
  currentShift?db.from("ops_tasks").select("id,shift_type,required").eq("workspace_id",workspaceId).eq("active",true):Promise.resolve({data:[]}),
  currentShift?db.from("ops_task_checks").select("task_id,completed").eq("shift_id",currentShift.id):Promise.resolve({data:[]}),
  db.from("stocktakes").select("id,type,area_id,status,started_at,completed_at").eq("workspace_id",workspaceId).in("status",["in_progress","submitted"]).order("started_at",{ascending:false}).limit(1),
  db.from("stocktakes").select("id,type,area_id,status,started_at,completed_at").eq("workspace_id",workspaceId).eq("status","completed").order("completed_at",{ascending:false}).limit(1)
 ]);
 const [eventResult,handoverResult,maintenanceResult,shiftTaskResult,shiftCheckResult,stocktakeResult,lastCompletedResult]=results;
 const events=eventResult.data||[],handovers=handoverResult.data||[],maintenance=maintenanceResult.data||[];
 const shiftTasks=(shiftTaskResult.data||[]).filter(t=>currentShift&&t.required&&(t.shift_type==="all"||t.shift_type===currentShift.shift_type));
 const shiftDone=shiftTasks.filter(t=>(shiftCheckResult.data||[]).some(c=>c.task_id===t.id&&c.completed)).length;
 const shiftPercent=shiftTasks.length?Math.round(shiftDone/shiftTasks.length*100):0;
 const activeStocktake=(stocktakeResult.data||[])[0]||null;
 const lastCompleted=(lastCompletedResult.data||[])[0]||null;
 let stocktakeCounts=[],stocktakeError=null;
 if(activeStocktake){const countResult=await db.from("stocktake_counts").select("counted_at").eq("stocktake_id",activeStocktake.id);stocktakeCounts=countResult.data||[];stocktakeError=countResult.error||null;}
 const stocktakeDone=stocktakeCounts.filter(c=>c.counted_at).length;
 const stocktakePercent=stocktakeCounts.length?Math.round(stocktakeDone/stocktakeCounts.length*100):0;
 const opsErrors=[eventResult.error,handoverResult.error,maintenanceResult.error,shiftTaskResult.error,shiftCheckResult.error,stocktakeResult.error,lastCompletedResult.error,stocktakeError].filter(Boolean);
 const eventRows=events.map(e=>'<div class="dashboard-list-row"><span class="dashboard-row-icon violet"><i class="bi bi-calendar-event"></i></span><div class="dashboard-row-copy"><strong>'+esc(e.title)+'</strong><small>'+dateText(e.starts_at)+' · '+esc(String(e.event_type||"event").replaceAll("_"," "))+'</small></div><span class="pill">'+esc(String(e.expected_busy_level||"normal").replaceAll("_"," "))+'</span></div>').join("");
 const handoverRows=handovers.map(n=>'<div class="dashboard-list-row"><span class="dashboard-row-icon blue"><i class="bi bi-journal-text"></i></span><div class="dashboard-row-copy"><strong>'+esc(n.title)+'</strong><small>'+esc(n.priority||"normal")+' priority · '+esc(String(n.status||"open").replaceAll("_"," "))+'</small></div><button class="dashboard-row-action" onclick="go(\'handover\')">Open</button></div>').join("");
 const maintenanceRows=maintenance.map(n=>'<div class="dashboard-list-row"><span class="dashboard-row-icon orange"><i class="bi bi-tools"></i></span><div class="dashboard-row-copy"><strong>'+esc(n.title)+'</strong><small>'+esc(n.location||"No location")+' · '+esc(n.priority||"normal")+' priority</small></div><span class="pill '+(n.priority==="urgent"||n.priority==="high"?"red":"")+'">'+esc(String(n.status||"reported").replaceAll("_"," "))+'</span></div>').join("");
 const lowRows=low.slice(0,6).map(p=>'<div class="dashboard-list-row"><span class="dashboard-row-icon orange"><i class="bi bi-exclamation-triangle"></i></span><div class="dashboard-row-copy"><strong>'+esc(p.name)+'</strong><small>'+esc(p.category||"Uncategorised")+' · Reorder at '+Number(p.reorder_level??p.par_level??0)+'</small></div><span class="dashboard-stock-qty">'+stockFor(p.id)+' left</span></div>').join("");
 const movementRows=recent.map(m=>'<div class="dashboard-list-row"><span class="dashboard-row-icon violet"><i class="bi bi-arrow-left-right"></i></span><div class="dashboard-row-copy"><strong>'+esc(productName(m.product_id))+'</strong><small>'+esc(String(m.movement_type||"movement").replaceAll("_"," "))+' · '+dateText(m.created_at)+'</small></div><span class="dashboard-movement-value '+(Number(m.quantity_delta)<0?"negative":"positive")+'">'+(Number(m.quantity_delta)>0?"+":"")+Number(m.quantity_delta)+'</span></div>').join("");
 const hour=new Date().getHours(),greeting=hour<12?"Good morning":hour<18?"Good afternoon":"Good evening";
 const shiftLabel=currentShift?String(currentShift.shift_type).replaceAll("_"," "):"No active shift";
 const stocktakeTitle=activeStocktake?(activeStocktake.type==="full"?"Full venue stocktake":"Area stocktake"):"No active stocktake";
 const stocktakeStatus=activeStocktake?stocktakeDone+" of "+stocktakeCounts.length+" products counted":(lastCompleted?"Last completed "+new Date(lastCompleted.completed_at||lastCompleted.started_at).toLocaleDateString("en-GB"):"No completed stocktake yet");
 const empty=(icon,title,desc)=>'<div class="dashboard-empty"><i class="bi '+icon+'"></i><strong>'+title+'</strong><span>'+desc+'</span></div>';
 return '<div class="dashboard-shell">'+
 '<section class="dashboard-welcome"><div class="dashboard-welcome-main"><div class="welcome-kicker"><span class="welcome-pulse"></span> LIVE VENUE OVERVIEW <span class="dashboard-date">'+new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"})+'</span></div><h2>'+greeting+'.</h2><p>Your venue at <strong>'+esc(workspaceName)+'</strong>, all in one place. Here is what needs attention today.</p><div class="welcome-actions"><button class="primary" onclick="go(\'stocktake\')"><i class="bi bi-clipboard2-check"></i> '+(activeStocktake?"Continue stocktake":"Start stocktake")+'</button><button class="welcome-secondary" onclick="go(\'orders\')"><i class="bi bi-cart-plus"></i> Create order</button><button class="welcome-secondary" onclick="go(\'operations\')"><i class="bi bi-list-check"></i> Shift checklist</button></div></div>'+
 '<div class="dashboard-shift-card"><div class="dashboard-shift-top"><span class="dashboard-shift-icon"><i class="bi bi-clock-history"></i></span><span class="pill '+(currentShift?"green":"")+'">'+(currentShift?"SHIFT ACTIVE":"NOT STARTED")+'</span></div><small>CURRENT SHIFT</small><strong>'+esc(shiftLabel)+'</strong><div class="dashboard-progress-track"><span style="width:'+shiftPercent+'%"></span></div><div class="dashboard-shift-foot"><span>'+(currentShift?shiftDone+" of "+shiftTasks.length+" required checks done":"Start a shift to track today’s checks")+'</span><b>'+(currentShift?shiftPercent+"%":"—")+'</b></div><button class="dashboard-text-link" onclick="go(\'operations\')">'+(currentShift?"Continue shift":"Open shift checklist")+' <i class="bi bi-arrow-up-right"></i></button></div></section>'+
 '<section class="dashboard-metrics" aria-label="Venue key figures">'+
 '<button class="metric-card" onclick="go(\'inventory\')"><span class="metric-topline"><span class="metric-icon purple"><i class="bi bi-box-seam"></i></span><span class="metric-trend">CATALOGUE</span></span><span class="metric-label">ACTIVE PRODUCTS</span><strong>'+products.length+'</strong><small>Products in your venue <i class="bi bi-arrow-up-right"></i></small></button>'+
 '<button class="metric-card '+(low.length?"metric-alert":"")+'" onclick="go(\'inventory\')"><span class="metric-topline"><span class="metric-icon orange"><i class="bi bi-exclamation-triangle"></i></span><span class="metric-trend '+(low.length?"alert":"")+'">'+(low.length?"ACTION NEEDED":"ON TRACK")+'</span></span><span class="metric-label">LOW STOCK</span><strong>'+low.length+'</strong><small>'+(low.length?"Products below reorder level":"No low-stock products")+' <i class="bi bi-arrow-up-right"></i></small></button>'+
 '<button class="metric-card" onclick="go(\'history\')"><span class="metric-topline"><span class="metric-icon blue"><i class="bi bi-cart-check"></i></span><span class="metric-trend">PURCHASING</span></span><span class="metric-label">OPEN ORDERS</span><strong>'+pending.length+'</strong><small>Draft or submitted orders <i class="bi bi-arrow-up-right"></i></small></button>'+
 '<button class="metric-card" onclick="go(\'events\')"><span class="metric-topline"><span class="metric-icon green"><i class="bi bi-calendar-event"></i></span><span class="metric-trend">UPCOMING</span></span><span class="metric-label">VENUE EVENTS</span><strong>'+(eventResult.count||0)+'</strong><small>Scheduled in the diary <i class="bi bi-arrow-up-right"></i></small></button></section>'+
 '<div class="dashboard-section-heading"><div><span class="eyebrow">Operations at a glance</span><h2>Today’s overview</h2></div><span class="dashboard-live-label"><span></span> Live workspace data</span></div>'+
 '<section class="dashboard-main-grid"><div class="dashboard-primary-column">'+
 '<article class="dashboard-panel dashboard-stocktake-panel"><div class="dashboard-panel-heading"><div><span class="dashboard-panel-icon violet"><i class="bi bi-clipboard2-check"></i></span><div><h3>Stocktake</h3><p>Keep your stock records accurate.</p></div></div><span class="pill '+(activeStocktake?"gold":"green")+'">'+(activeStocktake?esc(activeStocktake.status.replaceAll("_"," ")):"Up to date")+'</span></div><div class="dashboard-stocktake-content"><div><strong>'+esc(stocktakeTitle)+'</strong><small>'+esc(stocktakeStatus)+'</small></div><div class="dashboard-stocktake-progress"><strong>'+(activeStocktake?stocktakePercent+"%":(lastCompleted?"✓":"—"))+'</strong><span>'+(activeStocktake?"COMPLETE":"LATEST")+'</span></div></div>'+(activeStocktake?'<div class="dashboard-progress-track"><span style="width:'+stocktakePercent+'%"></span></div>':"")+'<div class="dashboard-panel-footer"><span>'+(activeStocktake?"A count is currently in progress.":lastCompleted?"Your latest completed count is recorded.":"Start your first count when you are ready.")+'</span><button onclick="go(\'stocktake\')">'+(activeStocktake?"Continue counting":"Open stocktake")+' <i class="bi bi-arrow-right"></i></button></div></article>'+
 '<div class="dashboard-content-grid"><article class="dashboard-panel"><div class="dashboard-panel-title"><div><h3>Upcoming events</h3><p>What is coming up at your venue</p></div><button onclick="go(\'events\')" aria-label="View all events"><i class="bi bi-arrow-up-right"></i></button></div><div class="dashboard-list">'+(eventRows||empty("bi-calendar2-check","No upcoming events","Add events and functions to your venue diary."))+'</div></article>'+
 '<article class="dashboard-panel"><div class="dashboard-panel-title"><div><h3>Open handovers</h3><p>Updates from the team</p></div><button onclick="go(\'handover\')" aria-label="View all handovers"><i class="bi bi-arrow-up-right"></i></button></div><div class="dashboard-list">'+(handoverRows||empty("bi-journal-check","All caught up","No outstanding handover notes."))+'</div></article></div>'+
 '<article class="dashboard-panel"><div class="dashboard-panel-title"><div><h3>Maintenance requiring attention</h3><p>Reported issues that still need action</p></div><button onclick="go(\'maintenance\')" aria-label="View maintenance"><i class="bi bi-arrow-up-right"></i></button></div><div class="dashboard-list">'+(maintenanceRows||empty("bi-tools","No open maintenance issues","Any new reports will appear here."))+'</div></article>'+
 '<article class="dashboard-panel"><div class="dashboard-panel-title"><div><h3>Recent stock activity</h3><p>Latest recorded stock movements</p></div><button onclick="go(\'movements\')" aria-label="View stock movements"><i class="bi bi-arrow-up-right"></i></button></div><div class="dashboard-list">'+(movementRows||empty("bi-arrow-left-right","No stock activity yet","Stock movements will appear here as they are recorded."))+'</div></article></div>'+
 '<aside class="dashboard-side-column"><article class="dashboard-panel dashboard-actions-card"><div class="dashboard-panel-title"><div><h3>Get things moving</h3><p>Shortcuts to everyday jobs</p></div></div><div class="dashboard-action-grid">'+
 '<button onclick="go(\'stocktake\')"><i class="bi bi-clipboard2-check"></i><span><strong>Record stock</strong><small>Count venue stock</small></span><i class="bi bi-arrow-up-right"></i></button>'+
 '<button onclick="go(\'orders\')"><i class="bi bi-cart-plus"></i><span><strong>Build an order</strong><small>Prepare supplier order</small></span><i class="bi bi-arrow-up-right"></i></button>'+
 '<button onclick="go(\'handover\')"><i class="bi bi-journal-plus"></i><span><strong>Write handover</strong><small>Leave a shift update</small></span><i class="bi bi-arrow-up-right"></i></button>'+
 '<button onclick="go(\'maintenance\')"><i class="bi bi-tools"></i><span><strong>Log an issue</strong><small>Report a problem</small></span><i class="bi bi-arrow-up-right"></i></button>'+
 '<button onclick="go(\'events\')"><i class="bi bi-calendar-plus"></i><span><strong>Add an event</strong><small>Plan a function</small></span><i class="bi bi-arrow-up-right"></i></button>'+
 '<button onclick="go(\'inventory\')"><i class="bi bi-box-seam"></i><span><strong>Manage products</strong><small>Update your catalogue</small></span><i class="bi bi-arrow-up-right"></i></button></div></article>'+
 '<article class="dashboard-panel"><div class="dashboard-panel-title"><div><h3>Low stock alerts</h3><p>Products at or below reorder level</p></div><button onclick="go(\'inventory\')" aria-label="View inventory"><i class="bi bi-arrow-up-right"></i></button></div><div class="dashboard-list">'+(lowRows||empty("bi-check2-circle","Stock levels look good","No low-stock products detected."))+'</div>'+(low.length>6?'<button class="dashboard-panel-bottom-link" onclick="go(\'inventory\')">View all '+low.length+' alerts <i class="bi bi-arrow-right"></i></button>':"")+'</article>'+
 '<article class="dashboard-panel dashboard-pulse-panel"><div class="dashboard-panel-title"><div><h3>Venue pulse</h3><p>Operational items to keep an eye on</p></div></div><div class="dashboard-pulse-list">'+
 '<button onclick="go(\'events\')"><span class="dashboard-pulse-icon violet"><i class="bi bi-calendar-event"></i></span><span><strong>'+(eventResult.count||0)+'</strong><small>Upcoming events</small></span><i class="bi bi-chevron-right"></i></button>'+
 '<button onclick="go(\'handover\')"><span class="dashboard-pulse-icon blue"><i class="bi bi-journal-text"></i></span><span><strong>'+(handoverResult.count||0)+'</strong><small>Open handovers</small></span><i class="bi bi-chevron-right"></i></button>'+
 '<button onclick="go(\'maintenance\')"><span class="dashboard-pulse-icon orange"><i class="bi bi-tools"></i></span><span><strong>'+(maintenanceResult.count||0)+'</strong><small>Open maintenance</small></span><i class="bi bi-chevron-right"></i></button>'+
 '<button onclick="go(\'history\')"><span class="dashboard-pulse-icon green"><i class="bi bi-cart-check"></i></span><span><strong>'+pending.length+'</strong><small>Open orders</small></span><i class="bi bi-chevron-right"></i></button></div></article>'+
 '<div class="dashboard-role-note"><i class="bi bi-shield-check"></i><span>Signed in as <strong>'+esc(userRole.toUpperCase())+'</strong></span><small>Workspace access is controlled by your role.</small></div></aside></section>'+
 (opsErrors.length?'<div class="notice warning dashboard-data-warning"><i class="bi bi-exclamation-circle"></i> Some dashboard information could not be loaded. Open the relevant section to retry.</div>':"")+'</div>';
}

async function renderInventory(){
 const {data:supplierList,error:supplierError}=await db.from("suppliers").select("id,name").eq("workspace_id",workspaceId).order("name");
 if(supplierError)return `<div class="notice error">Could not load suppliers: ${esc(supplierError.message)}</div>`;
 supplierRecords=supplierList||[];
 const lowCount=products.filter(p=>levelStatus(p)==="Low stock").length;
 return `<section class="inventory-heading"><div><div class="eyebrow">STOCK CONTROL</div><h2>Product inventory</h2><p class="muted">Search your catalogue, check stock levels and update product details.</p></div><div class="inventory-summary"><span><strong>${products.length}</strong> active products</span><span class="${lowCount?"inventory-low":""}"><strong>${lowCount}</strong> low stock</span></div></section>
 <div class="toolbar inventory-toolbar"><input id="inventorySearch" aria-label="Search inventory" placeholder="Search by product, category or supplier…" oninput="filterInventory()"><select id="categoryFilter" aria-label="Filter inventory by category" onchange="filterInventory()"><option value="">All categories</option>${[...new Set(products.map(p=>p.category).filter(Boolean))].sort().map(c=>`<option>${esc(c)}</option>`).join("")}</select><button class="primary" onclick="openProduct()"><i class="bi bi-plus-lg"></i> Add product</button></div>
 <div class="table-wrap inventory-table"><table><thead><tr><th>Product</th><th>Category</th><th>Pack</th><th>Supplier</th><th>Current stock</th><th>Reorder level</th><th>Status</th><th>Actions</th></tr></thead><tbody id="inventoryRows">${products.map(inventoryRow).join("")}</tbody></table></div>${products.length?"":'<div class="empty inventory-empty"><i class="bi bi-box-seam"></i><h3>No products yet</h3><p>Add your first product to start managing venue stock.</p><button class="primary" onclick="openProduct()">Add your first product</button></div>'}`;
}
function inventoryRow(p){
 const low=levelStatus(p)==="Low stock",supplier=supplierRecords.find(v=>v.id===p.supplier_id)?.name||"Unassigned";
 return `<tr data-name="${esc((p.name+" "+p.category+" "+supplier).toLowerCase())}" data-category="${esc(p.category||"")}"><td data-label="Product"><strong>${esc(p.name)}</strong></td><td data-label="Category">${esc(p.category||"—")}</td><td data-label="Pack">${esc(p.pack_size||"—")}</td><td data-label="Supplier">${esc(supplier)}</td><td data-label="Current stock"><strong>${stockFor(p.id)}</strong> ${esc(p.stock_unit||"")}</td><td data-label="Reorder level">${Number(p.reorder_level??p.par_level??0)}</td><td data-label="Status"><span class="pill ${low?"red":"green"}">${low?"Low stock":"In stock"}</span></td><td data-label="Actions"><button onclick="openProduct('${p.id}')">Edit product</button></td></tr>`;
}
function filterInventory(){
 const q=$("inventorySearch").value.toLowerCase(),cat=$("categoryFilter").value;
 document.querySelectorAll("#inventoryRows tr").forEach(tr=>tr.style.display=tr.dataset.name.includes(q)&&(!cat||tr.dataset.category===cat)?"":"none");
}
async function openProduct(id){
 const p=products.find(x=>x.id===id)||{};
 const {data:suppliersData,error:supplierError}=await db.from("suppliers").select("id,name").eq("workspace_id",workspaceId).order("name");
 if(supplierError)return toast("Could not load suppliers: "+supplierError.message);
 const supplierOptions=(suppliersData||[]).map(v=>`<option value="${v.id}" ${p.supplier_id===v.id?"selected":""}>${esc(v.name)}</option>`).join("");
 $("modalRoot").innerHTML=`<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal"><div class="modal-head"><h2>${id?"Edit product":"Add product"}</h2><button onclick="closeModal()">✕</button></div>
 <div class="form-grid"><div class="full"><label>Product name</label><input id="pName" value="${esc(p.name||"")}"></div>
 <div><label>Category</label><input id="pCategory" value="${esc(p.category||"")}"></div><div><label>Pack size</label><input id="pPack" value="${esc(p.pack_size||"")}"></div>
 <div><label>Stock unit</label><input id="pUnit" value="${esc(p.stock_unit||"unit")}"></div>
 <div><label>Order type</label><select id="pCycle"><option value="">Not assigned</option><option value="Wednesday" ${p.order_cycle==="Wednesday"?"selected":""}>Beer Order</option><option value="Sunday" ${p.order_cycle==="Sunday"?"selected":""}>Spirit Order</option></select></div>
 <div class="full"><label>Supplier</label><select id="pSupplier"><option value="">No supplier assigned</option>${supplierOptions}</select><small class="muted">Link this product to the supplier you normally order it from.</small></div>
 <div><label>Reorder level</label><input id="pReorder" type="number" min="0" value="${Number(p.reorder_level??p.par_level??0)}"></div><div><label>Par level</label><input id="pPar" type="number" min="0" value="${Number(p.par_level||0)}"></div></div>
 <button class="primary" style="width:100%;margin-top:18px" onclick="saveProduct('${id||""}')">Save product</button></div></div>`;
}
async function saveProduct(id){
 const payload={workspace_id:workspaceId,name:$("pName").value.trim(),category:$("pCategory").value.trim(),pack_size:$("pPack").value.trim(),stock_unit:$("pUnit").value.trim()||"unit",order_cycle:$("pCycle").value||null,supplier_id:$("pSupplier").value||null,reorder_level:Number($("pReorder").value||0),par_level:Number($("pPar").value||0),updated_at:new Date().toISOString()};
 if(!payload.name)return toast("Enter a product name");
 if(payload.reorder_level<0||payload.par_level<0)return toast("Stock levels cannot be negative");
 const r=id?await db.from("products").update(payload).eq("id",id):await db.from("products").insert(payload);
 if(r.error)return toast(r.error.message);
 await recordAudit("stock_movement_recorded","stock_movement",null,{product_id:id,movement_type:type,quantity_delta:delta});
 closeModal();await refreshData();
}

async function renderStocktake(){return renderStocktakeWorkspace();}
function showDifference(id,value){const node=$("diff-"+id);if(node)node.textContent=value===""?"—":(Number(value)-stockFor(id)>0?"+":"")+(Number(value)-stockFor(id));}
function filterCounts(){const q=($("countSearch")?.value||"").toLowerCase();document.querySelectorAll("#pageContent tbody tr").forEach(tr=>tr.style.display=tr.dataset.search?.includes(q)?"":"none");}
async function saveCounts(){if(typeof saveStocktakeLegacyCounts==="function")return saveStocktakeLegacyCounts();return toast("Open a stocktake session to save counts.");}

async function renderMovements(){
 return `<div class="toolbar"><input id="movementSearch" placeholder="Search product..." oninput="filterMovements()"><button class="primary" onclick="openMovement()">+ Record movement</button></div>
 <div class="table-wrap"><table><thead><tr><th>Date</th><th>Product</th><th>Type</th><th>Change</th><th>Notes</th></tr></thead><tbody id="movementRows">${movements.map(m=>`<tr data-search="${esc(productName(m.product_id).toLowerCase())}"><td>${dateText(m.created_at)}</td><td>${esc(productName(m.product_id))}</td><td><span class="pill">${esc(m.movement_type)}</span></td><td>${Number(m.quantity_delta)>0?"+":""}${m.quantity_delta}</td><td>${esc(m.note||"—")}</td></tr>`).join("")}</tbody></table></div>`;
}
function filterMovements(){const q=$("movementSearch").value.toLowerCase();document.querySelectorAll("#movementRows tr").forEach(tr=>tr.style.display=tr.dataset.search.includes(q)?"":"none")}
function openMovement(){
 $("modalRoot").innerHTML=`<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal"><div class="modal-head"><h2>Record stock movement</h2><button onclick="closeModal()">✕</button></div>
 <label>Product</label><select id="mProduct">${products.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join("")}</select>
 <label>Movement type</label><select id="mType"><option value="delivery">Delivery</option><option value="usage">Usage</option><option value="adjustment">Adjustment</option></select>
 <label>Quantity change (+ or -)</label><input id="mQty" type="number" step="0.01"><label>Notes</label><textarea id="mNote"></textarea>
 <button class="primary" style="width:100%;margin-top:15px" onclick="saveMovement()">Save movement</button></div></div>`;
}
async function saveMovement(){
 const id=$("mProduct").value,type=$("mType").value,delta=Number($("mQty").value);
 if(!delta||!Number.isFinite(delta))return toast("Enter a valid quantity change");
 const {error}=await db.rpc("record_stock_movement",{p_product_id:id,p_movement_type:type,p_quantity_delta:delta,p_note:$("mNote").value.trim()});
 if(error)return toast(error.message);
 await recordAudit("stock_movement_recorded","stock_movement",null,{product_id:id,movement_type:type,quantity_delta:delta});
 closeModal();await refreshData();
}

async function renderOrders(){
 return `<div class="grid two">
 <div class="card"><div class="eyebrow">WEDNESDAY ORDER</div><h2>Beer Order</h2><p class="muted small">Beer, kegs, bottles, BIB, cordials, soft drinks and mixers.</p><button class="primary" onclick="beginOrder('Wednesday')">Build Beer Order →</button></div>
 <div class="card"><div class="eyebrow">SUNDAY ORDER</div><h2>Spirit Order</h2><p class="muted small">Spirits, whisky, rum, gin, bourbon, brandy, liqueurs, shots and wine.</p><button class="primary" onclick="beginOrder('Sunday')">Build Spirit Order →</button></div></div><div id="orderBuilder" style="margin-top:20px"></div>`;
}
async function beginOrder(cycle){
 const supplierResult=await db.from("suppliers").select("id,name").eq("workspace_id",workspaceId).order("name");
 if(supplierResult.error)return toast("Could not load suppliers: "+supplierResult.error.message);
 const suppliersForOrder=supplierResult.data||[];
 $("orderBuilder").dataset.orderCycle=cycle;
 const list=products.filter(p=>p.order_cycle===cycle),title=cycle==="Wednesday"?"Beer Order":"Spirit Order";
 $("orderBuilder").innerHTML=`<div class="section-head"><h2>${title}</h2><span class="pill gold">${list.length} products</span></div><div class="card">
 <label>Supplier</label><select id="orderSupplier" onchange="filterOrderSupplier()"><option value="">All suppliers / not assigned</option>${suppliersForOrder.map(v=>`<option value="${v.id}">${esc(v.name)}</option>`).join("")}</select><p class="muted small">Choose a supplier to show only products assigned to them. Save a separate order for each supplier.</p><div class="actions" style="margin:10px 0"><button type="button" onclick="copyPreviousOrder()">↻ Load previous order quantities</button><span class="muted small">Copies the latest saved order for this cycle and supplier into the form. It does not save or receive anything.</span></div>
 <div class="card" style="margin:12px 0"><div class="eyebrow">QUICK STOCK COUNT IMPORT</div><label>Paste your Notepad stock count</label><textarea id="orderPaste" rows="4" placeholder="Paste one product per line, e.g. Smirnoff 3"></textarea><button onclick="importOrderCounts()">Import stock counts</button><div id="orderImportResult"></div><p class="muted small">Exact product names are matched only. Unmatched or duplicate lines are flagged for checking; order quantities are never changed by the importer.</p></div>
 <div class="toolbar"><input id="orderSearch" placeholder="Search order items..." oninput="filterOrderItems()"></div>
 <div id="orderItems">${list.map(p=>`<div class="product-row" data-search="${esc(p.name.toLowerCase())}" data-supplier="${p.supplier_id||""}"><div><strong>${esc(p.name)}</strong><div class="small muted">${esc(p.category||"")} · Current: ${stockFor(p.id)}</div></div><div><label>Count</label><input type="number" min="0" step="0.01" id="count-${p.id}" placeholder="0"></div><div><label>To order</label><input type="number" min="0" step="0.01" id="order-${p.id}" value="0"></div></div>`).join("")}</div>
 <label>Order notes</label><textarea id="orderNotes" placeholder="Optional notes"></textarea><button class="primary" style="width:100%;margin-top:14px" onclick="saveOrder('${cycle}')">Save ${title}</button></div>`;
}
function copyPreviousOrder(){
 const cycle=$("orderBuilder")?.dataset.orderCycle;
 const supplierId=$("orderSupplier")?.value||"";
 if(!cycle)return toast("Open an order first");
 const previous=(orders||[]).filter(o=>o.order_cycle===cycle&&(o.supplier_id||"")===supplierId&&Array.isArray(o.stock_order_items)&&o.stock_order_items.length)
  .sort((a,b)=>String(b.order_date||"").localeCompare(String(a.order_date||"")))[0];
 if(!previous)return toast("No previous order found for this cycle and supplier");
 const allowed=new Set(products.filter(p=>p.order_cycle===cycle&&(!supplierId||p.supplier_id===supplierId)).map(p=>p.id));
 let copied=0,skipped=0;
 for(const item of previous.stock_order_items){
  if(!allowed.has(item.product_id)){skipped++;continue}
  const field=$("order-"+item.product_id);
  if(!field){skipped++;continue}
  field.value=Number(item.quantity_to_order||0);
  const countField=$("count-"+item.product_id);
  if(countField)countField.value=item.quantity_counted==null?"":Number(item.quantity_counted);
  copied++;
 }
 toast("Loaded "+copied+" item(s) from "+previous.order_date+(skipped?" · "+skipped+" unavailable item(s) skipped":""));
}
function filterOrderItems(){filterOrderSupplier()}
function filterOrderSupplier(){
 const supplier=$("orderSupplier")?.value||"",q=$("orderSearch")?.value.toLowerCase()||"";
 document.querySelectorAll("#orderItems .product-row").forEach(r=>{
  const supplierMatch=!supplier||r.dataset.supplier===supplier;
  const searchMatch=r.dataset.search.includes(q);
  r.style.display=supplierMatch&&searchMatch?"":"none";
 });
}
async function saveOrder(cycle){
 const supplierId=$("orderSupplier")?.value||"";
 const list=products.filter(p=>p.order_cycle===cycle&&(!supplierId||p.supplier_id===supplierId));
 const items=list.map(p=>({product_id:p.id,quantity_counted:$("count-"+p.id)?.value===""?null:Number($("count-"+p.id)?.value||0),quantity_to_order:Number($("order-"+p.id)?.value||0)})).filter(i=>i.quantity_counted!==null||i.quantity_to_order>0);
 if(!items.length)return toast("Enter a count or order quantity");
 if(items.some(i=>i.quantity_to_order<0||i.quantity_counted<0))return toast("Quantities cannot be negative");
 const created=await db.from("stock_orders").insert({workspace_id:workspaceId,order_cycle:cycle,supplier_id:supplierId||null,status:"draft",order_date:today(),notes:$("orderNotes").value,created_by:user.id}).select().single();
 if(created.error)return toast(created.error.message);
 const result=await db.from("stock_order_items").insert(items.map(i=>({order_id:created.data.id,...i})));
 if(result.error)return toast(result.error.message);
 await recordAudit("stock_order_created","stock_order",created.data.id,{order_cycle:cycle,supplier_id:supplierId||null,item_count:items.length});
 toast("Order saved");await loadData();go("history");
}
async function renderHistory(){
 return `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Order</th><th>Supplier</th><th>Status</th><th>Products</th><th>Actions</th></tr></thead><tbody>${orders.map(o=>`<tr><td>${esc(o.order_date)}</td><td><strong>${o.order_cycle==="Wednesday"?"Beer Order":"Spirit Order"}</strong></td><td>${esc(o.supplier?.name||"Not assigned")}</td><td><span class="pill">${esc(o.status)}</span></td><td>${o.stock_order_items?.length||0}</td><td class="actions"><button onclick="viewOrder('${o.id}')">View</button>${o.status!=="received"&&o.status!=="cancelled"?`<button class="success" onclick="receiveOrder('${o.id}')">Mark received</button>`:""}</td></tr>`).join("")||'<tr><td colspan="6" class="empty">No orders yet.</td></tr>'}</tbody></table></div>`;
}
function viewOrder(id){
 const o=orders.find(x=>x.id===id);if(!o)return;
 $("modalRoot").innerHTML=`<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal"><div class="modal-head"><h2>${o.order_cycle==="Wednesday"?"Beer Order":"Spirit Order"}</h2><button onclick="closeModal()">✕</button></div><p class="muted small">${esc(o.order_date)} · ${esc(o.status)} · Supplier: ${esc(o.supplier?.name||"Not assigned")}</p>${o.stock_order_items?.map(i=>`<div class="check-row"><div style="flex:1"><strong>${esc(productName(i.product_id))}</strong><small>Counted: ${i.quantity_counted??"—"}</small></div><span class="pill">${i.quantity_to_order} to order</span></div>`).join("")||"No items"}<p>${esc(o.notes||"")}</p></div></div>`;
}
async function receiveOrder(id){
 const o=orders.find(x=>x.id===id);if(!o)return;
 if(o.status==="received")return toast("This order has already been received");
 if(!confirm("Mark this order as received and add the ordered quantities to stock?"))return;
 for(const item of (o.stock_order_items||[])){
  const qty=Number(item.quantity_to_order||0);if(qty<=0)continue;
  const {error}=await db.rpc("record_stock_movement",{p_product_id:item.product_id,p_movement_type:"delivery",p_quantity_delta:qty,p_note:"Received order "+o.order_date});
  if(error)return toast(error.message);
 }
 const done=await db.from("stock_orders").update({status:"received"}).eq("id",id);
 if(done.error)return toast(done.error.message);
 toast("Order received and stock updated");await refreshData();
}

const DEFAULT_TASKS=[
 ["Till readings","3PM X reading","Use the till key to select X, press 1, take a photo and send it as “Venue / Drinks - £_____”.","day","3pm"],
 ["Till readings","6PM X reading","Use the till key to select X, press 1, take a photo and send it as “Venue / Drinks - £_____”.","day","6pm"],
 ["Till readings","9PM X reading","Use the till key to select X, press 1, take a photo and send it as “Venue / Drinks - £_____”.","day","9pm"],
 ["Bar & stock","Top up cans and replace empty bottles","Top up cans and replace empty bottles.","all",""],
 ["Bar & stock","Stock fridges","Make sure fridges are fully stocked.","all",""],
 ["Bar & stock","Move empty kegs","Move empty kegs to the keg area. Do not leave them lined up around full kegs.","closing",""],
 ["Bar & stock","Clean tables and mop bar","Clean tables and mop the bar.","closing",""],
 ["Bar & stock","Drip mats","Put drip mats in the sink.","closing",""],
 ["Bar & stock","Check toilets","Check toilets are tidy. Remove belongings only in line with venue procedure and report anything found.","all",""],
 ["Dishwasher","Switch off wall switch","Switch OFF the wall switch next to the alarm.","closing",""],
 ["Dishwasher","Press CLEAN/DRAIN","Press CLEAN/DRAIN and listen for the machine draining.","closing",""],
 ["Dishwasher","Wait until drained","Wait until draining has completely finished.","closing",""],
 ["Dishwasher","Switch off after draining","Turn the wall switch OFF when draining has finished.","closing",""],
 ["Money & safe","Check float and sheet","Float is £600. Sheet is £160. Leave £100 in the till.","closing",""],
 ["Money & safe","Banking","Take banking to the bottom-left safe drawer.","closing",""],
 ["Money & safe","Secure float and till drawer","Use the key tub next to the till and put the float and till drawer in the safe.","closing",""],
 ["Money & safe","Secure extra money","Put extra money in the safe. If there is extra money, leave a note with DATE and AMOUNT.","closing",""],
 ["Money & safe","Safe left unlocked","Do NOT lock the safe. Follow the venue's authorised safe procedure.","closing",""],
 ["End of night","Z reading","Take the Z reading, press 1 and write the final amount on the end-of-night sheet. Do not send this as a 3/6/9 reading.","closing",""],
 ["Dojo readers","Check first card reader","Open the reader menu, book icon, use the authorised procedure and check the information.","closing",""],
 ["Dojo readers","Check second card reader","Repeat the check separately on the second reader. Report any issues in the night email.","closing",""],
 ["Night email","Send night email to Pubsupport","Attach the summary report and keg count. Include stock issues, maintenance issues and anything management needs to know.","closing",""],
 ["Lock up","Front main street shutter","Close the front main street top shutter first using the authorised keys and yellow tape procedure.","closing",""],
 ["Lock up","Back bins and bottle bins","Make sure bins and bottle bins are ready, then lock the back door.","closing",""],
 ["Lock up","Upstairs door","Lock the upstairs door.","closing",""],
 ["Lock up","Keys","Leave keys at the dishwasher as instructed.","closing",""],
 ["Lock up","Final exit and alarm","Leave via the side door, set the alarm, ensure everyone is out and leave by finish time.","closing",""],
 ["Final sign-off","Confirm till readings","Confirm the 3PM, 6PM and 9PM X readings were sent where applicable.","closing",""],
 ["Final sign-off","Confirm Z reading sheet","Confirm the Z reading amount is written on the end-of-night sheet.","closing",""],
 ["Final sign-off","Confirm money and safe","Confirm money has been handled correctly and the safe is left unlocked as instructed.","closing",""],
 ["Final sign-off","Confirm bar and fridges","Confirm cans, bottles and fridges are stocked and the bar is clean.","closing",""],
 ["Final sign-off","Confirm kegs and toilets","Confirm empty kegs are in the keg area and toilets have been checked.","closing",""],
 ["Final sign-off","Confirm dishwasher","Confirm the dishwasher has fully drained and the wall switch is off.","closing",""],
 ["Final sign-off","Confirm both Dojo readers","Confirm both card readers have been checked separately.","closing",""],
 ["Final sign-off","Confirm night email and reports","Confirm the night email, summary report and keg count have been sent.","closing",""],
 ["Final sign-off","Confirm bins, doors and alarm","Confirm bins, shutters, doors and alarm have been checked before leaving.","closing",""],
 ["Cellar & equipment","Record cellar temperature","Take the cellar temperature using the venue thermometer, record the reading in shift notes and tell the manager if it is outside the venue's required range.","opening",""],
 ["Cellar & equipment","Record fridge and freezer temperatures","Check the bar fridges and freezers, record readings in shift notes and report any out-of-range reading immediately.","opening",""],
 ["Cellar & equipment","Check cellar floor and access","Keep cellar walkways clear, dry and free from obstructions. Report leaks or hazards.","all",""],
 ["Cellar & equipment","Check keg connections and lines","Visually check for leaks, damaged lines or loose connections. Do not attempt gas repairs; report concerns to the manager.","all",""],
 ["Cellar & equipment","Check line-cleaning schedule","Confirm line cleaning is up to date against the venue schedule and report anything overdue.","closing",""],
 ["Safety & compliance","Check fire exits and routes","Make sure exits and escape routes are clear and accessible. Report any obstruction immediately.","opening",""],
 ["Safety & compliance","Check first-aid supplies","Check the first-aid kit is accessible and report missing or expired supplies to the manager.","opening",""],
 ["Safety & compliance","Check cleaning products","Make sure cleaning products are labelled and stored according to venue instructions. Report spills or missing labels.","all",""],
 ["Safety & compliance","Check incident and refusal records","Make sure any incidents or refusals during the shift are recorded using the venue's approved process.","closing",""],
 ["Safety & compliance","Check allergen information is available","Make sure current allergen information is accessible to the team. If unsure, do not guess; ask the manager.","all",""],

 ["Cleaning & hygiene","Sanitise bar work surfaces","Clean and sanitise bar work surfaces using the approved product and venue contact time instructions.","all",""],
 ["Cleaning & hygiene","Clean glasswasher and glass racks","Clean the glasswasher area and racks according to the equipment instructions. Report faults or poor wash results.","closing",""],
 ["Cleaning & hygiene","Sweep and mop floors","Keep floors clean and dry. Use warning signs where required and report damaged flooring or persistent spills.","closing",""],
 ["Cleaning & hygiene","Check toilets and wash areas","Clean and inspect toilets and wash areas, replenish supplies and report plumbing or hygiene issues.","all",""],
 ["Cleaning & hygiene","Empty and clean bins","Empty waste and recycling bins, replace liners and leave the waste area tidy.","closing",""],
 ["Cleaning & hygiene","Clean high-touch points","Clean frequently touched handles, switches and shared surfaces using approved products.","all",""],
 ["Cleaning & hygiene","Clean fridges and storage surfaces","Clean accessible fridge handles and storage surfaces as scheduled. Keep food and drink protected during cleaning.","closing",""],
 ["Cleaning & hygiene","Record missed cleaning tasks","Record any incomplete cleaning, supply shortages or hygiene concerns in the shift handover for follow-up.","closing",""]
];
async function ensureShift(){
 const {data,error}=await db.from("ops_shifts").select("*").eq("workspace_id",workspaceId).eq("shift_date",today()).eq("status","open").order("created_at",{ascending:false}).limit(1);
 if(error){console.error(error);currentShift=null;return}
 currentShift=data?.[0]||null;
}
async function renderOperations(){
 return `<div class="grid two">
 <div class="card"><div class="eyebrow">TODAY'S SHIFT</div><h2>${currentShift?"Shift in progress":"No open shift"}</h2><p class="muted small">${currentShift?`Started ${dateText(currentShift.opened_at)} · ${esc(currentShift.shift_type)} shift`:"Choose the shift stage before opening the checklist."}</p>${currentShift?'<button class="primary" onclick="openShift()">Open checklist</button>':'<label>Shift stage</label><select id="shiftTypeSelect"><option value="opening">Opening</option><option value="day">Day</option><option value="closing" selected>Closing</option></select><button class="primary" onclick="openShift()">Start shift</button>'}</div>
 <div class="card"><div class="eyebrow">SHIFT RECORD</div><h2>Daily operations</h2><p class="muted small">Task completion, timestamps, handovers and closing checks.</p><button onclick="go('handover')">View handovers →</button></div></div>
 <div id="operationsContent" style="margin-top:20px"></div>`;
}
async function openShift(){
 if(currentShift)return loadOperationsUI();
 const {data,error}=await db.from("ops_shifts").insert({workspace_id:workspaceId,shift_date:today(),shift_type:$("shiftTypeSelect")?.value||"closing",status:"open",opened_by:user.id}).select().single();
 if(error)return toast(error.message);
 currentShift=data;await recordAudit("shift_started","shift",data.id,{shift_date:data.shift_date,shift_type:data.shift_type});await seedTasks();await loadOperationsUI();
}
async function seedTasks(){
 if(!isManager())return;
 const {data:existing,error}=await db.from("ops_tasks").select("task_key").eq("workspace_id",workspaceId);
 if(error)return toast(error.message);
 const keys=new Set((existing||[]).map(x=>x.task_key));
 const rows=DEFAULT_TASKS.map((t,i)=>({t,i})).filter(x=>!keys.has("chapmans_v2_"+x.i)).map(({t,i})=>({workspace_id:workspaceId,task_key:"chapmans_v2_"+i,section:t[0],title:t[1],instructions:t[2],shift_type:t[3],timing_key:t[4],sort_order:100+i,required:true,active:true}));
 if(rows.length){const {error:e}=await db.from("ops_tasks").insert(rows);if(e)toast("Could not add checklist templates: "+e.message)}
}
async function loadOperationsUI(){
 const root=$("operationsContent");if(!root||!currentShift)return;
 await seedTasks();
 const [a,b]=await Promise.all([
  db.from("ops_tasks").select("*").eq("workspace_id",workspaceId).eq("active",true).order("sort_order"),
  db.from("ops_task_checks").select("*").eq("shift_id",currentShift.id)
 ]);
 if(a.error||b.error){root.innerHTML=`<div class="notice error">${esc(a.error?.message||b.error?.message)}</div>`;return}
 tasks=(a.data||[]).filter(t=>t.shift_type==="all"||t.shift_type===currentShift.shift_type);taskChecks=b.data||[];
 const done=taskChecks.filter(c=>c.completed).length,pct=tasks.length?Math.round(done/tasks.length*100):0;
 const sections=[...new Set(tasks.map(t=>t.section))];
 root.innerHTML=`<div class="card"><div class="section-head"><h2>Shift checklist</h2><span class="pill">${done}/${tasks.length} completed</span></div>
 <div class="progress"><span style="width:${pct}%"></span></div><div class="muted small">${pct}% complete · Tasks save as they are ticked.</div>
 ${sections.map(section=>`<div class="section-head"><h3>${esc(section)}</h3></div>${tasks.filter(t=>t.section===section).map(t=>{
  const c=taskChecks.find(x=>x.task_id===t.id);
  return `<div class="check-row"><input type="checkbox" ${c?.completed?"checked":""} onchange="toggleTask('${t.id}',this.checked)"><label><strong>${esc(t.title)}</strong><small>${esc(t.instructions||"")}</small>${c?.completed?`<small>Completed ${dateText(c.completed_at)}</small>`:""}</label>${isManager()?`<button onclick="editTask('${t.id}')">Edit</button>`:""}</div>`;
 }).join("")}`).join("")}
 <label>Shift notes</label><textarea id="shiftNotes" placeholder="Anything the next shift or management needs to know...">${esc(currentShift.notes||"")}</textarea>
 <button onclick="saveShiftNotes()">Save notes</button><button class="success" style="float:right" onclick="completeShift()">Complete shift</button>
 </div>`;
}
function editTask(id){
 if(!isManager())return;
 const t=tasks.find(x=>x.id===id);if(!t)return;
 $("modalRoot").innerHTML=`<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal"><div class="modal-head"><h2>Edit checklist task</h2><button onclick="closeModal()">✕</button></div>
 <label>Section</label><input id="editSection" value="${esc(t.section)}"><label>Task title</label><input id="editTitle" value="${esc(t.title)}"><label>Instructions</label><textarea id="editInstructions">${esc(t.instructions||"")}</textarea>
 <label>Shift stage</label><select id="editStage"><option value="opening" ${t.shift_type==="opening"?"selected":""}>Opening</option><option value="day" ${t.shift_type==="day"?"selected":""}>Day</option><option value="all" ${t.shift_type==="all"?"selected":""}>Throughout shift</option><option value="closing" ${t.shift_type==="closing"?"selected":""}>Closing</option></select>
 <label>Required</label><select id="editRequired"><option value="true" ${t.required?"selected":""}>Required</option><option value="false" ${!t.required?"selected":""}>Optional</option></select>
 <label>Active</label><select id="editActive"><option value="true" ${t.active?"selected":""}>Active</option><option value="false" ${!t.active?"selected":""}>Inactive</option></select>
 <button class="primary" style="width:100%;margin-top:15px" onclick="saveTask('${id}')">Save task</button></div></div>`;
}
async function saveTask(id){
 const {error}=await db.from("ops_tasks").update({section:$("editSection").value.trim(),title:$("editTitle").value.trim(),instructions:$("editInstructions").value,shift_type:$("editStage").value,required:$("editRequired").value==="true",active:$("editActive").value==="true"}).eq("id",id);
 if(error)return toast(error.message);
 await recordAudit("checklist_task_updated","checklist_task",id,{section:$("editSection").value.trim(),title:$("editTitle").value.trim(),shift_type:$("editStage").value});
 closeModal();await loadOperationsUI();toast("Checklist task updated");
}
async function toggleTask(taskId,checked){
 const existing=taskChecks.find(c=>c.task_id===taskId);let result;
 if(existing)result=await db.from("ops_task_checks").update({completed:checked,completed_by:checked?user.id:null,completed_at:checked?new Date().toISOString():null}).eq("id",existing.id);
 else result=await db.from("ops_task_checks").insert({workspace_id:workspaceId,shift_id:currentShift.id,task_id:taskId,completed:checked,completed_by:checked?user.id:null,completed_at:checked?new Date().toISOString():null});
 if(result.error)return toast(result.error.message);await loadOperationsUI();
}
async function saveShiftNotes(){
 const {error}=await db.from("ops_shifts").update({notes:$("shiftNotes").value}).eq("id",currentShift.id);
 if(error)return toast(error.message);
 await recordAudit("shift_notes_updated","shift",currentShift.id,{});
 toast("Shift notes saved");
}
async function completeShift(){
 const incomplete=tasks.filter(t=>t.required&&!taskChecks.some(c=>c.task_id===t.id&&c.completed));
 if(incomplete.length&&!confirm(`${incomplete.length} required tasks are not ticked. Complete the shift anyway?`))return;
 if(!confirm("Close this shift?"))return;
 const {error}=await db.from("ops_shifts").update({status:"completed",closed_by:user.id,closed_at:new Date().toISOString(),notes:$("shiftNotes").value}).eq("id",currentShift.id);
 if(error)return toast(error.message);
 await recordAudit("shift_completed","shift",currentShift.id,{shift_date:currentShift.shift_date});
 currentShift=null;toast("Shift completed");await renderPage();
}

/* ADMIN: SECURE EDGE FUNCTION CALLS */
async function adminAction(body){
 if(!isAdmin())throw new Error("Administrator access required.");
 const {data,error}=await db.functions.invoke("admin-users",{body:{...body,workspace_id:workspaceId}});
 if(error)throw new Error(error.message||"Admin request failed.");
 if(data?.error)throw new Error(data.error);
 if(!data?.success)throw new Error("The request could not be completed.");
 return data;
}
function openInvite(){
 if(!isAdmin())return;
 $("modalRoot").innerHTML=`<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal">
 <div class="modal-head"><h2>Invite a team member</h2><button onclick="closeModal()">✕</button></div>
 <p class="muted small">The new member receives an email invitation to set their password.</p>
 <label>Email address</label><input id="inviteEmail" type="email" placeholder="staff@example.com">
 <label>Username</label><input id="inviteUsername" placeholder="e.g. alex" maxlength="24">
 <label>Role</label><select id="inviteRole"><option value="staff">Staff</option><option value="manager">Manager</option>${isOwner()?'<option value="admin">Admin</option><option value="owner">Owner</option>':""}</select>
 <button class="primary" style="width:100%;margin-top:16px" onclick="sendInvite()">Send invitation</button>
 </div></div>`;
}
async function sendInvite(){
 const email=$("inviteEmail").value.trim(),username=$("inviteUsername").value.trim().toLowerCase(),role=$("inviteRole").value;
 if(!email)return toast("Enter an email address.");
 if(!/^[a-z0-9._-]{3,24}$/.test(username))return toast("Username must be 3–24 characters and use letters, numbers, dots, hyphens or underscores.");
 try{
  const result=await adminAction({action:"invite",email,username,role});
  closeModal();toast(result.message||"Invitation sent.");await go("team");
 }catch(e){toast(e.message)}
}
async function changeUsername(userId,current){
 const value=prompt("Enter the new username:",current||"");
 if(value===null)return;
 const username=value.trim().toLowerCase();
 if(!/^[a-z0-9._-]{3,24}$/.test(username))return toast("Username must be 3–24 characters.");
 try{const result=await adminAction({action:"set_username",user_id:userId,username});toast(result.message||"Username updated.");await go("team")}
 catch(e){toast(e.message)}
}
async function changeRole(userId,role){
 if(!confirm("Change this team member's role to "+role+"?"))return;
 try{const result=await adminAction({action:"update_role",user_id:userId,role});toast(result.message||"Role updated.");await go("team")}
 catch(e){toast(e.message)}
}
async function renderTeam(){
 let result;
 try{result=await adminAction({action:"list"});}
 catch(error){return `<div class="notice error">${esc(error.message||"Could not load the team.")}</div>`;}
 members=result.members||[];
 const usernames=new Map((result.usernames||[]).map(x=>[x.user_id,x.username]));
 return `<div class="section-head"><h2>Team management</h2><button class="primary" onclick="openInvite()">+ Invite user</button></div>
 <div class="notice">Invite team members directly. They receive an email invitation to set their password and sign in with their username.</div>
 <div class="section-head"><h2>Current team</h2><span class="pill">${members.length} members</span></div>
 <div class="card">${members.map(m=>{
  const name=usernames.get(m.user_id)||"Not assigned";
  const canChange=m.role!=="owner"&&m.user_id!==user.id&&(isOwner()||m.role!=="admin");
  return `<div class="check-row"><div style="flex:1;min-width:130px"><strong>${esc(m.email||m.user_id)}</strong><small>Username: ${esc(name)} · Member since ${dateText(m.created_at)}</small></div><span class="pill ${m.role==="owner"?"gold":""}">${esc(m.role)}</span>
  <div class="actions">${m.role!=="owner"?`<button onclick="changeUsername('${m.user_id}','${esc(name==="Not assigned"?"":name)}')">Username</button>`:""}
  ${canChange?`<select style="width:110px" onchange="changeRole('${m.user_id}',this.value)"><option value="">Change role</option><option value="staff">Staff</option><option value="manager">Manager</option>${isOwner()?'<option value="admin">Admin</option><option value="owner">Owner</option>':""}</select>`:""}</div></div>`;
 }).join("")}</div>
 <div class="notice warning" style="margin-top:15px">Only the Owner can appoint or change an Admin or Owner. Never share passwords between staff accounts.</div>`;
}
async function reviewSignup(requestId,action){
 toast("Public access requests are disabled. Ask your manager for an invitation.");
}
async function renderSettings(){
 return `<div class="grid two"><div class="card"><div class="eyebrow">WORKSPACE</div><h2>${esc(workspaceName)}</h2><p class="muted small">BAR STOCK AI venue workspace</p><p class="small">Workspace ID: ${esc(workspaceId)}</p></div>
 <div class="card"><div class="eyebrow">ACCOUNT</div><h2>${esc(user.email)}</h2><p class="muted small">Role: ${esc(userRole)}</p><button onclick="showRecovery()">Password recovery</button></div></div>
 <div class="section-head"><h2>Security reminders</h2></div><div class="notice warning">Never store alarm codes, safe combinations, till access codes or payment terminal security codes in this website. Never expose a Supabase service-role key in this file.</div>
 <div class="section-head"><h2>Authentication</h2></div><div class="card"><p class="muted small">Username login is provided by the username-login Edge Function. Self-registration is disabled. Staff must be invited by a workspace owner or admin.</p><button onclick="signOut()">Sign out</button></div>`;
}

 const sidebar=$("sidebar"),button=document.querySelector(".mobile-menu");
 const open=sidebar.classList.toggle("open");
 button?.setAttribute("aria-expanded",String(open));
 button?.setAttribute("aria-label",open?"Close navigation menu":"Open navigation menu");
}
// Keep disclosure labels accessible while allowing native <details> toggling.
document.addEventListener("toggle",event=>{
 if(event.target.matches?.("#sidebar .nav-group")){
  event.target.querySelector(":scope > summary")?.setAttribute("aria-expanded",String(event.target.open));
 }
},true);
document.querySelectorAll("#sidebar .nav-group>summary").forEach(summary=>{
 summary.setAttribute("aria-expanded",String(summary.parentElement.open));
});
function closeMenu(){
 $("sidebar").classList.remove("open");
 const button=document.querySelector(".mobile-menu");
 button?.setAttribute("aria-expanded","false");
 button?.setAttribute("aria-label","Open navigation menu");
}
document.addEventListener("click",event=>{
 const sidebar=$("sidebar");
 if(sidebar?.classList.contains("open")&&!sidebar.contains(event.target)&&!event.target.closest(".mobile-menu"))closeMenu();
});
document.addEventListener("keydown",event=>{if(event.key==="Escape")closeMenu();});
function closeModal(){$("modalRoot").innerHTML=""}

async function signIn(){
 const username=$("authUsername").value.trim().toLowerCase();
 const password=$("authPassword").value;
 if(!username||!password)return message("Enter your username and password.","error");
 const {data,error}=await db.functions.invoke("username-login",{body:{username,password}});
 if(error)return message(error.message||"Login failed.","error");
 if(!data?.session)return message(data?.error||"Login failed. Check your details.","error");
 const {data:sessionData,error:setError}=await db.auth.setSession({
  access_token:data.session.access_token,
  refresh_token:data.session.refresh_token
 });
 if(setError)return message(setError.message,"error");
 await startApp(sessionData.user);
}
async function signUp(){
 message("Public self-registration is disabled. Ask your manager for an invitation.","error");
}
async function resetPassword(){
 const email=$("recoveryEmail").value.trim();
 if(!email)return message("Enter your account email address.","error");
 const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname+"?setup_password=1"});
 message(error?error.message:"Password reset email sent. Open the link to choose a new password.");
}
function showPasswordSetup(inviteUsername=""){
 $("app").classList.add("hidden");$("auth").classList.remove("hidden");
 $("loginFields").classList.add("hidden");$("signupFields").classList.add("hidden");$("recoveryFields").classList.add("hidden");
 $("passwordSetupFields").classList.remove("hidden");
 message((inviteUsername ? "Your username is "+inviteUsername+". " : "")+"Choose a password to finish activating your account.");
}
async function savePassword(){
 const password=$("newAccountPassword").value;
 const confirmPassword=$("confirmAccountPassword").value;
 if(password.length<8)return message("Use a password with at least 8 characters.","error");
 if(password!==confirmPassword)return message("The passwords do not match.","error");
 const {error}=await db.auth.updateUser({password});
 if(error)return message(error.message,"error");
 $("newAccountPassword").value="";$("confirmAccountPassword").value="";
 passwordSetupRequired=false;
 message("Password saved. Loading your workspace…");
 await startApp(user);
}
async function signOut(){
 await db.auth.signOut();user=null;workspaceId=null;organisationId=null;organisationRole=null;organisationOnlyMode=false;passwordSetupRequired=false;updateOrganisationNav();currentShift=null;
 $("app").classList.add("hidden");$("auth").classList.remove("hidden");showLogin();
}
async function startApp(u){
 if(!u)return;
 user=u;
 const inviteParams=new URLSearchParams(location.search);
 const ownerInviteToken=inviteParams.get("owner_invite");
 const inviteToken=inviteParams.get("invite");
 const inviteUsername=inviteParams.get("username");
 const authHashParams=new URLSearchParams(location.hash.replace(/^#/,""));
 if(inviteParams.get("setup_password")==="1"||authHashParams.get("type")==="recovery")passwordSetupRequired=true;
 if(ownerInviteToken||inviteToken||passwordSetupRequired)history.replaceState({},document.title,location.pathname);
 let invitationFailed=false;
 if(ownerInviteToken){
  const {data:ownerInviteData,error:ownerInviteError}=await db.functions.invoke("organisation-access",{body:{action:"accept_platform_invitation",token:ownerInviteToken}});
  if(ownerInviteError||ownerInviteData?.error){message(ownerInviteData?.error||ownerInviteError.message||"Customer invitation could not be accepted.","error");invitationFailed=true;}
  else message((inviteUsername ? "Your username is "+inviteUsername+". " : "")+"Your organisation and first venue are ready.");
 }else if(inviteToken){
  const {data:inviteData,error:inviteError}=await db.functions.invoke("organisation-access",{body:{action:"accept_invitation",token:inviteToken}});
  if(inviteError||inviteData?.error){message(inviteData?.error||inviteError.message||"Invitation could not be accepted.","error");invitationFailed=true;}
  else message((inviteUsername ? "Your username is "+inviteUsername+". " : "")+"Invitation accepted.");
 }
 if(invitationFailed){
  passwordSetupRequired=false;$("app").classList.add("hidden");$("auth").classList.remove("hidden");
  $("loginFields").classList.remove("hidden");$("passwordSetupFields").classList.add("hidden");return;
 }
 if(passwordSetupRequired){showPasswordSetup(inviteUsername||"");return;}
 const {data:membershipRows,error}=await db.from("workspace_members").select("workspace_id,role,email").eq("user_id",u.id);
 if(error){$("app").classList.add("hidden");$("auth").classList.remove("hidden");return message("Could not verify workspace access: "+error.message,"error")}
 if(!membershipRows?.length){
  const {data:orgRows}=await db.from("organisation_members").select("organisation_id,role,status").eq("user_id",u.id).eq("status","active");
  if(orgRows?.length){
   const orgMember=orgRows[0];
   const {data:org}=await db.from("organisations").select("id,name").eq("id",orgMember.organisation_id).maybeSingle();
   if(org){
    organisationId=org.id;organisationRole=orgMember.role;organisationOnlyMode=true;updateOrganisationNav();workspaceId=null;workspaceMemberships=[];workspaceName=org.name;userRole="staff";
    $("workspaceName").textContent=org.name;$("workspaceEyebrowName").textContent=org.name.toUpperCase();$("workspaceFooter").textContent=org.name;
    $("workspaceSwitcher").classList.add("hidden");document.querySelector(".global-search-trigger")?.classList.add("hidden");
    $("auth").classList.add("hidden");$("app").classList.remove("hidden");
    $("userMini").textContent=(user.email||"")+"\nORGANISATION "+organisationRole.toUpperCase();
    $("roleBadge").textContent="ORG "+organisationRole.toUpperCase();
    document.querySelectorAll(".nav button[data-page]").forEach(b=>{if(b.dataset.page!=="organisation")b.classList.add("org-mode-hidden")});
    document.querySelectorAll(".organisation-admin").forEach(e=>e.classList.remove("hidden"));updateAdminNavGroup();
    await go("organisation");return;
   }
  }
  workspaceId=null;workspaceMemberships=[];$("app").classList.add("hidden");$("auth").classList.remove("hidden");
  $("loginFields").classList.add("hidden");$("signupFields").classList.add("hidden");$("recoveryFields").classList.add("hidden");
  $("authMessage").innerHTML=`<div class="notice warning"><strong>Venue access required</strong><br>Your account is not linked to a venue yet. Enter the join code supplied by your organisation owner or accept a venue invitation.</div>
   <label for="joinCodeInput" style="display:block;margin-top:14px">Venue join code</label><input id="joinCodeInput" autocomplete="one-time-code" placeholder="BS-XXXXX-XXXXX">
   <button class="primary" style="width:100%;margin-top:10px" onclick="organisationModule.requestJoin()">Use join code</button>
   <button style="width:100%;margin-top:10px" onclick="checkAccess()">Check access again</button><button style="width:100%;margin-top:8px" onclick="signOut()">Sign out</button>`;
  return;
 }
 const ids=[...new Set(membershipRows.map(m=>m.workspace_id))];
 const {data:workspaces,error:workspaceError}=await db.from("workspaces").select("id,name,organisation_id").in("id",ids);
 if(workspaceError||!workspaces?.length){$("app").classList.add("hidden");$("auth").classList.remove("hidden");return message("Could not load your venue access. Please try again.","error")}
 const names=new Map(workspaces.map(w=>[w.id,w]));
 workspaceMemberships=membershipRows.filter(m=>names.has(m.workspace_id)).map(m=>({...m,name:names.get(m.workspace_id).name||"Venue",organisation_id:names.get(m.workspace_id).organisation_id}));
 if(!workspaceMemberships.length){$("app").classList.add("hidden");$("auth").classList.remove("hidden");return message("Your venue access could not be matched. Please contact an administrator.","error")}
 const saved=localStorage.getItem("barstock.workspace."+u.id);
 const selected=workspaceMemberships.find(m=>m.workspace_id===saved)||workspaceMemberships[0];
 await activateWorkspace(selected.workspace_id);
}
async function activateWorkspace(id){
 const membership=workspaceMemberships.find(m=>m.workspace_id===id);
 if(!membership)return toast("You do not have access to that venue.");
 workspaceId=membership.workspace_id;userRole=membership.role;workspaceName=membership.name;organisationId=membership.organisation_id;organisationOnlyMode=false;
 const {data:orgMembership}=await db.from("organisation_members").select("role,status").eq("organisation_id",organisationId).eq("user_id",user.id).eq("status","active").maybeSingle();
 organisationRole=orgMembership?.role||null;updateOrganisationNav();
 document.querySelectorAll(".org-mode-hidden").forEach(e=>e.classList.remove("org-mode-hidden"));document.querySelector(".global-search-trigger")?.classList.remove("hidden");
 localStorage.setItem("barstock.workspace."+user.id,workspaceId);
 $("workspaceName").textContent=workspaceName;
 $("workspaceEyebrowName").textContent=workspaceName.toUpperCase();
 $("workspaceFooter").textContent=workspaceName;
 const selector=$("workspaceSwitcher");
 selector.innerHTML=workspaceMemberships.map(m=>`<option value="${esc(m.workspace_id)}">${esc(m.name)}</option>`).join("");
 selector.value=workspaceId;
 selector.classList.toggle("hidden",workspaceMemberships.length<2);
 $("auth").classList.add("hidden");$("app").classList.remove("hidden");
 $("userMini").textContent=(user.email||"")+"\n"+userRole.toUpperCase();
 $("roleBadge").textContent=userRole.toUpperCase();
 document.querySelectorAll(".admin-only").forEach(e=>e.classList.toggle("hidden",!isAdmin()));
 document.querySelectorAll(".manager-only").forEach(e=>e.classList.toggle("hidden",!isManager()));
 document.querySelectorAll(".audit-access").forEach(e=>e.classList.toggle("hidden",!(isAdmin()||userRole==="manager")));
 document.querySelectorAll(".organisation-admin").forEach(e=>e.classList.toggle("hidden",!["owner","admin"].includes(organisationRole||"")));updateAdminNavGroup();
 await loadData();await ensureShift();await go("dashboard");
}
async function switchWorkspace(id){
 if(!id||id===workspaceId)return;
 if(!workspaceMemberships.some(m=>m.workspace_id===id))return toast("You do not have access to that venue.");
 await activateWorkspace(id);
 toast("Venue switched");
}
async function checkAccess(){const {data}=await db.auth.getSession();if(data.session)await startApp(data.session.user)}
let authStarting=false;
db.auth.onAuthStateChange((event,session)=>{
 if(event==="PASSWORD_RECOVERY"&&session?.user){user=session.user;passwordSetupRequired=true;showPasswordSetup();}
 if(event==="SIGNED_IN"&&session?.user&&!workspaceId&&!authStarting){
  authStarting=true;setTimeout(()=>startApp(session.user).finally(()=>authStarting=false),0);
 }
});
(async()=>{const {data}=await db.auth.getSession();if(data.session)await startApp(data.session.user)})();

async function loadData(){
 const r=await Promise.all([
  db.from("products").select("*").eq("workspace_id",workspaceId).eq("active",true).order("sort_order"),
  db.from("stock_levels").select("*").eq("workspace_id",workspaceId),
  db.from("stock_movements").select("*").eq("workspace_id",workspaceId).order("created_at",{ascending:false}).limit(150),
  db.from("stock_orders").select("*,stock_order_items(*),supplier:suppliers(name)").eq("workspace_id",workspaceId).order("created_at",{ascending:false}).limit(100)
 ]);
 for(const x of r)if(x.error)console.error(x.error);
 products=r[0].data||[];levels=r[1].data||[];movements=r[2].data||[];orders=r[3].data||[];
}
async function refreshData(){if(!workspaceId)return go("organisation");await loadData();await renderPage();toast("Data refreshed")}

let globalSearchSequence=0;
function openGlobalSearch(){
 $("modalRoot").innerHTML=`<div class="modal-backdrop" onclick="if(event.target===this)closeModal()"><section class="modal-card global-search-modal" role="dialog" aria-modal="true" aria-labelledby="globalSearchTitle"><div class="section-head"><div><div class="eyebrow">BAR STOCK AI</div><h2 id="globalSearchTitle">Search workspace</h2></div><button class="icon-btn" onclick="closeModal()" aria-label="Close search"><i class="bi bi-x-lg"></i></button></div><input id="globalSearchInput" type="search" autocomplete="off" placeholder="Search products, suppliers, handovers, maintenance..." onkeydown="if(event.key==='Enter')runGlobalSearch()"><div class="muted small" style="margin:9px 0 14px">Search only checks records you are authorised to access in this venue.</div><div id="globalSearchResults"><div class="empty">Enter at least two characters to search.</div></div></section></div>`;
 setTimeout(()=>$("globalSearchInput")?.focus(),30);
}
async function runGlobalSearch(){
 const input=$("globalSearchInput"),host=$("globalSearchResults");
 const q=(input?.value||"").trim();
 if(q.length<2){host.innerHTML='<div class="empty">Enter at least two characters to search.</div>';return}
 const seq=++globalSearchSequence;
 host.innerHTML='<div class="empty"><span class="spinner-border spinner-border-sm" role="status"></span> Searching this venue...</div>';
 const pattern="%"+q+"%";
 const jobs=[
  ["Products","inventory","bi-box-seam",db.from("products").select("id,name,category").eq("workspace_id",workspaceId).eq("active",true).ilike("name",pattern).limit(6)],
  ["Suppliers","suppliers","bi-truck",db.from("suppliers").select("id,name,contact_name").eq("workspace_id",workspaceId).ilike("name",pattern).limit(5)],
  ["Handovers","handover","bi-journal-text",db.from("ops_handover_notes").select("id,title,note,status").eq("workspace_id",workspaceId).ilike("title",pattern).limit(5)],
  ["Maintenance","maintenance","bi-tools",db.from("ops_maintenance").select("id,title,location,status").eq("workspace_id",workspaceId).ilike("title",pattern).limit(5)],
  ["Events","events","bi-calendar-event",db.from("ops_events").select("id,title,event_type,starts_at").eq("workspace_id",workspaceId).ilike("title",pattern).limit(5)]
 ];
 const results=await Promise.all(jobs.map(async ([label,page,icon,query])=>({label,page,icon,...await query})));
 if(seq!==globalSearchSequence||!$("globalSearchResults"))return;
 const errors=results.filter(x=>x.error);
 const found=results.flatMap(group=>(group.data||[]).map(item=>({group,...item})));
 const rows=found.map(item=>{
  const detail=item.group.label==="Products"?item.category||"Product":item.group.label==="Suppliers"?item.contact_name||"Supplier":item.group.label==="Handovers"?item.note||item.status||"Handover":item.group.label==="Maintenance"?item.location||item.status||"Maintenance":item.event_type||dateText(item.starts_at);
  return `<button class="global-search-result" onclick="closeModal();go('${item.group.page}')"><span class="search-result-icon"><i class="bi ${item.group.icon}"></i></span><span class="search-result-copy"><strong>${esc(item.name||item.title)}</strong><small>${esc(item.group.label)} · ${esc(detail)}</small></span><i class="bi bi-arrow-up-right"></i></button>`;
 }).join("");
 host.innerHTML=(errors.length?'<div class="notice warning">Some record types could not be searched. Check your access and try again.</div>':"")+(rows||'<div class="empty">No matching records found in this venue.</div>');
}

function stockFor(id){return Number(levels.find(x=>x.product_id===id)?.quantity||0)}
function productName(id){return products.find(p=>p.id===id)?.name||"Unknown product"}
function levelStatus(p){return stockFor(p.id)<=Number(p.reorder_level??p.par_level??0)?"Low stock":"In stock"}

const pageNames={dashboard:"Dashboard",inventory:"Inventory",stocktake:"Stocktake",movements:"Stock movements",suppliers:"Suppliers",orders:"Create order",history:"Order history",operations:"Shift checklist",reports:"Operations reports",handover:"Handover notes",maintenance:"Maintenance",team:"Staff & approvals",settings:"Settings",organisation:"Organisation",events:"Events & functions",cellar:"Cellar & equipment",compliance:"Safety & compliance",cleaning:"Cleaning & hygiene",audit:"Activity history",pricing:"Product pricing",sales:"Till sales import","stock-value":"Stock value & GP"};
async function go(page){
 if(["team","settings","audit"].includes(page)&&!isAdmin())return toast("Administrator access required");
 if(page==="organisation"&&!isAdmin()&&!["owner","admin"].includes(organisationRole||""))return toast("Organisation owner/admin access required.");
 if(["pricing","sales","stock-value"].includes(page)&&!isManager())return toast("Manager access required");
 currentPage=page;document.querySelectorAll(".nav-group").forEach(group=>{if(group.querySelector(`[data-page="${page}"]`))group.open=true;});closeMenu();
 document.querySelectorAll("[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
 $("pageTitle").textContent=pageNames[page]||"Dashboard";
 $("todayLabel").textContent=new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
 await renderPage();
}
async function renderPage(){
 const renderId=++pageRenderToken;
 const page=currentPage;
 const host=$("pageContent");
 const pages={dashboard:renderDashboard,inventory:renderInventory,stocktake:renderStocktake,movements:renderMovements,suppliers:renderSuppliers,orders:renderOrders,history:renderHistory,operations:renderOperations,reports:renderReports,handover:renderHandover,maintenance:renderMaintenance,events:renderEvents,cellar:renderCellar,compliance:renderCompliance,cleaning:renderCleaning,audit:renderAuditLog,team:renderTeam,settings:renderSettings,organisation:()=>organisationModule.render(),pricing:renderPricing,sales:renderSalesImport,"stock-value":renderStockValueReport};
 host.setAttribute("aria-busy","true");
 host.classList.add("page-render-loading");
 try{
  const view=await (pages[page]||renderDashboard)();
  if(renderId!==pageRenderToken)return;
  host.innerHTML=typeof view==="string"?view:"";
  if(page==="operations")await loadOperationsUI();
  if(renderId!==pageRenderToken)return;
  if(page==="reports")await loadOperationsReports();
  if(renderId!==pageRenderToken)return;
  if(page==="pricing")await drawPricingRows();
  if(renderId!==pageRenderToken)return;
  if(page==="stock-value")await loadStockValueReport();
 }catch(error){
  console.error("Page render failed:",page,error);
  if(renderId===pageRenderToken){
   host.innerHTML='<section class="card page-error-state"><div class="eyebrow">WORKSPACE ERROR</div><h2>This page could not be loaded</h2><p class="muted">Your saved venue data has not been changed. Check your connection and try again.</p><button class="primary" onclick="go(\''+page+'\')">Try again</button></section>';
  }
 }finally{
  if(renderId===pageRenderToken){
   host.setAttribute("aria-busy","false");
   host.classList.remove("page-render-loading");
  }
 }
}
async function renderDashboard(){
 const low=products.filter(p=>stockFor(p.id)<=Number(p.reorder_level??p.par_level??0));
 const pending=orders.filter(o=>["draft","submitted"].includes(o.status));
 const recent=movements.slice(0,6),now=new Date().toISOString();
 const results=await Promise.all([
  db.from("ops_events").select("id,title,starts_at,event_type,expected_busy_level",{count:"exact"}).eq("workspace_id",workspaceId).gte("starts_at",now).order("starts_at",{ascending:true}).limit(5),
  db.from("ops_handover_notes").select("id,title,priority,status",{count:"exact"}).eq("workspace_id",workspaceId).neq("status","resolved").order("created_at",{ascending:false}).limit(5),
  db.from("ops_maintenance").select("id,title,location,priority,status",{count:"exact"}).eq("workspace_id",workspaceId).neq("status","completed").order("created_at",{ascending:false}).limit(5),
  currentShift?db.from("ops_tasks").select("id,shift_type,required").eq("workspace_id",workspaceId).eq("active",true):Promise.resolve({data:[]}),
  currentShift?db.from("ops_task_checks").select("task_id,completed").eq("shift_id",currentShift.id):Promise.resolve({data:[]}),
  db.from("stocktakes").select("id,type,area_id,status,started_at,completed_at").eq("workspace_id",workspaceId).in("status",["in_progress","submitted"]).order("started_at",{ascending:false}).limit(1),
  db.from("stocktakes").select("id,type,area_id,status,started_at,completed_at").eq("workspace_id",workspaceId).eq("status","completed").order("completed_at",{ascending:false}).limit(1)
 ]);
 const [eventResult,handoverResult,maintenanceResult,shiftTaskResult,shiftCheckResult,stocktakeResult,lastCompletedResult]=results;
 const events=eventResult.data||[],handovers=handoverResult.data||[],maintenance=maintenanceResult.data||[];
 const shiftTasks=(shiftTaskResult.data||[]).filter(t=>currentShift&&t.required&&(t.shift_type==="all"||t.shift_type===currentShift.shift_type));
 const shiftDone=shiftTasks.filter(t=>(shiftCheckResult.data||[]).some(c=>c.task_id===t.id&&c.completed)).length;
 const shiftPercent=shiftTasks.length?Math.round(shiftDone/shiftTasks.length*100):0;
 const activeStocktake=(stocktakeResult.data||[])[0]||null;
 const lastCompleted=(lastCompletedResult.data||[])[0]||null;
 let stocktakeCounts=[],stocktakeError=null;
 if(activeStocktake){const countResult=await db.from("stocktake_counts").select("counted_at").eq("stocktake_id",activeStocktake.id);stocktakeCounts=countResult.data||[];stocktakeError=countResult.error||null;}
 const stocktakeDone=stocktakeCounts.filter(c=>c.counted_at).length;
 const stocktakePercent=stocktakeCounts.length?Math.round(stocktakeDone/stocktakeCounts.length*100):0;
 const opsErrors=[eventResult.error,handoverResult.error,maintenanceResult.error,shiftTaskResult.error,shiftCheckResult.error,stocktakeResult.error,lastCompletedResult.error,stocktakeError].filter(Boolean);
 const eventRows=events.map(e=>'<div class="dashboard-list-row"><span class="dashboard-row-icon violet"><i class="bi bi-calendar-event"></i></span><div class="dashboard-row-copy"><strong>'+esc(e.title)+'</strong><small>'+dateText(e.starts_at)+' · '+esc(String(e.event_type||"event").replaceAll("_"," "))+'</small></div><span class="pill">'+esc(String(e.expected_busy_level||"normal").replaceAll("_"," "))+'</span></div>').join("");
 const handoverRows=handovers.map(n=>'<div class="dashboard-list-row"><span class="dashboard-row-icon blue"><i class="bi bi-journal-text"></i></span><div class="dashboard-row-copy"><strong>'+esc(n.title)+'</strong><small>'+esc(n.priority||"normal")+' priority · '+esc(String(n.status||"open").replaceAll("_"," "))+'</small></div><button class="dashboard-row-action" onclick="go(\'handover\')">Open</button></div>').join("");
 const maintenanceRows=maintenance.map(n=>'<div class="dashboard-list-row"><span class="dashboard-row-icon orange"><i class="bi bi-tools"></i></span><div class="dashboard-row-copy"><strong>'+esc(n.title)+'</strong><small>'+esc(n.location||"No location")+' · '+esc(n.priority||"normal")+' priority</small></div><span class="pill '+(n.priority==="urgent"||n.priority==="high"?"red":"")+'">'+esc(String(n.status||"reported").replaceAll("_"," "))+'</span></div>').join("");
 const lowRows=low.slice(0,6).map(p=>'<div class="dashboard-list-row"><span class="dashboard-row-icon orange"><i class="bi bi-exclamation-triangle"></i></span><div class="dashboard-row-copy"><strong>'+esc(p.name)+'</strong><small>'+esc(p.category||"Uncategorised")+' · Reorder at '+Number(p.reorder_level??p.par_level??0)+'</small></div><span class="dashboard-stock-qty">'+stockFor(p.id)+' left</span></div>').join("");
 const movementRows=recent.map(m=>'<div class="dashboard-list-row"><span class="dashboard-row-icon violet"><i class="bi bi-arrow-left-right"></i></span><div class="dashboard-row-copy"><strong>'+esc(productName(m.product_id))+'</strong><small>'+esc(String(m.movement_type||"movement").replaceAll("_"," "))+' · '+dateText(m.created_at)+'</small></div><span class="dashboard-movement-value '+(Number(m.quantity_delta)<0?"negative":"positive")+'">'+(Number(m.quantity_delta)>0?"+":"")+Number(m.quantity_delta)+'</span></div>').join("");
 const hour=new Date().getHours(),greeting=hour<12?"Good morning":hour<18?"Good afternoon":"Good evening";
 const shiftLabel=currentShift?String(currentShift.shift_type).replaceAll("_"," "):"No active shift";
 const stocktakeTitle=activeStocktake?(activeStocktake.type==="full"?"Full venue stocktake":"Area stocktake"):"No active stocktake";
 const stocktakeStatus=activeStocktake?stocktakeDone+" of "+stocktakeCounts.length+" products counted":(lastCompleted?"Last completed "+new Date(lastCompleted.completed_at||lastCompleted.started_at).toLocaleDateString("en-GB"):"No completed stocktake yet");
 const empty=(icon,title,desc)=>'<div class="dashboard-empty"><i class="bi '+icon+'"></i><strong>'+title+'</strong><span>'+desc+'</span></div>';
 return '<div class="dashboard-shell">'+
 '<section class="dashboard-welcome"><div class="dashboard-welcome-main"><div class="welcome-kicker"><span class="welcome-pulse"></span> LIVE VENUE OVERVIEW <span class="dashboard-date">'+new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"})+'</span></div><h2>'+greeting+'.</h2><p>Your venue at <strong>'+esc(workspaceName)+'</strong>, all in one place. Here is what needs attention today.</p><div class="welcome-actions"><button class="primary" onclick="go(\'stocktake\')"><i class="bi bi-clipboard2-check"></i> '+(activeStocktake?"Continue stocktake":"Start stocktake")+'</button><button class="welcome-secondary" onclick="go(\'orders\')"><i class="bi bi-cart-plus"></i> Create order</button><button class="welcome-secondary" onclick="go(\'operations\')"><i class="bi bi-list-check"></i> Shift checklist</button></div></div>'+
 '<div class="dashboard-shift-card"><div class="dashboard-shift-top"><span class="dashboard-shift-icon"><i class="bi bi-clock-history"></i></span><span class="pill '+(currentShift?"green":"")+'">'+(currentShift?"SHIFT ACTIVE":"NOT STARTED")+'</span></div><small>CURRENT SHIFT</small><strong>'+esc(shiftLabel)+'</strong><div class="dashboard-progress-track"><span style="width:'+shiftPercent+'%"></span></div><div class="dashboard-shift-foot"><span>'+(currentShift?shiftDone+" of "+shiftTasks.length+" required checks done":"Start a shift to track today’s checks")+'</span><b>'+(currentShift?shiftPercent+"%":"—")+'</b></div><button class="dashboard-text-link" onclick="go(\'operations\')">'+(currentShift?"Continue shift":"Open shift checklist")+' <i class="bi bi-arrow-up-right"></i></button></div></section>'+
 '<section class="dashboard-metrics" aria-label="Venue key figures">'+
 '<button class="metric-card" onclick="go(\'inventory\')"><span class="metric-topline"><span class="metric-icon purple"><i class="bi bi-box-seam"></i></span><span class="metric-trend">CATALOGUE</span></span><span class="metric-label">ACTIVE PRODUCTS</span><strong>'+products.length+'</strong><small>Products in your venue <i class="bi bi-arrow-up-right"></i></small></button>'+
 '<button class="metric-card '+(low.length?"metric-alert":"")+'" onclick="go(\'inventory\')"><span class="metric-topline"><span class="metric-icon orange"><i class="bi bi-exclamation-triangle"></i></span><span class="metric-trend '+(low.length?"alert":"")+'">'+(low.length?"ACTION NEEDED":"ON TRACK")+'</span></span><span class="metric-label">LOW STOCK</span><strong>'+low.length+'</strong><small>'+(low.length?"Products below reorder level":"No low-stock products")+' <i class="bi bi-arrow-up-right"></i></small></button>'+
 '<button class="metric-card" onclick="go(\'history\')"><span class="metric-topline"><span class="metric-icon blue"><i class="bi bi-cart-check"></i></span><span class="metric-trend">PURCHASING</span></span><span class="metric-label">OPEN ORDERS</span><strong>'+pending.length+'</strong><small>Draft or submitted orders <i class="bi bi-arrow-up-right"></i></small></button>'+
 '<button class="metric-card" onclick="go(\'events\')"><span class="metric-topline"><span class="metric-icon green"><i class="bi bi-calendar-event"></i></span><span class="metric-trend">UPCOMING</span></span><span class="metric-label">VENUE EVENTS</span><strong>'+(eventResult.count||0)+'</strong><small>Scheduled in the diary <i class="bi bi-arrow-up-right"></i></small></button></section>'+
 '<div class="dashboard-section-heading"><div><span class="eyebrow">Operations at a glance</span><h2>Today’s overview</h2></div><span class="dashboard-live-label"><span></span> Live workspace data</span></div>'+
 '<section class="dashboard-main-grid"><div class="dashboard-primary-column">'+
 '<article class="dashboard-panel dashboard-stocktake-panel"><div class="dashboard-panel-heading"><div><span class="dashboard-panel-icon violet"><i class="bi bi-clipboard2-check"></i></span><div><h3>Stocktake</h3><p>Keep your stock records accurate.</p></div></div><span class="pill '+(activeStocktake?"gold":"green")+'">'+(activeStocktake?esc(activeStocktake.status.replaceAll("_"," ")):"Up to date")+'</span></div><div class="dashboard-stocktake-content"><div><strong>'+esc(stocktakeTitle)+'</strong><small>'+esc(stocktakeStatus)+'</small></div><div class="dashboard-stocktake-progress"><strong>'+(activeStocktake?stocktakePercent+"%":(lastCompleted?"✓":"—"))+'</strong><span>'+(activeStocktake?"COMPLETE":"LATEST")+'</span></div></div>'+(activeStocktake?'<div class="dashboard-progress-track"><span style="width:'+stocktakePercent+'%"></span></div>':"")+'<div class="dashboard-panel-footer"><span>'+(activeStocktake?"A count is currently in progress.":lastCompleted?"Your latest completed count is recorded.":"Start your first count when you are ready.")+'</span><button onclick="go(\'stocktake\')">'+(activeStocktake?"Continue counting":"Open stocktake")+' <i class="bi bi-arrow-right"></i></button></div></article>'+
 '<div class="dashboard-content-grid"><article class="dashboard-panel"><div class="dashboard-panel-title"><div><h3>Upcoming events</h3><p>What is coming up at your venue</p></div><button onclick="go(\'events\')" aria-label="View all events"><i class="bi bi-arrow-up-right"></i></button></div><div class="dashboard-list">'+(eventRows||empty("bi-calendar2-check","No upcoming events","Add events and functions to your venue diary."))+'</div></article>'+
 '<article class="dashboard-panel"><div class="dashboard-panel-title"><div><h3>Open handovers</h3><p>Updates from the team</p></div><button onclick="go(\'handover\')" aria-label="View all handovers"><i class="bi bi-arrow-up-right"></i></button></div><div class="dashboard-list">'+(handoverRows||empty("bi-journal-check","All caught up","No outstanding handover notes."))+'</div></article></div>'+
 '<article class="dashboard-panel"><div class="dashboard-panel-title"><div><h3>Maintenance requiring attention</h3><p>Reported issues that still need action</p></div><button onclick="go(\'maintenance\')" aria-label="View maintenance"><i class="bi bi-arrow-up-right"></i></button></div><div class="dashboard-list">'+(maintenanceRows||empty("bi-tools","No open maintenance issues","Any new reports will appear here."))+'</div></article>'+
 '<article class="dashboard-panel"><div class="dashboard-panel-title"><div><h3>Recent stock activity</h3><p>Latest recorded stock movements</p></div><button onclick="go(\'movements\')" aria-label="View stock movements"><i class="bi bi-arrow-up-right"></i></button></div><div class="dashboard-list">'+(movementRows||empty("bi-arrow-left-right","No stock activity yet","Stock movements will appear here as they are recorded."))+'</div></article></div>'+
 '<aside class="dashboard-side-column"><article class="dashboard-panel dashboard-actions-card"><div class="dashboard-panel-title"><div><h3>Get things moving</h3><p>Shortcuts to everyday jobs</p></div></div><div class="dashboard-action-grid">'+
 '<button onclick="go(\'stocktake\')"><i class="bi bi-clipboard2-check"></i><span><strong>Record stock</strong><small>Count venue stock</small></span><i class="bi bi-arrow-up-right"></i></button>'+
 '<button onclick="go(\'orders\')"><i class="bi bi-cart-plus"></i><span><strong>Build an order</strong><small>Prepare supplier order</small></span><i class="bi bi-arrow-up-right"></i></button>'+
 '<button onclick="go(\'handover\')"><i class="bi bi-journal-plus"></i><span><strong>Write handover</strong><small>Leave a shift update</small></span><i class="bi bi-arrow-up-right"></i></button>'+
 '<button onclick="go(\'maintenance\')"><i class="bi bi-tools"></i><span><strong>Log an issue</strong><small>Report a problem</small></span><i class="bi bi-arrow-up-right"></i></button>'+
 '<button onclick="go(\'events\')"><i class="bi bi-calendar-plus"></i><span><strong>Add an event</strong><small>Plan a function</small></span><i class="bi bi-arrow-up-right"></i></button>'+
 '<button onclick="go(\'inventory\')"><i class="bi bi-box-seam"></i><span><strong>Manage products</strong><small>Update your catalogue</small></span><i class="bi bi-arrow-up-right"></i></button></div></article>'+
 '<article class="dashboard-panel"><div class="dashboard-panel-title"><div><h3>Low stock alerts</h3><p>Products at or below reorder level</p></div><button onclick="go(\'inventory\')" aria-label="View inventory"><i class="bi bi-arrow-up-right"></i></button></div><div class="dashboard-list">'+(lowRows||empty("bi-check2-circle","Stock levels look good","No low-stock products detected."))+'</div>'+(low.length>6?'<button class="dashboard-panel-bottom-link" onclick="go(\'inventory\')">View all '+low.length+' alerts <i class="bi bi-arrow-right"></i></button>':"")+'</article>'+
 '<article class="dashboard-panel dashboard-pulse-panel"><div class="dashboard-panel-title"><div><h3>Venue pulse</h3><p>Operational items to keep an eye on</p></div></div><div class="dashboard-pulse-list">'+
 '<button onclick="go(\'events\')"><span class="dashboard-pulse-icon violet"><i class="bi bi-calendar-event"></i></span><span><strong>'+(eventResult.count||0)+'</strong><small>Upcoming events</small></span><i class="bi bi-chevron-right"></i></button>'+
 '<button onclick="go(\'handover\')"><span class="dashboard-pulse-icon blue"><i class="bi bi-journal-text"></i></span><span><strong>'+(handoverResult.count||0)+'</strong><small>Open handovers</small></span><i class="bi bi-chevron-right"></i></button>'+
 '<button onclick="go(\'maintenance\')"><span class="dashboard-pulse-icon orange"><i class="bi bi-tools"></i></span><span><strong>'+(maintenanceResult.count||0)+'</strong><small>Open maintenance</small></span><i class="bi bi-chevron-right"></i></button>'+
 '<button onclick="go(\'history\')"><span class="dashboard-pulse-icon green"><i class="bi bi-cart-check"></i></span><span><strong>'+pending.length+'</strong><small>Open orders</small></span><i class="bi bi-chevron-right"></i></button></div></article>'+
 '<div class="dashboard-role-note"><i class="bi bi-shield-check"></i><span>Signed in as <strong>'+esc(userRole.toUpperCase())+'</strong></span><small>Workspace access is controlled by your role.</small></div></aside></section>'+
 (opsErrors.length?'<div class="notice warning dashboard-data-warning"><i class="bi bi-exclamation-circle"></i> Some dashboard information could not be loaded. Open the relevant section to retry.</div>':"")+'</div>';
}

async function renderInventory(){
 const {data:supplierList,error:supplierError}=await db.from("suppliers").select("id,name").eq("workspace_id",workspaceId).order("name");
 if(supplierError)return `<div class="notice error">Could not load suppliers: ${esc(supplierError.message)}</div>`;
 supplierRecords=supplierList||[];
 const lowCount=products.filter(p=>levelStatus(p)==="Low stock").length;
 return `<section class="inventory-heading"><div><div class="eyebrow">STOCK CONTROL</div><h2>Product inventory</h2><p class="muted">Search your catalogue, check stock levels and update product details.</p></div><div class="inventory-summary"><span><strong>${products.length}</strong> active products</span><span class="${lowCount?"inventory-low":""}"><strong>${lowCount}</strong> low stock</span></div></section>
 <div class="toolbar inventory-toolbar"><input id="inventorySearch" aria-label="Search inventory" placeholder="Search by product, category or supplier…" oninput="filterInventory()"><select id="categoryFilter" aria-label="Filter inventory by category" onchange="filterInventory()"><option value="">All categories</option>${[...new Set(products.map(p=>p.category).filter(Boolean))].sort().map(c=>`<option>${esc(c)}</option>`).join("")}</select><button class="primary" onclick="openProduct()"><i class="bi bi-plus-lg"></i> Add product</button></div>
 <div class="table-wrap inventory-table"><table><thead><tr><th>Product</th><th>Category</th><th>Pack</th><th>Supplier</th><th>Current stock</th><th>Reorder level</th><th>Status</th><th>Actions</th></tr></thead><tbody id="inventoryRows">${products.map(inventoryRow).join("")}</tbody></table></div>${products.length?"":'<div class="empty inventory-empty"><i class="bi bi-box-seam"></i><h3>No products yet</h3><p>Add your first product to start managing venue stock.</p><button class="primary" onclick="openProduct()">Add your first product</button></div>'}`;
}
function inventoryRow(p){
 const low=levelStatus(p)==="Low stock",supplier=supplierRecords.find(v=>v.id===p.supplier_id)?.name||"Unassigned";
 return `<tr data-name="${esc((p.name+" "+p.category+" "+supplier).toLowerCase())}" data-category="${esc(p.category||"")}"><td data-label="Product"><strong>${esc(p.name)}</strong></td><td data-label="Category">${esc(p.category||"—")}</td><td data-label="Pack">${esc(p.pack_size||"—")}</td><td data-label="Supplier">${esc(supplier)}</td><td data-label="Current stock"><strong>${stockFor(p.id)}</strong> ${esc(p.stock_unit||"")}</td><td data-label="Reorder level">${Number(p.reorder_level??p.par_level??0)}</td><td data-label="Status"><span class="pill ${low?"red":"green"}">${low?"Low stock":"In stock"}</span></td><td data-label="Actions"><button onclick="openProduct('${p.id}')">Edit product</button></td></tr>`;
}
function filterInventory(){
 const q=$("inventorySearch").value.toLowerCase(),cat=$("categoryFilter").value;
 document.querySelectorAll("#inventoryRows tr").forEach(tr=>tr.style.display=tr.dataset.name.includes(q)&&(!cat||tr.dataset.category===cat)?"":"none");
}
async function openProduct(id){
 const p=products.find(x=>x.id===id)||{};
 const {data:suppliersData,error:supplierError}=await db.from("suppliers").select("id,name").eq("workspace_id",workspaceId).order("name");
 if(supplierError)return toast("Could not load suppliers: "+supplierError.message);
 const supplierOptions=(suppliersData||[]).map(v=>`<option value="${v.id}" ${p.supplier_id===v.id?"selected":""}>${esc(v.name)}</option>`).join("");
 $("modalRoot").innerHTML=`<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal"><div class="modal-head"><h2>${id?"Edit product":"Add product"}</h2><button onclick="closeModal()">✕</button></div>
 <div class="form-grid"><div class="full"><label>Product name</label><input id="pName" value="${esc(p.name||"")}"></div>
 <div><label>Category</label><input id="pCategory" value="${esc(p.category||"")}"></div><div><label>Pack size</label><input id="pPack" value="${esc(p.pack_size||"")}"></div>
 <div><label>Stock unit</label><input id="pUnit" value="${esc(p.stock_unit||"unit")}"></div>
 <div><label>Order type</label><select id="pCycle"><option value="">Not assigned</option><option value="Wednesday" ${p.order_cycle==="Wednesday"?"selected":""}>Beer Order</option><option value="Sunday" ${p.order_cycle==="Sunday"?"selected":""}>Spirit Order</option></select></div>
 <div class="full"><label>Supplier</label><select id="pSupplier"><option value="">No supplier assigned</option>${supplierOptions}</select><small class="muted">Link this product to the supplier you normally order it from.</small></div>
 <div><label>Reorder level</label><input id="pReorder" type="number" min="0" value="${Number(p.reorder_level??p.par_level??0)}"></div><div><label>Par level</label><input id="pPar" type="number" min="0" value="${Number(p.par_level||0)}"></div></div>
 <button class="primary" style="width:100%;margin-top:18px" onclick="saveProduct('${id||""}')">Save product</button></div></div>`;
}
async function saveProduct(id){
 const payload={workspace_id:workspaceId,name:$("pName").value.trim(),category:$("pCategory").value.trim(),pack_size:$("pPack").value.trim(),stock_unit:$("pUnit").value.trim()||"unit",order_cycle:$("pCycle").value||null,supplier_id:$("pSupplier").value||null,reorder_level:Number($("pReorder").value||0),par_level:Number($("pPar").value||0),updated_at:new Date().toISOString()};
 if(!payload.name)return toast("Enter a product name");
 if(payload.reorder_level<0||payload.par_level<0)return toast("Stock levels cannot be negative");
 const r=id?await db.from("products").update(payload).eq("id",id):await db.from("products").insert(payload);
 if(r.error)return toast(r.error.message);
 await recordAudit("stock_movement_recorded","stock_movement",null,{product_id:id,movement_type:type,quantity_delta:delta});
 closeModal();await refreshData();
}

async function renderStocktake(){return renderStocktakeWorkspace();}
function showDifference(id,value){const node=$("diff-"+id);if(node)node.textContent=value===""?"—":(Number(value)-stockFor(id)>0?"+":"")+(Number(value)-stockFor(id));}
function filterCounts(){const q=($("countSearch")?.value||"").toLowerCase();document.querySelectorAll("#pageContent tbody tr").forEach(tr=>tr.style.display=tr.dataset.search?.includes(q)?"":"none");}
async function saveCounts(){if(typeof saveStocktakeLegacyCounts==="function")return saveStocktakeLegacyCounts();return toast("Open a stocktake session to save counts.");}

async function renderMovements(){
 return `<div class="toolbar"><input id="movementSearch" placeholder="Search product..." oninput="filterMovements()"><button class="primary" onclick="openMovement()">+ Record movement</button></div>
 <div class="table-wrap"><table><thead><tr><th>Date</th><th>Product</th><th>Type</th><th>Change</th><th>Notes</th></tr></thead><tbody id="movementRows">${movements.map(m=>`<tr data-search="${esc(productName(m.product_id).toLowerCase())}"><td>${dateText(m.created_at)}</td><td>${esc(productName(m.product_id))}</td><td><span class="pill">${esc(m.movement_type)}</span></td><td>${Number(m.quantity_delta)>0?"+":""}${m.quantity_delta}</td><td>${esc(m.note||"—")}</td></tr>`).join("")}</tbody></table></div>`;
}
function filterMovements(){const q=$("movementSearch").value.toLowerCase();document.querySelectorAll("#movementRows tr").forEach(tr=>tr.style.display=tr.dataset.search.includes(q)?"":"none")}
function openMovement(){
 $("modalRoot").innerHTML=`<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal"><div class="modal-head"><h2>Record stock movement</h2><button onclick="closeModal()">✕</button></div>
 <label>Product</label><select id="mProduct">${products.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join("")}</select>
 <label>Movement type</label><select id="mType"><option value="delivery">Delivery</option><option value="usage">Usage</option><option value="adjustment">Adjustment</option></select>
 <label>Quantity change (+ or -)</label><input id="mQty" type="number" step="0.01"><label>Notes</label><textarea id="mNote"></textarea>
 <button class="primary" style="width:100%;margin-top:15px" onclick="saveMovement()">Save movement</button></div></div>`;
}
async function saveMovement(){
 const id=$("mProduct").value,type=$("mType").value,delta=Number($("mQty").value);
 if(!delta||!Number.isFinite(delta))return toast("Enter a valid quantity change");
 const {error}=await db.rpc("record_stock_movement",{p_product_id:id,p_movement_type:type,p_quantity_delta:delta,p_note:$("mNote").value.trim()});
 if(error)return toast(error.message);
 await recordAudit("stock_movement_recorded","stock_movement",null,{product_id:id,movement_type:type,quantity_delta:delta});
 closeModal();await refreshData();
}

async function renderOrders(){
 return `<div class="grid two">
 <div class="card"><div class="eyebrow">WEDNESDAY ORDER</div><h2>Beer Order</h2><p class="muted small">Beer, kegs, bottles, BIB, cordials, soft drinks and mixers.</p><button class="primary" onclick="beginOrder('Wednesday')">Build Beer Order →</button></div>
 <div class="card"><div class="eyebrow">SUNDAY ORDER</div><h2>Spirit Order</h2><p class="muted small">Spirits, whisky, rum, gin, bourbon, brandy, liqueurs, shots and wine.</p><button class="primary" onclick="beginOrder('Sunday')">Build Spirit Order →</button></div></div><div id="orderBuilder" style="margin-top:20px"></div>`;
}
async function beginOrder(cycle){
 const supplierResult=await db.from("suppliers").select("id,name").eq("workspace_id",workspaceId).order("name");
 if(supplierResult.error)return toast("Could not load suppliers: "+supplierResult.error.message);
 const suppliersForOrder=supplierResult.data||[];
 $("orderBuilder").dataset.orderCycle=cycle;
 const list=products.filter(p=>p.order_cycle===cycle),title=cycle==="Wednesday"?"Beer Order":"Spirit Order";
 $("orderBuilder").innerHTML=`<div class="section-head"><h2>${title}</h2><span class="pill gold">${list.length} products</span></div><div class="card">
 <label>Supplier</label><select id="orderSupplier" onchange="filterOrderSupplier()"><option value="">All suppliers / not assigned</option>${suppliersForOrder.map(v=>`<option value="${v.id}">${esc(v.name)}</option>`).join("")}</select><p class="muted small">Choose a supplier to show only products assigned to them. Save a separate order for each supplier.</p><div class="actions" style="margin:10px 0"><button type="button" onclick="copyPreviousOrder()">↻ Load previous order quantities</button><span class="muted small">Copies the latest saved order for this cycle and supplier into the form. It does not save or receive anything.</span></div>
 <div class="card" style="margin:12px 0"><div class="eyebrow">QUICK STOCK COUNT IMPORT</div><label>Paste your Notepad stock count</label><textarea id="orderPaste" rows="4" placeholder="Paste one product per line, e.g. Smirnoff 3"></textarea><button onclick="importOrderCounts()">Import stock counts</button><div id="orderImportResult"></div><p class="muted small">Exact product names are matched only. Unmatched or duplicate lines are flagged for checking; order quantities are never changed by the importer.</p></div>
 <div class="toolbar"><input id="orderSearch" placeholder="Search order items..." oninput="filterOrderItems()"></div>
 <div id="orderItems">${list.map(p=>`<div class="product-row" data-search="${esc(p.name.toLowerCase())}" data-supplier="${p.supplier_id||""}"><div><strong>${esc(p.name)}</strong><div class="small muted">${esc(p.category||"")} · Current: ${stockFor(p.id)}</div></div><div><label>Count</label><input type="number" min="0" step="0.01" id="count-${p.id}" placeholder="0"></div><div><label>To order</label><input type="number" min="0" step="0.01" id="order-${p.id}" value="0"></div></div>`).join("")}</div>
 <label>Order notes</label><textarea id="orderNotes" placeholder="Optional notes"></textarea><button class="primary" style="width:100%;margin-top:14px" onclick="saveOrder('${cycle}')">Save ${title}</button></div>`;
}
function copyPreviousOrder(){
 const cycle=$("orderBuilder")?.dataset.orderCycle;
 const supplierId=$("orderSupplier")?.value||"";
 if(!cycle)return toast("Open an order first");
 const previous=(orders||[]).filter(o=>o.order_cycle===cycle&&(o.supplier_id||"")===supplierId&&Array.isArray(o.stock_order_items)&&o.stock_order_items.length)
  .sort((a,b)=>String(b.order_date||"").localeCompare(String(a.order_date||"")))[0];
 if(!previous)return toast("No previous order found for this cycle and supplier");
 const allowed=new Set(products.filter(p=>p.order_cycle===cycle&&(!supplierId||p.supplier_id===supplierId)).map(p=>p.id));
 let copied=0,skipped=0;
 for(const item of previous.stock_order_items){
  if(!allowed.has(item.product_id)){skipped++;continue}
  const field=$("order-"+item.product_id);
  if(!field){skipped++;continue}
  field.value=Number(item.quantity_to_order||0);
  const countField=$("count-"+item.product_id);
  if(countField)countField.value=item.quantity_counted==null?"":Number(item.quantity_counted);
  copied++;
 }
 toast("Loaded "+copied+" item(s) from "+previous.order_date+(skipped?" · "+skipped+" unavailable item(s) skipped":""));
}
function filterOrderItems(){filterOrderSupplier()}
function filterOrderSupplier(){
 const supplier=$("orderSupplier")?.value||"",q=$("orderSearch")?.value.toLowerCase()||"";
 document.querySelectorAll("#orderItems .product-row").forEach(r=>{
  const supplierMatch=!supplier||r.dataset.supplier===supplier;
  const searchMatch=r.dataset.search.includes(q);
  r.style.display=supplierMatch&&searchMatch?"":"none";
 });
}
async function saveOrder(cycle){
 const supplierId=$("orderSupplier")?.value||"";
 const list=products.filter(p=>p.order_cycle===cycle&&(!supplierId||p.supplier_id===supplierId));
 const items=list.map(p=>({product_id:p.id,quantity_counted:$("count-"+p.id)?.value===""?null:Number($("count-"+p.id)?.value||0),quantity_to_order:Number($("order-"+p.id)?.value||0)})).filter(i=>i.quantity_counted!==null||i.quantity_to_order>0);
 if(!items.length)return toast("Enter a count or order quantity");
 if(items.some(i=>i.quantity_to_order<0||i.quantity_counted<0))return toast("Quantities cannot be negative");
 const created=await db.from("stock_orders").insert({workspace_id:workspaceId,order_cycle:cycle,supplier_id:supplierId||null,status:"draft",order_date:today(),notes:$("orderNotes").value,created_by:user.id}).select().single();
 if(created.error)return toast(created.error.message);
 const result=await db.from("stock_order_items").insert(items.map(i=>({order_id:created.data.id,...i})));
 if(result.error)return toast(result.error.message);
 await recordAudit("stock_order_created","stock_order",created.data.id,{order_cycle:cycle,supplier_id:supplierId||null,item_count:items.length});
 toast("Order saved");await loadData();go("history");
}
async function renderHistory(){
 return `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Order</th><th>Supplier</th><th>Status</th><th>Products</th><th>Actions</th></tr></thead><tbody>${orders.map(o=>`<tr><td>${esc(o.order_date)}</td><td><strong>${o.order_cycle==="Wednesday"?"Beer Order":"Spirit Order"}</strong></td><td>${esc(o.supplier?.name||"Not assigned")}</td><td><span class="pill">${esc(o.status)}</span></td><td>${o.stock_order_items?.length||0}</td><td class="actions"><button onclick="viewOrder('${o.id}')">View</button>${o.status!=="received"&&o.status!=="cancelled"?`<button class="success" onclick="receiveOrder('${o.id}')">Mark received</button>`:""}</td></tr>`).join("")||'<tr><td colspan="6" class="empty">No orders yet.</td></tr>'}</tbody></table></div>`;
}
function viewOrder(id){
 const o=orders.find(x=>x.id===id);if(!o)return;
 $("modalRoot").innerHTML=`<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal"><div class="modal-head"><h2>${o.order_cycle==="Wednesday"?"Beer Order":"Spirit Order"}</h2><button onclick="closeModal()">✕</button></div><p class="muted small">${esc(o.order_date)} · ${esc(o.status)} · Supplier: ${esc(o.supplier?.name||"Not assigned")}</p>${o.stock_order_items?.map(i=>`<div class="check-row"><div style="flex:1"><strong>${esc(productName(i.product_id))}</strong><small>Counted: ${i.quantity_counted??"—"}</small></div><span class="pill">${i.quantity_to_order} to order</span></div>`).join("")||"No items"}<p>${esc(o.notes||"")}</p></div></div>`;
}
async function receiveOrder(id){
 const o=orders.find(x=>x.id===id);if(!o)return;
 if(o.status==="received")return toast("This order has already been received");
 if(!confirm("Mark this order as received and add the ordered quantities to stock?"))return;
 for(const item of (o.stock_order_items||[])){
  const qty=Number(item.quantity_to_order||0);if(qty<=0)continue;
  const {error}=await db.rpc("record_stock_movement",{p_product_id:item.product_id,p_movement_type:"delivery",p_quantity_delta:qty,p_note:"Received order "+o.order_date});
  if(error)return toast(error.message);
 }
 const done=await db.from("stock_orders").update({status:"received"}).eq("id",id);
 if(done.error)return toast(done.error.message);
 toast("Order received and stock updated");await refreshData();
}

const DEFAULT_TASKS=[
 ["Till readings","3PM X reading","Use the till key to select X, press 1, take a photo and send it as “Venue / Drinks - £_____”.","day","3pm"],
 ["Till readings","6PM X reading","Use the till key to select X, press 1, take a photo and send it as “Venue / Drinks - £_____”.","day","6pm"],
 ["Till readings","9PM X reading","Use the till key to select X, press 1, take a photo and send it as “Venue / Drinks - £_____”.","day","9pm"],
 ["Bar & stock","Top up cans and replace empty bottles","Top up cans and replace empty bottles.","all",""],
 ["Bar & stock","Stock fridges","Make sure fridges are fully stocked.","all",""],
 ["Bar & stock","Move empty kegs","Move empty kegs to the keg area. Do not leave them lined up around full kegs.","closing",""],
 ["Bar & stock","Clean tables and mop bar","Clean tables and mop the bar.","closing",""],
 ["Bar & stock","Drip mats","Put drip mats in the sink.","closing",""],
 ["Bar & stock","Check toilets","Check toilets are tidy. Remove belongings only in line with venue procedure and report anything found.","all",""],
 ["Dishwasher","Switch off wall switch","Switch OFF the wall switch next to the alarm.","closing",""],
 ["Dishwasher","Press CLEAN/DRAIN","Press CLEAN/DRAIN and listen for the machine draining.","closing",""],
 ["Dishwasher","Wait until drained","Wait until draining has completely finished.","closing",""],
 ["Dishwasher","Switch off after draining","Turn the wall switch OFF when draining has finished.","closing",""],
 ["Money & safe","Check float and sheet","Float is £600. Sheet is £160. Leave £100 in the till.","closing",""],
 ["Money & safe","Banking","Take banking to the bottom-left safe drawer.","closing",""],
 ["Money & safe","Secure float and till drawer","Use the key tub next to the till and put the float and till drawer in the safe.","closing",""],
 ["Money & safe","Secure extra money","Put extra money in the safe. If there is extra money, leave a note with DATE and AMOUNT.","closing",""],
 ["Money & safe","Safe left unlocked","Do NOT lock the safe. Follow the venue's authorised safe procedure.","closing",""],
 ["End of night","Z reading","Take the Z reading, press 1 and write the final amount on the end-of-night sheet. Do not send this as a 3/6/9 reading.","closing",""],
 ["Dojo readers","Check first card reader","Open the reader menu, book icon, use the authorised procedure and check the information.","closing",""],
 ["Dojo readers","Check second card reader","Repeat the check separately on the second reader. Report any issues in the night email.","closing",""],
 ["Night email","Send night email to Pubsupport","Attach the summary report and keg count. Include stock issues, maintenance issues and anything management needs to know.","closing",""],
 ["Lock up","Front main street shutter","Close the front main street top shutter first using the authorised keys and yellow tape procedure.","closing",""],
 ["Lock up","Back bins and bottle bins","Make sure bins and bottle bins are ready, then lock the back door.","closing",""],
 ["Lock up","Upstairs door","Lock the upstairs door.","closing",""],
 ["Lock up","Keys","Leave keys at the dishwasher as instructed.","closing",""],
 ["Lock up","Final exit and alarm","Leave via the side door, set the alarm, ensure everyone is out and leave by finish time.","closing",""],
 ["Final sign-off","Confirm till readings","Confirm the 3PM, 6PM and 9PM X readings were sent where applicable.","closing",""],
 ["Final sign-off","Confirm Z reading sheet","Confirm the Z reading amount is written on the end-of-night sheet.","closing",""],
 ["Final sign-off","Confirm money and safe","Confirm money has been handled correctly and the safe is left unlocked as instructed.","closing",""],
 ["Final sign-off","Confirm bar and fridges","Confirm cans, bottles and fridges are stocked and the bar is clean.","closing",""],
 ["Final sign-off","Confirm kegs and toilets","Confirm empty kegs are in the keg area and toilets have been checked.","closing",""],
 ["Final sign-off","Confirm dishwasher","Confirm the dishwasher has fully drained and the wall switch is off.","closing",""],
 ["Final sign-off","Confirm both Dojo readers","Confirm both card readers have been checked separately.","closing",""],
 ["Final sign-off","Confirm night email and reports","Confirm the night email, summary report and keg count have been sent.","closing",""],
 ["Final sign-off","Confirm bins, doors and alarm","Confirm bins, shutters, doors and alarm have been checked before leaving.","closing",""],
 ["Cellar & equipment","Record cellar temperature","Take the cellar temperature using the venue thermometer, record the reading in shift notes and tell the manager if it is outside the venue's required range.","opening",""],
 ["Cellar & equipment","Record fridge and freezer temperatures","Check the bar fridges and freezers, record readings in shift notes and report any out-of-range reading immediately.","opening",""],
 ["Cellar & equipment","Check cellar floor and access","Keep cellar walkways clear, dry and free from obstructions. Report leaks or hazards.","all",""],
 ["Cellar & equipment","Check keg connections and lines","Visually check for leaks, damaged lines or loose connections. Do not attempt gas repairs; report concerns to the manager.","all",""],
 ["Cellar & equipment","Check line-cleaning schedule","Confirm line cleaning is up to date against the venue schedule and report anything overdue.","closing",""],
 ["Safety & compliance","Check fire exits and routes","Make sure exits and escape routes are clear and accessible. Report any obstruction immediately.","opening",""],
 ["Safety & compliance","Check first-aid supplies","Check the first-aid kit is accessible and report missing or expired supplies to the manager.","opening",""],
 ["Safety & compliance","Check cleaning products","Make sure cleaning products are labelled and stored according to venue instructions. Report spills or missing labels.","all",""],
 ["Safety & compliance","Check incident and refusal records","Make sure any incidents or refusals during the shift are recorded using the venue's approved process.","closing",""],
 ["Safety & compliance","Check allergen information is available","Make sure current allergen information is accessible to the team. If unsure, do not guess; ask the manager.","all",""],

 ["Cleaning & hygiene","Sanitise bar work surfaces","Clean and sanitise bar work surfaces using the approved product and venue contact time instructions.","all",""],
 ["Cleaning & hygiene","Clean glasswasher and glass racks","Clean the glasswasher area and racks according to the equipment instructions. Report faults or poor wash results.","closing",""],
 ["Cleaning & hygiene","Sweep and mop floors","Keep floors clean and dry. Use warning signs where required and report damaged flooring or persistent spills.","closing",""],
 ["Cleaning & hygiene","Check toilets and wash areas","Clean and inspect toilets and wash areas, replenish supplies and report plumbing or hygiene issues.","all",""],
 ["Cleaning & hygiene","Empty and clean bins","Empty waste and recycling bins, replace liners and leave the waste area tidy.","closing",""],
 ["Cleaning & hygiene","Clean high-touch points","Clean frequently touched handles, switches and shared surfaces using approved products.","all",""],
 ["Cleaning & hygiene","Clean fridges and storage surfaces","Clean accessible fridge handles and storage surfaces as scheduled. Keep food and drink protected during cleaning.","closing",""],
 ["Cleaning & hygiene","Record missed cleaning tasks","Record any incomplete cleaning, supply shortages or hygiene concerns in the shift handover for follow-up.","closing",""]
];
async function ensureShift(){
 const {data,error}=await db.from("ops_shifts").select("*").eq("workspace_id",workspaceId).eq("shift_date",today()).eq("status","open").order("created_at",{ascending:false}).limit(1);
 if(error){console.error(error);currentShift=null;return}
 currentShift=data?.[0]||null;
}
async function renderOperations(){
 return `<div class="grid two">
 <div class="card"><div class="eyebrow">TODAY'S SHIFT</div><h2>${currentShift?"Shift in progress":"No open shift"}</h2><p class="muted small">${currentShift?`Started ${dateText(currentShift.opened_at)} · ${esc(currentShift.shift_type)} shift`:"Choose the shift stage before opening the checklist."}</p>${currentShift?'<button class="primary" onclick="openShift()">Open checklist</button>':'<label>Shift stage</label><select id="shiftTypeSelect"><option value="opening">Opening</option><option value="day">Day</option><option value="closing" selected>Closing</option></select><button class="primary" onclick="openShift()">Start shift</button>'}</div>
 <div class="card"><div class="eyebrow">SHIFT RECORD</div><h2>Daily operations</h2><p class="muted small">Task completion, timestamps, handovers and closing checks.</p><button onclick="go('handover')">View handovers →</button></div></div>
 <div id="operationsContent" style="margin-top:20px"></div>`;
}
async function openShift(){
 if(currentShift)return loadOperationsUI();
 const {data,error}=await db.from("ops_shifts").insert({workspace_id:workspaceId,shift_date:today(),shift_type:$("shiftTypeSelect")?.value||"closing",status:"open",opened_by:user.id}).select().single();
 if(error)return toast(error.message);
 currentShift=data;await recordAudit("shift_started","shift",data.id,{shift_date:data.shift_date,shift_type:data.shift_type});await seedTasks();await loadOperationsUI();
}
async function seedTasks(){
 if(!isManager())return;
 const {data:existing,error}=await db.from("ops_tasks").select("task_key").eq("workspace_id",workspaceId);
 if(error)return toast(error.message);
 const keys=new Set((existing||[]).map(x=>x.task_key));
 const rows=DEFAULT_TASKS.map((t,i)=>({t,i})).filter(x=>!keys.has("chapmans_v2_"+x.i)).map(({t,i})=>({workspace_id:workspaceId,task_key:"chapmans_v2_"+i,section:t[0],title:t[1],instructions:t[2],shift_type:t[3],timing_key:t[4],sort_order:100+i,required:true,active:true}));
 if(rows.length){const {error:e}=await db.from("ops_tasks").insert(rows);if(e)toast("Could not add checklist templates: "+e.message)}
}
async function loadOperationsUI(){
 const root=$("operationsContent");if(!root||!currentShift)return;
 await seedTasks();
 const [a,b]=await Promise.all([
  db.from("ops_tasks").select("*").eq("workspace_id",workspaceId).eq("active",true).order("sort_order"),
  db.from("ops_task_checks").select("*").eq("shift_id",currentShift.id)
 ]);
 if(a.error||b.error){root.innerHTML=`<div class="notice error">${esc(a.error?.message||b.error?.message)}</div>`;return}
 tasks=(a.data||[]).filter(t=>t.shift_type==="all"||t.shift_type===currentShift.shift_type);taskChecks=b.data||[];
 const done=taskChecks.filter(c=>c.completed).length,pct=tasks.length?Math.round(done/tasks.length*100):0;
 const sections=[...new Set(tasks.map(t=>t.section))];
 root.innerHTML=`<div class="card"><div class="section-head"><h2>Shift checklist</h2><span class="pill">${done}/${tasks.length} completed</span></div>
 <div class="progress"><span style="width:${pct}%"></span></div><div class="muted small">${pct}% complete · Tasks save as they are ticked.</div>
 ${sections.map(section=>`<div class="section-head"><h3>${esc(section)}</h3></div>${tasks.filter(t=>t.section===section).map(t=>{
  const c=taskChecks.find(x=>x.task_id===t.id);
  return `<div class="check-row"><input type="checkbox" ${c?.completed?"checked":""} onchange="toggleTask('${t.id}',this.checked)"><label><strong>${esc(t.title)}</strong><small>${esc(t.instructions||"")}</small>${c?.completed?`<small>Completed ${dateText(c.completed_at)}</small>`:""}</label>${isManager()?`<button onclick="editTask('${t.id}')">Edit</button>`:""}</div>`;
 }).join("")}`).join("")}
 <label>Shift notes</label><textarea id="shiftNotes" placeholder="Anything the next shift or management needs to know...">${esc(currentShift.notes||"")}</textarea>
 <button onclick="saveShiftNotes()">Save notes</button><button class="success" style="float:right" onclick="completeShift()">Complete shift</button>
 </div>`;
}
function editTask(id){
 if(!isManager())return;
 const t=tasks.find(x=>x.id===id);if(!t)return;
 $("modalRoot").innerHTML=`<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal"><div class="modal-head"><h2>Edit checklist task</h2><button onclick="closeModal()">✕</button></div>
 <label>Section</label><input id="editSection" value="${esc(t.section)}"><label>Task title</label><input id="editTitle" value="${esc(t.title)}"><label>Instructions</label><textarea id="editInstructions">${esc(t.instructions||"")}</textarea>
 <label>Shift stage</label><select id="editStage"><option value="opening" ${t.shift_type==="opening"?"selected":""}>Opening</option><option value="day" ${t.shift_type==="day"?"selected":""}>Day</option><option value="all" ${t.shift_type==="all"?"selected":""}>Throughout shift</option><option value="closing" ${t.shift_type==="closing"?"selected":""}>Closing</option></select>
 <label>Required</label><select id="editRequired"><option value="true" ${t.required?"selected":""}>Required</option><option value="false" ${!t.required?"selected":""}>Optional</option></select>
 <label>Active</label><select id="editActive"><option value="true" ${t.active?"selected":""}>Active</option><option value="false" ${!t.active?"selected":""}>Inactive</option></select>
 <button class="primary" style="width:100%;margin-top:15px" onclick="saveTask('${id}')">Save task</button></div></div>`;
}
async function saveTask(id){
 const {error}=await db.from("ops_tasks").update({section:$("editSection").value.trim(),title:$("editTitle").value.trim(),instructions:$("editInstructions").value,shift_type:$("editStage").value,required:$("editRequired").value==="true",active:$("editActive").value==="true"}).eq("id",id);
 if(error)return toast(error.message);
 await recordAudit("checklist_task_updated","checklist_task",id,{section:$("editSection").value.trim(),title:$("editTitle").value.trim(),shift_type:$("editStage").value});
 closeModal();await loadOperationsUI();toast("Checklist task updated");
}
async function toggleTask(taskId,checked){
 const existing=taskChecks.find(c=>c.task_id===taskId);let result;
 if(existing)result=await db.from("ops_task_checks").update({completed:checked,completed_by:checked?user.id:null,completed_at:checked?new Date().toISOString():null}).eq("id",existing.id);
 else result=await db.from("ops_task_checks").insert({workspace_id:workspaceId,shift_id:currentShift.id,task_id:taskId,completed:checked,completed_by:checked?user.id:null,completed_at:checked?new Date().toISOString():null});
 if(result.error)return toast(result.error.message);await loadOperationsUI();
}
async function saveShiftNotes(){
 const {error}=await db.from("ops_shifts").update({notes:$("shiftNotes").value}).eq("id",currentShift.id);
 if(error)return toast(error.message);
 await recordAudit("shift_notes_updated","shift",currentShift.id,{});
 toast("Shift notes saved");
}
async function completeShift(){
 const incomplete=tasks.filter(t=>t.required&&!taskChecks.some(c=>c.task_id===t.id&&c.completed));
 if(incomplete.length&&!confirm(`${incomplete.length} required tasks are not ticked. Complete the shift anyway?`))return;
 if(!confirm("Close this shift?"))return;
 const {error}=await db.from("ops_shifts").update({status:"completed",closed_by:user.id,closed_at:new Date().toISOString(),notes:$("shiftNotes").value}).eq("id",currentShift.id);
 if(error)return toast(error.message);
 await recordAudit("shift_completed","shift",currentShift.id,{shift_date:currentShift.shift_date});
 currentShift=null;toast("Shift completed");await renderPage();
}

/* ADMIN: SECURE EDGE FUNCTION CALLS */
async function adminAction(body){
 if(!isAdmin())throw new Error("Administrator access required.");
 const {data,error}=await db.functions.invoke("admin-users",{body:{...body,workspace_id:workspaceId}});
 if(error)throw new Error(error.message||"Admin request failed.");
 if(data?.error)throw new Error(data.error);
 if(!data?.success)throw new Error("The request could not be completed.");
 return data;
}
function openInvite(){
 if(!isAdmin())return;
 $("modalRoot").innerHTML=`<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal">
 <div class="modal-head"><h2>Invite a team member</h2><button onclick="closeModal()">✕</button></div>
 <p class="muted small">The new member receives an email invitation to set their password.</p>
 <label>Email address</label><input id="inviteEmail" type="email" placeholder="staff@example.com">
 <label>Username</label><input id="inviteUsername" placeholder="e.g. alex" maxlength="24">
 <label>Role</label><select id="inviteRole"><option value="staff">Staff</option><option value="manager">Manager</option>${isOwner()?'<option value="admin">Admin</option><option value="owner">Owner</option>':""}</select>
 <button class="primary" style="width:100%;margin-top:16px" onclick="sendInvite()">Send invitation</button>
 </div></div>`;
}
async function sendInvite(){
 const email=$("inviteEmail").value.trim(),username=$("inviteUsername").value.trim().toLowerCase(),role=$("inviteRole").value;
 if(!email)return toast("Enter an email address.");
 if(!/^[a-z0-9._-]{3,24}$/.test(username))return toast("Username must be 3–24 characters and use letters, numbers, dots, hyphens or underscores.");
 try{
  const result=await adminAction({action:"invite",email,username,role});
  closeModal();toast(result.message||"Invitation sent.");await go("team");
 }catch(e){toast(e.message)}
}
async function changeUsername(userId,current){
 const value=prompt("Enter the new username:",current||"");
 if(value===null)return;
 const username=value.trim().toLowerCase();
 if(!/^[a-z0-9._-]{3,24}$/.test(username))return toast("Username must be 3–24 characters.");
 try{const result=await adminAction({action:"set_username",user_id:userId,username});toast(result.message||"Username updated.");await go("team")}
 catch(e){toast(e.message)}
}
async function changeRole(userId,role){
 if(!confirm("Change this team member's role to "+role+"?"))return;
 try{const result=await adminAction({action:"update_role",user_id:userId,role});toast(result.message||"Role updated.");await go("team")}
 catch(e){toast(e.message)}
}
async function renderTeam(){
 let result;
 try{result=await adminAction({action:"list"});}
 catch(error){return `<div class="notice error">${esc(error.message||"Could not load the team.")}</div>`;}
 members=result.members||[];
 const usernames=new Map((result.usernames||[]).map(x=>[x.user_id,x.username]));
 return `<div class="section-head"><h2>Team management</h2><button class="primary" onclick="openInvite()">+ Invite user</button></div>
 <div class="notice">Invite team members directly. They receive an email invitation to set their password and sign in with their username.</div>
 <div class="section-head"><h2>Current team</h2><span class="pill">${members.length} members</span></div>
 <div class="card">${members.map(m=>{
  const name=usernames.get(m.user_id)||"Not assigned";
  const canChange=m.role!=="owner"&&m.user_id!==user.id&&(isOwner()||m.role!=="admin");
  return `<div class="check-row"><div style="flex:1;min-width:130px"><strong>${esc(m.email||m.user_id)}</strong><small>Username: ${esc(name)} · Member since ${dateText(m.created_at)}</small></div><span class="pill ${m.role==="owner"?"gold":""}">${esc(m.role)}</span>
  <div class="actions">${m.role!=="owner"?`<button onclick="changeUsername('${m.user_id}','${esc(name==="Not assigned"?"":name)}')">Username</button>`:""}
  ${canChange?`<select style="width:110px" onchange="changeRole('${m.user_id}',this.value)"><option value="">Change role</option><option value="staff">Staff</option><option value="manager">Manager</option>${isOwner()?'<option value="admin">Admin</option><option value="owner">Owner</option>':""}</select>`:""}</div></div>`;
 }).join("")}</div>
 <div class="notice warning" style="margin-top:15px">Only the Owner can appoint or change an Admin or Owner. Never share passwords between staff accounts.</div>`;
}
async function reviewSignup(requestId,action){
 toast("Public access requests are disabled. Ask your manager for an invitation.");
}
async function renderSettings(){
 return `<div class="grid two"><div class="card"><div class="eyebrow">WORKSPACE</div><h2>${esc(workspaceName)}</h2><p class="muted small">BAR STOCK AI venue workspace</p><p class="small">Workspace ID: ${esc(workspaceId)}</p></div>
 <div class="card"><div class="eyebrow">ACCOUNT</div><h2>${esc(user.email)}</h2><p class="muted small">Role: ${esc(userRole)}</p><button onclick="showRecovery()">Password recovery</button></div></div>
 <div class="section-head"><h2>Security reminders</h2></div><div class="notice warning">Never store alarm codes, safe combinations, till access codes or payment terminal security codes in this website. Never expose a Supabase service-role key in this file.</div>
 <div class="section-head"><h2>Authentication</h2></div><div class="card"><p class="muted small">Username login is provided by the username-login Edge Function. Self-registration is disabled. Staff must be invited by a workspace owner or admin.</p><button onclick="signOut()">Sign out</button></div>`;
}
