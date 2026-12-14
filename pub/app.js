const SUPABASE_URL="https://nrueqeftisjayvfdnqgo.supabase.co";
const SUPABASE_KEY="sb_publishable_4BmGeuTr4RgoQGj8O-kNxw_Jkqu6P6p";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);

let user=null,workspaceId=null,userRole="staff",currentPage="dashboard";
let products=[],levels=[],movements=[],orders=[],members=[];
let currentShift=null,tasks=[],taskChecks=[];
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const isAdmin=()=>["owner","admin"].includes(userRole);
const isOwner=()=>userRole==="owner";
const isManager=()=>["owner","admin","manager"].includes(userRole);
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`};
const money=n=>"£"+Number(n||0).toFixed(2);
const dateText=d=>d?new Date(d).toLocaleString("en-GB"):"—";

function toast(t){$("toastRoot").innerHTML=`<div class="toast">${esc(t)}</div>`;setTimeout(()=>$("toastRoot").innerHTML="",3500)}
function message(t,type=""){$("authMessage").innerHTML=`<div class="notice ${type}">${esc(t)}</div>`}
function showLogin(){$("loginFields").classList.remove("hidden");$("signupFields").classList.add("hidden");$("recoveryFields").classList.add("hidden");$("authMessage").innerHTML=""}
function showSignup(){$("loginFields").classList.add("hidden");$("signupFields").classList.remove("hidden");$("recoveryFields").classList.add("hidden");$("authMessage").innerHTML=""}
function showRecovery(){$("loginFields").classList.add("hidden");$("signupFields").classList.add("hidden");$("recoveryFields").classList.remove("hidden");$("authMessage").innerHTML=""}
function toggleMenu(){$("sidebar").classList.toggle("open")}
function closeMenu(){$("sidebar").classList.remove("open")}
function closeModal(){$("modalRoot").innerHTML=""}

function renderHelp(){
 return `<div class="help-hero"><div class="eyebrow">CHAPMANS WORKSPACE</div><h2>Everything you need for a smoother shift.</h2><p class="muted">A quick guide to the tools in BAR STOCK AI. Choose a section to jump straight into it.</p><button class="primary" onclick="openQuickNav()">Find a section <span aria-hidden="true">⌕</span></button></div>
 <div class="help-grid">
  <button class="help-card" onclick="go('stocktake')"><span class="help-icon">▦</span><strong>Stocktake</strong><span>Record physical counts and keep the stock record up to date.</span><em>Open stocktake →</em></button>
  <button class="help-card" onclick="go('orders')"><span class="help-icon">▣</span><strong>Orders</strong><span>Prepare the Wednesday beer order or Sunday spirit order. Review suggested quantities before saving.</span><em>Create an order →</em></button>
  <button class="help-card" onclick="go('operations')"><span class="help-icon">✓</span><strong>Shift checklist</strong><span>Work through daily duties and record completion as the shift progresses.</span><em>Open checklist →</em></button>
  <button class="help-card" onclick="go('handover')"><span class="help-icon">↗</span><strong>Handover notes</strong><span>Leave clear updates for the next person, including anything that needs attention.</span><em>View handovers →</em></button>
  <button class="help-card" onclick="go('maintenance')"><span class="help-icon">⚒</span><strong>Maintenance</strong><span>Report equipment or building issues and follow their progress.</span><em>Report an issue →</em></button>
  <button class="help-card" onclick="go('inventory')"><span class="help-icon">▤</span><strong>Inventory</strong><span>Browse the product catalogue and check current stock information.</span><em>Browse inventory →</em></button>
 </div>
 <div class="notice" style="margin-top:16px"><strong>Need access to something?</strong> If a section is missing, ask a workspace administrator to check your role and permissions.</div>`;
}
function quickNavMarkup(query=""){
 const q=query.trim().toLowerCase();
 const entries=Object.entries(pageNames).filter(([key,name])=>{
  if((key==="team"||key==="settings")&&!isAdmin())return false;
  return !q||(name+" "+key).toLowerCase().includes(q);
 });
 return entries.length?entries.map(([key,name])=>`<button class="quick-nav-item" onclick="go('${key}');closeModal()"><span>${esc(name)}</span><span aria-hidden="true">↗</span></button>`).join(""):'<div class="empty">No matching section found.</div>';
}
function filterQuickNav(){
 const input=$("quickNavInput"),results=$("quickNavResults");
 if(results)results.innerHTML=quickNavMarkup(input?.value||"");
}
function openQuickNav(){
 $("modalRoot").innerHTML=`<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal quick-nav-modal" role="dialog" aria-modal="true" aria-label="Find a section"><div class="modal-head"><div><div class="eyebrow">QUICK NAVIGATION</div><h2>Where do you want to go?</h2></div><button onclick="closeModal()" aria-label="Close">✕</button></div><input id="quickNavInput" type="search" placeholder="Search stocktake, orders, staff..." oninput="filterQuickNav()" autocomplete="off"><div id="quickNavResults" class="quick-nav-results">${quickNavMarkup()}</div><p class="muted small" style="margin:12px 0 0">Tip: press Ctrl K or Esc to open or close this menu.</p></div></div>`;
 $("quickNavInput")?.focus();
}
document.addEventListener("keydown",event=>{
 if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){event.preventDefault();openQuickNav()}
 if(event.key==="Escape"&&$("modalRoot")?.innerHTML)closeModal();
});


async function signIn(){
 const username=$("authUsername").value.trim().toLowerCase();
 const password=$("authPassword").value;
 if(!username||!password)return message("Enter your username and password.","error");
 const button=document.querySelector("#loginFields button.primary");
 const originalText=button?.textContent;
 if(button){button.disabled=true;button.textContent="Signing in…"}
 try{
  const {data,error}=await db.functions.invoke("username-login",{body:{username,password}});
  if(error)throw error;
  if(!data?.session)throw new Error(data?.error||"Login failed. Check your details.");
  const {data:sessionData,error:setError}=await db.auth.setSession({
   access_token:data.session.access_token,
   refresh_token:data.session.refresh_token
  });
  if(setError)throw setError;
  await startApp(sessionData.user);
 }catch(error){
  message(error?.message||"Unable to sign in. Check your connection and try again.","error");
 }finally{
  if(button){button.disabled=false;button.textContent=originalText||"Sign in"}
 }
}
async function signUp(){
 const email=$("signupEmail").value.trim(),password=$("signupPassword").value;
 if(!email||password.length<8)return message("Enter a valid email and a password of at least 8 characters.","error");
 const {data,error}=await db.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});
 if(error)return message(error.message,"error");
 message(data.session?"Account created. Confirm your email. Your access request will remain pending until approved.":"Account created. Check your email to confirm your address. An administrator must approve your access.");
}
async function resetPassword(){
 const email=$("recoveryEmail").value.trim();
 if(!email)return message("Enter your account email address.","error");
 const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
 message(error?error.message:"Password reset email sent.");
}
async function signOut(){
 await db.auth.signOut();user=null;workspaceId=null;currentShift=null;
 $("app").classList.add("hidden");$("auth").classList.remove("hidden");showLogin();
}
async function startApp(u){
 if(!u)return;
 user=u;
 const {data:membership,error}=await db.from("workspace_members").select("workspace_id,role,email").eq("user_id",u.id).maybeSingle();
 if(error){$("app").classList.add("hidden");$("auth").classList.remove("hidden");return message("Could not verify workspace access: "+error.message,"error")}
 if(!membership){
  workspaceId=null;$("app").classList.add("hidden");$("auth").classList.remove("hidden");
  const {data:req}=await db.from("access_requests").select("status").eq("user_id",u.id).order("requested_at",{ascending:false}).limit(1);
  const status=req?.[0]?.status;
  $("loginFields").classList.add("hidden");$("signupFields").classList.add("hidden");$("recoveryFields").classList.add("hidden");
  $("authMessage").innerHTML=`<div class="notice warning"><strong>${status==="rejected"?"Access request not approved":"Account awaiting approval"}</strong><br>${status==="rejected"?"Your access request was not approved. Please contact Chapmans management.":"Your account exists, but it has not yet been assigned to Chapmans."}</div><button style="width:100%;margin-top:12px" onclick="checkAccess()">Check access again</button><button style="width:100%;margin-top:8px" onclick="signOut()">Sign out</button>`;
  return;
 }
 workspaceId=membership.workspace_id;userRole=membership.role;
 $("auth").classList.add("hidden");$("app").classList.remove("hidden");
 $("userMini").textContent=(u.email||"")+"\n"+userRole.toUpperCase();
 $("roleBadge").textContent=userRole.toUpperCase();
 document.querySelectorAll(".admin-only").forEach(e=>e.classList.toggle("hidden",!isAdmin()));
 await loadData();await ensureShift();await go("dashboard");
}
async function checkAccess(){const {data}=await db.auth.getSession();if(data.session)await startApp(data.session.user)}
let authStarting=false;
db.auth.onAuthStateChange((event,session)=>{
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
  db.from("stock_orders").select("*,stock_order_items(*)").eq("workspace_id",workspaceId).order("created_at",{ascending:false}).limit(100)
 ]);
 for(c
 <div class="quick-start">
  <div class="welcome-panel"><div class="eyebrow">CHAPMANS · DAILY WORKSPACE</div><h2>Good to have you here.</h2><p>Your shift tools, stock tasks and team updates are all in one place. Pick up where you need to.</p></div>
  <div class="quick-actions">
   <button class="quick-action" onclick="go('stocktake')"><strong>▦ Start stocktake</strong><span>Enter today's counts</span></button>
   <button class="quick-action" onclick="go('orders')"><strong>▣ Create an order</strong><span>Beer or spirit order</span></button>
   <button class="quick-action" onclick="go('operations')"><strong>✓ Shift checklist</strong><span>Open daily tasks</span></button>
   <button class="quick-action" onclick="go('handover')"><strong>↗ Handover notes</strong><span>Leave an update</span></button>
  </div>
 </div>
onst x of r)if(x.error)console.error(x.error);
 products=r[0].data||[];levels=r[1].data||[];movements=r[2].data||[];orders=r[3].data||[];
}
async function refreshData(){await loadData();await renderPage();toast("Data refreshed")}
function stockFor(id){return Number(levels.find(x=>x.product_id===id)?.quantity||0)}
function productName(id){return products.find(p=>p.id===id)?.name||"Unknown product"}
function levelStatus(p){return stockFor(p.id)<=Number(p.reorder_level??p.par_level??0)?"Low stock":"In stock"}

const pageNames={dashboard:"Dashboard",inventory:"Inventory",stocktake:"Stocktake",movements:"Stock movements",orders:"Create order",history:"Order history",operations:"Shift checklist",handover:"Handover notes",maintenance:"Maintenance",team:"Staff & approvals",settings:"Settings",help:"Help & guide"};
async function go(page){
 if(["team","settings"].includes(page)&&!isAdmin())return toast("Administrator access required");
 currentPage=page;closeMenu();
 document.querySelectorAll("[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
 $("pageTitle").textContent=pageNames[page]||"Dashboard";
 $("todayLabel").textContent=new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
 await renderPage();
}
async function renderPage(){
 const pages={dashboard:renderDashboard,inventory:renderInventory,stocktake:renderStocktake,movements:renderMovements,orders:renderOrders,history:renderHistory,operations:renderOperations,handover:renderHandover,maintenance:renderMaintenance,team:renderTeam,settings:renderSettings,help:renderHelp};
 $("pageContent").innerHTML=await (pages[currentPage]||renderDashboard)();
 if(currentPage==="operations")await loadOperationsUI();
}

async function renderDashboard(){
 const low=products.filter(p=>stockFor(p.id)<=Number(p.reorder_level??p.par_level??0));
 const pending=orders.filter(o=>["draft","submitted"].includes(o.status));
 const recent=movements.slice(0,7);
 const {count:pendingAccess}=isAdmin()?await db.from("access_requests").select("*",{count:"exact",head:true}).eq("workspace_id",workspaceId).eq("status","pending"):{count:0};
 return `<div class="grid">
 <div class="card"><div class="stat-label">PRODUCTS</div><div class="stat">${products.length}</div><div class="muted small">Active catalogue</div></div>
 <div class="card"><div class="stat-label">LOW STOCK</div><div class="stat">${low.length}</div><div class="muted small">At or below reorder level</div></div>
 <div class="card"><div class="stat-label">OPEN ORDERS</div><div class="stat">${pending.length}</div><div class="muted small">Draft or submitted</div></div>
 <div class="card"><div class="stat-label">${isAdmin()?"ACCESS REQUESTS":"YOUR ACCESS"}</div><div class="stat" style="font-size:20px">${isAdmin()?pendingAccess:userRole.toUpperCase()}</div><div class="muted small">${isAdmin()?"Awaiting review":"Chapmans workspace"}</div></div></div>
 <div class="section-head"><h2>Low stock alerts</h2><button onclick="go('inventory')">View inventory →</button></div>
 <div class="card">${low.length?low.slice(0,10).map(p=>`<div class="check-row"><div style="flex:1"><strong>${esc(p.name)}</strong><small>${esc(p.category||"Uncategorised")} · Reorder level ${Number(p.reorder_level??p.par_level??0)}</small></div><span class="pill red">${stockFor(p.id)} left</span></div>`).join(""):'<div class="empty">No low-stock products detected.</div>'}</div>
 <div class="section-head"><h2>Recent stock activity</h2><button onclick="go('movements')">View all →</button></div>
 <div class="card">${recent.length?recent.map(m=>`<div class="check-row"><div style="flex:1"><strong>${esc(productName(m.product_id))}</strong><small>${esc(m.movement_type)} · ${dateText(m.created_at)}</small></div><span class="pill">${Number(m.quantity_delta)>0?"+":""}${m.quantity_delta}</span></div>`).join(""):'<div class="empty">No stock movements recorded yet.</div>'}</div>`;
}

async function renderInventory(){
 return `<div class="toolbar"><input id="inventorySearch" placeholder="Search products..." oninput="filterInventory()"><select id="categoryFilter" onchange="filterInventory()"><option value="">All categories</option>${[...new Set(products.map(p=>p.category).filter(Boolean))].sort().map(c=>`<option>${esc(c)}</option>`).join("")}</select><button class="primary" onclick="openProduct()">+ Add product</button></div>
 <div class="table-wrap"><table><thead><tr><th>Product</th><th>Category</th><th>Pack</th><th>Current stock</th><th>Reorder level</th><th>Status</th><th></th></tr></thead><tbody id="inventoryRows">${products.map(inventoryRow).join("")}</tbody></table></div>`;
}
function inventoryRow(p){
 const low=levelStatus(p)==="Low stock";
 return `<tr data-name="${esc((p.name+" "+p.category).toLowerCase())}" data-category="${esc(p.category||"")}"><td><strong>${esc(p.name)}</strong></td><td>${esc(p.category||"—")}</td><td>${esc(p.pack_size||"—")}</td><td><strong>${stockFor(p.id)}</strong> ${esc(p.stock_unit||"")}</td><td>${Number(p.reorder_level??p.par_level??0)}</td><td><span class="pill ${low?"red":"green"}">${low?"Low stock":"In stock"}</span></td><td><button onclick="openProduct('${p.id}')">Edit</button></td></tr>`;
}
function filterInventory(){
 const q=$("inventorySearch").value.toLowerCase(),cat=$("categoryFilter").value;
 document.querySelectorAll("#inventoryRows tr").forEach(tr=>tr.style.display=tr.dataset.name.includes(q)&&(!cat||tr.dataset.category===cat)?"":"none");
}
function openProduct(id){
 const p=products.find(x=>x.id===id)||{};
 $("modalRoot").innerHTML=`<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal"><div class="modal-head"><h2>${id?"Edit product":"Add product"}</h2><button onclick="closeModal()">✕</button></div>
 <div class="form-grid"><div class="full"><label>Product name</label><input id="pName" value="${esc(p.name||"")}"></div>
 <div><label>Category</label><input id="pCategory" value="${esc(p.category||"")}"></div><div><label>Pack size</label><input id="pPack" value="${esc(p.pack_size||"")}"></div>
 <div><label>Stock unit</label><input id="pUnit" value="${esc(p.stock_unit||"unit")}"></div>
 <div><label>Order type</label><select id="pCycle"><option value="">Not assigned</option><option value="Wednesday" ${p.order_cycle==="Wednesday"?"selected":""}>Beer Order</option><option value="Sunday" ${p.order_cycle==="Sunday"?"selected":""}>Spirit Order</option></select></div>
 <div><label>Reorder level</label><input id="pReorder" type="number" min="0" value="${Number(p.reorder_level??p.par_level??0)}"></div><div><label>Par level</label><input id="pPar" type="number" min="0" value="${Number(p.par_level||0)}"></div></div>
 <button class="primary" style="width:100%;margin-top:18px" onclick="saveProduct('${id||""}')">Save product</button></div></div>`;
}
async function saveProduct(id){
 const payload={workspace_id:workspaceId,name:$("pName").value.trim(),category:$("pCategory").value.trim(),pack_size:$("pPack").value.trim(),stock_unit:$("pUnit").value.trim()||"unit",order_cycle:$("pCycle").value||null,reorder_level:Number($("pReorder").value||0),par_level:Number($("pPar").value||0),updated_at:new Date().toISOString()};
 if(!payload.name)return toast("Enter a product name");
 if(payload.reorder_level<0||payload.par_level<0)return toast("Stock levels cannot be negative");
 const r=id?await db.from("products").update(payload).eq("id",id):await db.from("products").insert(payload);
 if(r.error)return toast(r.error.message);
 closeModal();await refreshData();
}

async function renderStocktake(){
 return `<div class="notice">Enter the physical quantity counted. Each saved count is recorded through the secure stock-count function.</div>
 <div class="toolbar" style="margin-top:14px"><input id="countSearch" placeholder="Search products..." oninput="filterCounts()"><button class="primary" onclick="saveCounts()">Save stocktake</button></div>
 <div class="table-wrap"><table><thead><tr><th>Product</th><th>Current stock</th><th>Physical count</th><th>Difference</th></tr></thead><tbody>${products.map(p=>`<tr data-search="${esc(p.name.toLowerCase())}"><td>${esc(p.name)}</td><td>${stockFor(p.id)}</td><td><input class="count-input" data-id="${p.id}" type="number" min="0" step="0.01" placeholder="Count" oninput="showDifference('${p.id}',this.value)"></td><td id="diff-${p.id}">—</td></tr>`).join("")}</tbody></table></div>`;
}
function showDifference(id,value){$("diff-"+id).textContent=value===""?"—":(Number(value)-stockFor(id)>0?"+":"")+(Number(value)-stockFor(id))}
function filterCounts(){const q=$("countSearch").value.toLowerCase();document.querySelectorAll("#pageContent tbody tr").forEach(tr=>tr.style.display=tr.dataset.search?.includes(q)?"":"none")}
async function saveCounts(){
 const inputs=[...document.querySelectorAll(".count-input")].filter(i=>i.value!=="");
 if(!inputs.length)return toast("Enter at least one count");
 if(inputs.some(i=>!Number.isFinite(Number(i.value))||Number(i.value)<0))return toast("Counts must be valid non-negative numbers");
 if(!confirm(`Save ${inputs.length} stock counts?`))return;
 for(const input of inputs){
  const {error}=await db.rpc("record_stock_count",{p_product_id:input.dataset.id,p_counted_quantity:Number(input.value),p_note:"Stocktake"});
  if(error)return toast(error.message);
 }
 toast("Stocktake saved");await refreshData();
}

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
 closeModal();await refreshData();
}

async function renderOrders(){
 return `<div class="grid two">
 <div class="card"><div class="eyebrow">WEDNESDAY ORDER</div><h2>Beer Order</h2><p class="muted small">Beer, kegs, bottles, BIB, cordials, soft drinks and mixers.</p><button class="primary" onclick="beginOrder('Wednesday')">Build Beer Order →</button></div>
 <div class="card"><div class="eyebrow">SUNDAY ORDER</div><h2>Spirit Order</h2><p class="muted small">Spirits, whisky, rum, gin, bourbon, brandy, liqueurs, shots and wine.</p><button class="primary" onclick="beginOrder('Sunday')">Build Spirit Order →</button></div></div><div id="orderBuilder" style="margin-top:20px"></div>`;
}
function beginOrder(cycle){
 const list=products.filter(p=>p.order_cycle===cycle),title=cycle==="Wednesday"?"Beer Order":"Spirit Order";
 const suggested=p=>Math.max(0,Number(p.par_level??p.reorder_level??0)-stockFor(p.id));
 $("orderBuilder").innerHTML=`<div class="section-head"><h2>${title}</h2><span class="pill gold">${list.length} products</span></div><div class="card">
 <div class="notice">Order suggestions are calculated from current stock and each product’s par level. Enter your physical count to recalculate; you can still edit every suggested quantity.</div>
 <div class="toolbar"><input id="orderSearch" placeholder="Search order items..." oninput="filterOrderItems()"><span class="small muted">Suggested order = par level − stock counted</span></div>
 <div id="orderItems">${list.map(p=>{const qty=suggested(p);return `<div class="product-row" data-search="${esc(p.name.toLowerCase())}"><div><strong>${esc(p.name)}</strong><div class="small muted">${esc(p.category||"")} · Current: ${stockFor(p.id)} ${esc(p.stock_unit||"")}</div><div class="small muted">Par: ${Number(p.par_level??p.reorder_level??0)} · Suggested: <strong id="suggest-${p.id}">${qty}</strong></div></div><div><label>Count</label><input type="number" min="0" step="0.01" id="count-${p.id}" placeholder="Use current stock" oninput="recalculateOrderSuggestion('${p.id}')"></div><div><label>To order</label><input type="number" min="0" step="0.01" id="order-${p.id}" value="${qty}" oninput="markOrderEdited('${p.id}')"></div></div>`}).join("")}</div>
 <label>Order notes</label><textarea id="orderNotes" placeholder="Optional notes"></textarea><button class="primary" style="width:100%;margin-top:14px" onclick="saveOrder('${cycle}')">Save ${title}</button></div>`;
}
function recalculateOrderSuggestion(id){
 const p=products.find(x=>x.id===id);if(!p)return;
 const countInput=$("count-"+id),orderInput=$("order-"+id),suggestion=$("suggest-"+id);
 const available=countInput&&countInput.value!==""?Number(countInput.value):stockFor(id);
 const par=Number(p.par_level??p.reorder_level??0);
 const qty=Math.max(0,par-available);
 if(suggestion)suggestion.textContent=qty;
 if(orderInput&&!orderInput.dataset.edited)orderInput.value=qty;
}
function markOrderEdited(id){const input=$("order-"+id);if(input)input.dataset.edited="true"}
function filterOrderItems(){const q=$("orderSearch").value.toLowerCase();document.querySelectorAll("#orderItems .product-row").forEach(r=>r.style.display=r.dataset.search.includes(q)?"":"none")}
async function saveOrder(cycle){
 const list=products.filter(p=>p.order_cycle===cycle);
 const items=list.map(p=>({product_id:p.id,quantity_counted:$("count-"+p.id)?.value===""?null:Number($("count-"+p.id)?.value||0),quantity_to_order:Number($("order-"+p.id)?.value||0)})).filter(i=>i.quantity_counted!==null||i.quantity_to_order>0);
 if(!items.length)return toast("Enter a count or order quantity");
 if(items.some(i=>i.quantity_to_order<0||i.quantity_counted<0))return toast("Quantities cannot be negative");
 const created=await db.from("stock_orders").insert({workspace_id:workspaceId,order_cycle:cycle,status:"draft",order_date:today(),notes:$("orderNotes").value,created_by:user.id}).select().single();
 if(created.error)return toast(created.error.message);
 const result=await db.from("stock_order_items").insert(items.map(i=>({order_id:created.data.id,...i})));
 if(result.error)return toast(result.error.message);
 toast("Order saved");await loadData();go("history");
}
async function renderHistory(){
 return `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Order</th><th>Status</th><th>Products</th><th>Actions</th></tr></thead><tbody>${orders.map(o=>`<tr><td>${esc(o.order_date)}</td><td><strong>${o.order_cycle==="Wednesday"?"Beer Order":"Spirit Order"}</strong></td><td><span class="pill">${esc(o.status)}</span></td><td>${o.stock_order_items?.length||0}</td><td class="actions"><button onclick="viewOrder('${o.id}')">View</button>${o.status!=="received"&&o.status!=="cancelled"?`<button class="success" onclick="receiveOrder('${o.id}')">Mark received</button>`:""}</td></tr>`).join("")||'<tr><td colspan="5" class="empty">No orders yet.</td></tr>'}</tbody></table></div>`;
}
function viewOrder(id){
 const o=orders.find(x=>x.id===id);if(!o)return;
 $("modalRoot").innerHTML=`<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal"><div class="modal-head"><h2>${o.order_cycle==="Wednesday"?"Beer Order":"Spirit Order"}</h2><button onclick="closeModal()">✕</button></div><p class="muted small">${esc(o.order_date)} · ${esc(o.status)}</p>${o.stock_order_items?.map(i=>`<div class="check-row"><div style="flex:1"><strong>${esc(productName(i.product_id))}</strong><small>Counted: ${i.quantity_counted??"—"}</small></div><span class="pill">${i.quantity_to_order} to order</span></div>`).join("")||"No items"}<p>${esc(o.notes||"")}</p></div></div>`;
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
 ["Till readings","3PM X reading","Use the till key to select X, press 1, take a photo and send it as “Chapmans / Drinks - £_____”.","day","3pm"],
 ["Till readings","6PM X reading","Use the till key to select X, press 1, take a photo and send it as “Chapmans / Drinks - £_____”.","day","6pm"],
 ["Till readings","9PM X reading","Use the till key to select X, press 1, take a photo and send it as “Chapmans / Drinks - £_____”.","day","9pm"],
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
 ["Final sign-off","Confirm till readings","Confirm the 3PM, 6PM and 9PM X readings were sent where applicable.","final",""],
 ["Final sign-off","Confirm Z reading sheet","Confirm the Z reading amount is written on the end-of-night sheet.","final",""],
 ["Final sign-off","Confirm money and safe","Confirm money has been handled correctly and the safe is left unlocked as instructed.","final",""],
 ["Final sign-off","Confirm bar and fridges","Confirm cans, bottles and fridges are stocked and the bar is clean.","final",""],
 ["Final sign-off","Confirm kegs and toilets","Confirm empty kegs are in the keg area and toilets have been checked.","final",""],
 ["Final sign-off","Confirm dishwasher","Confirm the dishwasher has fully drained and the wall switch is off.","final",""],
 ["Final sign-off","Confirm both Dojo readers","Confirm both card readers have been checked separately.","final",""],
 ["Final sign-off","Confirm night email and reports","Confirm the night email, summary report and keg count have been sent.","final",""],
 ["Final sign-off","Confirm bins, doors and alarm","Confirm bins, shutters, doors and alarm have been checked before leaving.","final",""]
];
async function ensureShift(){
 const {data,error}=await db.from("ops_shifts").select("*").eq("workspace_id",workspaceId).eq("shift_date",today()).eq("status","open").order("created_at",{ascending:false}).limit(1);
 if(error){console.error(error);currentShift=null;return}
 currentShift=data?.[0]||null;
}
async function renderOperations(){
 return `<div class="grid two">
 <div class="card"><div class="eyebrow">TODAY'S SHIFT</div><h2>${currentShift?"Shift in progress":"No open shift"}</h2><p class="muted small">${currentShift?`Started ${dateText(currentShift.opened_at)}`:"Open a shift to start recording checklist progress."}</p><button class="primary" onclick="openShift()">${currentShift?"Open checklist":"Start shift"}</button></div>
 <div class="card"><div class="eyebrow">SHIFT RECORD</div><h2>Daily operations</h2><p class="muted small">Task completion, timestamps, handovers and closing checks.</p><button onclick="go('handover')">View handovers →</button></div></div>
 <div id="operationsContent" style="margin-top:20px"></div>`;
}
async function openShift(){
 if(currentShift)return loadOperationsUI();
 const {data,error}=await db.from("ops_shifts").insert({workspace_id:workspaceId,shift_date:today(),shift_type:"closing",status:"open",opened_by:user.id}).select().single();
 if(error)return toast(error.message);
 currentShift=data;await seedTasks();await loadOperationsUI();
}
async function seedTasks(){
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
 tasks=a.data||[];taskChecks=b.data||[];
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
 <label>Shift stage</label><select id="editStage"><option value="day" ${t.shift_type==="day"?"selected":""}>Day</option><option value="all" ${t.shift_type==="all"?"selected":""}>Throughout shift</option><option value="closing" ${t.shift_type==="closing"?"selected":""}>Closing</option><option value="final" ${t.shift_type==="final"?"selected":""}>Final sign-off</option></select>
 <label>Required</label><select id="editRequired"><option value="true" ${t.required?"selected":""}>Required</option><option value="false" ${!t.required?"selected":""}>Optional</option></select>
 <label>Active</label><select id="editActive"><option value="true" ${t.active?"selected":""}>Active</option><option value="false" ${!t.active?"selected":""}>Inactive</option></select>
 <button class="primary" style="width:100%;margin-top:15px" onclick="saveTask('${id}')">Save task</button></div></div>`;
}
async function saveTask(id){
 const {error}=await db.from("ops_tasks").update({section:$("editSection").value.trim(),title:$("editTitle").value.trim(),instructions:$("editInstructions").value,shift_type:$("editStage").value,required:$("editRequired").value==="true",active:$("editActive").value==="true"}).eq("id",id);
 if(error)return toast(error.message);closeModal();await loadOperationsUI();toast("Checklist task updated");
}
async function toggleTask(taskId,checked){
 const existing=taskChecks.find(c=>c.task_id===taskId);let result;
 if(existing)result=await db.from("ops_task_checks").update({completed:checked,completed_by:checked?user.id:null,completed_at:checked?new Date().toISOString():null}).eq("id",existing.id);
 else result=await db.from("ops_task_checks").insert({workspace_id:workspaceId,shift_id:currentShift.id,task_id:taskId,completed:checked,completed_by:checked?user.id:null,completed_at:checked?new Date().toISOString():null});
 if(result.error)return toast(result.error.message);await loadOperationsUI();
}
async function saveShiftNotes(){
 const {error}=await db.from("ops_shifts").update({notes:$("shiftNotes").value}).eq("id",currentShift.id);
 if(error)return toast(error.message);toast("Shift notes saved");
}
async function completeShift(){
 const incomplete=tasks.filter(t=>t.required&&!taskChecks.some(c=>c.task_id===t.id&&c.completed));
 if(incomplete.length&&!confirm(`${incomplete.length} required tasks are not ticked. Complete the shift anyway?`))return;
 if(!confirm("Close this shift?"))return;
 const {error}=await db.from("ops_shifts").update({status:"completed",closed_by:user.id,closed_at:new Date().toISOString(),notes:$("shiftNotes").value}).eq("id",currentShift.id);
 if(error)return toast(error.message);
 currentShift=null;toast("Shift completed");await renderPage();
}

async function renderHandover(){
 const {data,error}=await db.from("ops_handover_notes").select("*").eq("workspace_id",workspaceId).order("created_at",{ascending:false}).limit(100);
 if(error)return `<div class="notice error">${esc(error.message)}</div>`;
 return `<div class="card"><h2>New handover note</h2><label>Title</label><input id="handoverTitle" placeholder="What needs handed over?"><label>Details</label><textarea id="handoverNote"></textarea><label>Priority</label><select id="handoverPriority"><option>normal</option><option>low</option><option>high</option><option>urgent</option></select><button class="primary" style="margin-top:12px" onclick="saveHandover()">Save handover</button></div>
 <div class="section-head"><h2>Recent handovers</h2></div><div class="card">${(data||[]).map(n=>`<div class="check-row"><div style="flex:1"><strong>${esc(n.title)}</strong><small>${esc(n.note)} · ${dateText(n.created_at)}</small></div><span class="pill ${n.priority==="urgent"||n.priority==="high"?"red":""}">${esc(n.priority)}</span></div>`).join("")||'<div class="empty">No handover notes yet.</div>'}</div>`;
}
async function saveHandover(){
 const title=$("handoverTitle").value.trim(),note=$("handoverNote").value.trim();
 if(!title||!note)return toast("Enter a title and note");
 const {error}=await db.from("ops_handover_notes").insert({workspace_id:workspaceId,shift_id:currentShift?.id||null,title,note,priority:$("handoverPriority").value,created_by:user.id});
 if(error)return toast(error.message);toast("Handover saved");go("handover");
}
async function renderMaintenance(){
 const {data,error}=await db.from("ops_maintenance").select("*").eq("workspace_id",workspaceId).order("created_at",{ascending:false}).limit(100);
 if(error)return `<div class="notice error">${esc(error.message)}</div>`;
 return `<div class="card"><h2>Report maintenance issue</h2><label>Issue</label><input id="maintTitle" placeholder="e.g. Fridge not cooling"><label>Location</label><input id="maintLocation" placeholder="Bar, cellar, kitchen..."><label>Description</label><textarea id="maintDescription"></textarea><label>Priority</label><select id="maintPriority"><option>normal</option><option>low</option><option>high</option><option>urgent</option></select><button class="primary" style="margin-top:12px" onclick="saveMaintenance()">Report issue</button></div>
 <div class="section-head"><h2>Reported issues</h2></div><div class="card">${(data||[]).map(n=>`<div class="check-row"><div style="flex:1"><strong>${esc(n.title)}</strong><small>${esc(n.location||"")} · ${esc(n.description||"")} · ${dateText(n.created_at)}</small></div><span class="pill ${n.status==="completed"?"green":"red"}">${esc(n.status)}</span>${isManager()?`<button onclick="updateMaintenance('${n.id}')">Update</button>`:""}</div>`).join("")||'<div class="empty">No maintenance issues reported.</div>'}</div>`;
}
async function saveMaintenance(){
 const title=$("maintTitle").value.trim();if(!title)return toast("Enter an issue title");
 const {error}=await db.from("ops_maintenance").insert({workspace_id:workspaceId,title,location:$("maintLocation").value,description:$("maintDescription").value,priority:$("maintPriority").value,status:"reported",reported_by:user.id});
 if(error)return toast(error.message);toast("Maintenance issue reported");go("maintenance");
}
async function updateMaintenance(id){
 if(!isManager())return;
 const status=prompt("Enter status: reported, assigned, in_progress or completed");
 if(!["reported","assigned","in_progress","completed"].includes(status))return;
 const {error}=await db.from("ops_maintenance").update({status,completed_at:status==="completed"?new Date().toISOString():null}).eq("id",id);
 if(error)return toast(error.message);go("maintenance");
}

/* ADMIN: SECURE EDGE FUNCTION CALLS */
async function adminAction(body){
 if(!isAdmin())throw new Error("Administrator access required.");
 const {data,error}=await db.functions.invoke("admin-users",{body});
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
 <label>Role</label><select id="inviteRole"><option value="staff">Staff</option><option value="manager">Manager</option>${isOwner()?'<option value="admin">Admin</option>':""}</select>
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
 let adminData;
 try {
  adminData=await adminAction({action:"list"});
 } catch(e) {
  return `<div class="notice error">${esc(e.message)}</div>`;
 }
 const {data:reqData,error:reqError}=await db.from("access_requests").select("*").eq("workspace_id",workspaceId).eq("status","pending").order("requested_at");
 if(reqError)return `<div class="notice error">${esc(reqError.message)}</div>`;
 const pendingRequests=reqData||[];
 members=adminData.members||[];
 const usernames=new Map((adminData.usernames||[]).map(x=>[x.user_id,x.username]));
 return `<div class="section-head"><h2>Team management</h2><button class="primary" onclick="openInvite()">+ Invite user</button></div>
 <div class="notice">Invite staff directly with a username and role. They receive an email to set their password, then sign in here using their username.</div>
 <div class="section-head"><h2>Pending access requests</h2><span class="pill gold">${pendingRequests.length} awaiting review</span></div>
 <div class="card">${pendingRequests.map(r=>`<div class="check-row"><div style="flex:1"><strong>${esc(r.email)}</strong><small>Requested ${dateText(r.requested_at)}</small></div><select id="role-${r.id}" style="width:120px"><option value="staff">Staff</option><option value="manager">Manager</option></select><button class="success" onclick="reviewSignup('${r.id}','approve')">Approve</button><button class="danger" onclick="reviewSignup('${r.id}','reject')">Reject</button></div>`).join("")||'<div class="empty">No pending requests.</div>'}</div>
 <div class="section-head"><h2>Current team</h2><span class="pill">${members.length} members</span></div>
 <div class="card">${members.map(m=>{
  const name=usernames.get(m.user_id)||"Not assigned";
  const canChange=m.role!=="owner"&&m.user_id!==user.id&&(isOwner()||m.role!=="admin");
  return `<div class="check-row"><div style="flex:1;min-width:130px"><strong>${esc(m.email||m.user_id)}</strong><small>Username: ${esc(name)} · Member since ${dateText(m.created_at)}</small></div><span class="pill ${m.role==="owner"?"gold":""}">${esc(m.role)}</span>
  <div class="actions">${m.role!=="owner"?`<button onclick="changeUsername('${m.user_id}','${esc(name==="Not assigned"?"":name)}')">Username</button>`:""}
  ${canChange?`<select style="width:110px" onchange="changeRole('${m.user_id}',this.value)"><option value="">Change role</option><option value="staff">Staff</option><option value="manager">Manager</option>${isOwner()?'<option value="admin">Admin</option>':""}</select>`:""}</div></div>`;
 }).join("")}</div>
 <div class="notice warning" style="margin-top:15px">Only the Owner can appoint or change an Admin. Never share passwords between staff accounts.</div>`;
}
async function reviewSignup(requestId,action){
 if(!isAdmin())return toast("Administrator access required");
 let role="staff";
 if(action==="approve"){role=$("role-"+requestId)?.value||"staff";if(!confirm(`Approve this account as ${role}?`))return}
 else if(!confirm("Reject this access request?"))return;
 const {error}=await db.rpc("admin_review_signup",{p_request_id:requestId,p_action:action,p_role:role});
 if(error)return toast(error.message);toast(action==="approve"?"Account approved":"Request rejected");go("team");
}
async function renderSettings(){
 return `<div class="grid two"><div class="card"><div class="eyebrow">WORKSPACE</div><h2>Chapmans Bar</h2><p class="muted small">Rutherglen · Bar Stock AI</p><p class="small">Workspace ID: ${esc(workspaceId)}</p></div>
 <div class="card"><div class="eyebrow">ACCOUNT</div><h2>${esc(user.email)}</h2><p class="muted small">Role: ${esc(userRole)}</p><button onclick="showRecovery()">Password recovery</button></div></div>
 <div class="section-head"><h2>Security reminders</h2></div><div class="notice warning">Never store alarm codes, safe combinations, till access codes or payment terminal security codes in this website. Never expose a Supabase service-role key in this file.</div>
 <div class="section-head"><h2>Authentication</h2></div><div class="card"><p class="muted small">Username login is provided by the username-login Edge Function. New self-registrations require email confirmation and administrator approval.</p><button onclick="signOut()">Sign out</button></div>`;
}
