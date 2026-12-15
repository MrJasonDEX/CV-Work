/* BAR STOCK AI — area-based stocktake sessions */
const STOCKTAKE_DB_NAME="bar-stock-ai-offline";
const STOCKTAKE_STORE="counts";
function stocktakeDb(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(STOCKTAKE_DB_NAME,1);
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STOCKTAKE_STORE))request.result.createObjectStore(STOCKTAKE_STORE,{keyPath:"client_id"});};
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
}
async function queueStocktakeCount(entry){
 const database=await stocktakeDb();
 await new Promise((resolve,reject)=>{const tx=database.transaction(STOCKTAKE_STORE,"readwrite");tx.objectStore(STOCKTAKE_STORE).put(entry);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
 database.close();
}
async function pendingStocktakeCounts(){
 const database=await stocktakeDb();
 const rows=await new Promise((resolve,reject)=>{const tx=database.transaction(STOCKTAKE_STORE,"readonly");const req=tx.objectStore(STOCKTAKE_STORE).getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);});
 database.close();return rows;
}
async function removePendingStocktakeCount(id){
 const database=await stocktakeDb();
 await new Promise((resolve,reject)=>{const tx=database.transaction(STOCKTAKE_STORE,"readwrite");tx.objectStore(STOCKTAKE_STORE).delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
 database.close();
}
let activeStocktakeId=null,stocktakeAreas=[],stocktakeRows=[],stocktakeFilter="";
async function renderStocktakeWorkspace(){
 const [areaResult,sessionResult]=await Promise.all([
  db.from("storage_areas").select("id,name,sort_order").eq("workspace_id",workspaceId).order("sort_order").order("name"),
  db.from("stocktakes").select("id,type,area_id,status,started_at,note").eq("workspace_id",workspaceId).in("status",["in_progress","submitted"]).order("started_at",{ascending:false})
 ]);
 if(areaResult.error||sessionResult.error)return '<div class="notice error">Could not load stocktake: '+esc((areaResult.error||sessionResult.error).message)+'</div>';
 stocktakeAreas=areaResult.data||[];
 const sessions=sessionResult.data||[];
 const canManage=["owner","admin","manager"].includes(userRole);
 return `<div class="section-head"><div><h2>Stocktake</h2><p class="muted small">Count by cellar, bar, store room or any area in your venue.</p></div><span class="pill" id="stocktakeSyncStatus">Online</span></div>
 <div class="card"><h3>Start a stocktake</h3><div class="form-grid"><div><label>Count type</label><select id="stocktakeType" onchange="toggleStocktakeArea()"><option value="full">Full venue count</option><option value="partial">One area</option></select></div><div id="stocktakeAreaWrap" class="hidden"><label>Area</label><select id="stocktakeArea"><option value="">Choose area</option>${stocktakeAreas.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join("")}</select></div><div class="full"><label>Note (optional)</label><input id="stocktakeNote" placeholder="e.g. Sunday close"></div></div>
 <div class="toolbar"><button class="primary" onclick="startStocktakeSession()" ${canManage?"":"disabled"}>Start stocktake</button></div>
 ${canManage?'<div class="form-grid"><div><label>New storage area</label><input id="newStocktakeArea" placeholder="e.g. Main bar"></div><div class="align-end"><button onclick="createStocktakeArea()">Add area</button></div></div>':''}
 </div>
 <div class="card"><h3>Active counts</h3>${sessions.length?sessions.map(s=>`<div class="check-row"><div><strong>${s.type==="full"?"Full venue":esc(stocktakeAreas.find(a=>a.id===s.area_id)?.name||"Area")} stocktake</strong><div class="muted small">${dateText(s.started_at)} · ${esc(s.status)}</div></div><button class="primary" onclick="openStocktakeSession('${s.id}')">Continue</button></div>`).join(""):'<div class="empty">No active stocktakes.</div>'}</div>
 <div id="stocktakeSessionContent"></div>`;
}
function toggleStocktakeArea(){ $("stocktakeAreaWrap")?.classList.toggle("hidden",$("stocktakeType")?.value!=="partial"); }
async function createStocktakeArea(){
 const name=$("newStocktakeArea")?.value.trim();if(!name)return toast("Enter an area name");
 const {error}=await db.from("storage_areas").insert({workspace_id:workspaceId,name,sort_order:stocktakeAreas.length});
 if(error)return toast(error.message);toast("Area added");go("stocktake");
}
async function startStocktakeSession(){
 const type=$("stocktakeType")?.value,area=$("stocktakeArea")?.value||null;
 if(type==="partial"&&!area)return toast("Choose an area");
 const {data,error}=await db.rpc("start_stocktake",{p_workspace_id:workspaceId,p_type:type,p_area_id:area,p_note:$("stocktakeNote")?.value||null});
 if(error)return toast(error.message);await openStocktakeSession(data);
}
async function openStocktakeSession(id){
 activeStocktakeId=id;
 const root=$("stocktakeSessionContent");if(!root)return;
 const [sessionResult,countResult,areaMapResult]=await Promise.all([
  db.from("stocktakes").select("id,type,area_id,status,note").eq("id",id).single(),
  db.from("stocktake_counts").select("id,product_id,expected_qty,counted_qty,counted_by,counted_at,note").eq("stocktake_id",id),
  db.from("product_areas").select("product_id,area_id,sort_order").eq("workspace_id",workspaceId)
 ]);
 const error=sessionResult.error||countResult.error||areaMapResult.error;
 if(error){root.innerHTML='<div class="notice error">'+esc(error.message)+'</div>';return}
 const session=sessionResult.data,counts=countResult.data||[],maps=areaMapResult.data||[];
 stocktakeRows=counts.map(c=>({...c,product:products.find(p=>p.id===c.product_id)})).filter(c=>c.product);
 const counted=stocktakeRows.filter(c=>Number(c.counted_qty)!==Number(c.expected_qty)||c.counted_at).length;
 const total=stocktakeRows.length,pct=total?Math.round(counted/total*100):0;
 root.innerHTML=`<div class="card"><div class="section-head"><div><h3>${session.type==="full"?"Full venue stocktake":"Area stocktake"}</h3><p class="muted small">${esc(session.status)} · ${counted} of ${total} counted</p></div><span class="pill">${pct}%</span></div><div class="progress" style="height:10px"><div class="progress-bar" style="width:${pct}%"></div></div>
 <div class="toolbar"><input id="stocktakeSearch" placeholder="Search products" oninput="filterStocktakeRows()"><select id="stocktakeCategory" onchange="filterStocktakeRows()"><option value="">All categories</option>${[...new Set(stocktakeRows.map(r=>r.product.category).filter(Boolean))].sort().map(x=>`<option>${esc(x)}</option>`).join("")}</select><label class="check-row"><input id="stocktakeUncounted" type="checkbox" onchange="filterStocktakeRows()"> Uncounted only</label></div>
 <div class="stocktake-count-list">${stocktakeRows.map(row=>{
  const area=maps.filter(m=>m.product_id===row.product_id).map(m=>stocktakeAreas.find(a=>a.id===m.area_id)?.name).filter(Boolean).join(", ")||"Unassigned";
  return `<article class="card stocktake-product" data-name="${esc(row.product.name.toLowerCase())}" data-category="${esc(row.product.category||"")}" data-area="${esc(area)}"><div class="section-head"><div><strong>${esc(row.product.name)}</strong><div class="muted small">${esc(row.product.category||"Uncategorised")} · ${esc(area)} · Expected ${row.expected_qty}</div></div><span class="pill">${row.counted_at?"Counted":"To count"}</span></div><div class="stocktake-counter"><button aria-label="Decrease count" onclick="adjustStocktakeCount('${row.product_id}',-1)">−</button><input id="stocktake-${row.product_id}" inputmode="decimal" type="number" min="0" step="0.01" value="${row.counted_at?row.counted_qty:""}" placeholder="Count" onchange="saveStocktakeEntry('${row.product_id}',this.value)"><button aria-label="Increase count" onclick="adjustStocktakeCount('${row.product_id}',1)">+</button></div><div class="stocktake-fractions"><button onclick="setStocktakeFraction('${row.product_id}',0.25)">¼</button><button onclick="setStocktakeFraction('${row.product_id}',0.5)">½</button><button onclick="setStocktakeFraction('${row.product_id}',0.75)">¾</button></div></article>`;
 }).join("")}</div>
 ${session.status==="in_progress"?'<div class="toolbar"><button onclick="submitStocktakeSession()">Submit for manager review</button></div>':''}
 ${["owner","admin","manager"].includes(userRole)&&session.status!=="completed"?'<div class="toolbar"><button class="primary" onclick="completeStocktakeSession()">Complete stocktake</button></div>':''}
 </div>`;
 await syncStocktakeQueue();
}
function filterStocktakeRows(){
 const q=($("stocktakeSearch")?.value||"").toLowerCase(),cat=$("stocktakeCategory")?.value||"",uncounted=$("stocktakeUncounted")?.checked;
 document.querySelectorAll(".stocktake-product").forEach(card=>{const id=card.querySelector("input[id^='stocktake-']")?.id.replace("stocktake-","");const row=stocktakeRows.find(r=>r.product_id===id);card.hidden=!(card.dataset.name.includes(q)&&(!cat||card.dataset.category===cat)&&(!uncounted||!row?.counted_at));});
}
function adjustStocktakeCount(id,delta){const field=$("stocktake-"+id);const value=Number(field.value||0)+delta;field.value=String(Math.max(0,value));saveStocktakeEntry(id,field.value);}
function setStocktakeFraction(id,value){const field=$("stocktake-"+id);field.value=String(value);saveStocktakeEntry(id,field.value);}
async function saveStocktakeEntry(productId,value){
 if(value===""||!Number.isFinite(Number(value))||Number(value)<0)return toast("Enter a valid non-negative count");
 const entry={stocktake_id:activeStocktakeId,product_id:productId,counted_qty:Number(value),client_id:crypto.randomUUID(),note:null,created_at:new Date().toISOString()};
 await queueStocktakeCount(entry);await syncStocktakeQueue();
}
async function syncStocktakeQueue(){
 const badge=$("stocktakeSyncStatus");const queued=await pendingStocktakeCounts();
 if(!navigator.onLine){if(badge)badge.textContent="Offline · "+queued.length+" waiting";return}
 for(const item of queued){
  const {error}=await db.rpc("save_stocktake_count",{p_stocktake_id:item.stocktake_id,p_product_id:item.product_id,p_counted_qty:item.counted_qty,p_client_id:item.client_id,p_note:item.note});
  if(error){if(badge)badge.textContent="Sync paused · "+queued.length+" waiting";return}
  await removePendingStocktakeCount(item.client_id);
 }
 const left=await pendingStocktakeCounts();if(badge)badge.textContent=left.length?"Sync pending · "+left.length:"All counts saved";
 if(activeStocktakeId&&left.length===0){const root=$("stocktakeSessionContent");if(root)await openStocktakeSession(activeStocktakeId);}
}
async function submitStocktakeSession(){if(!activeStocktakeId)return;await syncStocktakeQueue();const pending=await pendingStocktakeCounts();if(pending.length)return toast("Wait for offline counts to sync");const {error}=await db.rpc("submit_stocktake",{p_stocktake_id:activeStocktakeId});if(error)return toast(error.message);toast("Submitted for review");await openStocktakeSession(activeStocktakeId);}
async function completeStocktakeSession(){if(!activeStocktakeId)return;if(!confirm("Apply every count to live stock levels and complete this stocktake?"))return;await syncStocktakeQueue();const pending=await pendingStocktakeCounts();if(pending.length)return toast("Wait for offline counts to sync");const {error}=await db.rpc("complete_stocktake",{p_stocktake_id:activeStocktakeId});if(error)return toast(error.message);toast("Stocktake completed");await refreshData();go("stocktake");}
window.addEventListener("online",()=>syncStocktakeQueue());
window.addEventListener("offline",()=>{const badge=$("stocktakeSyncStatus");if(badge)badge.textContent="Offline";});
