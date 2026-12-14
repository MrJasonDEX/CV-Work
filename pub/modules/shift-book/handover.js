/* BAR STOCK AI — Shift book and handover management
 * Uses existing ops_handover_notes columns and workspace RLS.
 */
let handoverRecords=[];
async function renderHandover(){
 const {data,error}=await db.from("ops_handover_notes").select("*").eq("workspace_id",workspaceId).order("created_at",{ascending:false}).limit(200);
 if(error)return '<div class="notice error">'+esc(error.message)+'</div>';
 handoverRecords=data||[];
 const rows=handoverRecords.map(n=>'<div class="check-row handover-row" data-search="'+esc((n.title+" "+n.note).toLowerCase())+'" data-status="'+esc(n.status||"open")+'" data-priority="'+esc(n.priority||"normal")+'"><div style="flex:1;min-width:180px"><strong>'+esc(n.title)+'</strong><small>'+esc(n.note)+' · '+dateText(n.created_at)+'</small></div><span class="pill '+(n.priority==="urgent"||n.priority==="high"?"red":"")+'">'+esc(n.priority)+'</span><span class="pill '+(n.status==="resolved"?"green":n.status==="in_progress"?"":"red")+'">'+esc((n.status||"open").replaceAll("_"," "))+'</span>'+(isManager()?'<button onclick="updateHandover(\''+n.id+'\')">Update</button>':"")+'</div>').join("");
 return '<div class="card"><div class="eyebrow">SHIFT BOOK</div><h2>New handover note</h2><p class="muted small">Record anything the next shift or duty manager needs to know.</p><label>Title</label><input id="handoverTitle" maxlength="120" placeholder="What needs handed over?"><label>Details</label><textarea id="handoverNote" rows="3" maxlength="3000" placeholder="Add the details, action required and who has been informed."></textarea><label>Priority</label><select id="handoverPriority"><option value="normal">Normal</option><option value="low">Low</option><option value="high">High</option><option value="urgent">Urgent</option></select><button class="primary" style="margin-top:12px" onclick="saveHandover()">Save handover</button></div>'+
 '<div class="section-head"><h2>Shift handover history</h2><span class="pill">'+handoverRecords.length+' records</span></div>'+
 '<div class="toolbar"><input id="handoverSearch" placeholder="Search handover notes..." oninput="filterHandovers()"><select id="handoverStatusFilter" onchange="filterHandovers()"><option value="">All statuses</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select><select id="handoverPriorityFilter" onchange="filterHandovers()"><option value="">All priorities</option><option value="urgent">Urgent</option><option value="high">High</option><option value="normal">Normal</option><option value="low">Low</option></select></div>'+
 '<div class="card" id="handoverRows">'+(rows||'<div class="empty">No handover notes yet.</div>')+'</div>';
}
function filterHandovers(){
 const q=($("handoverSearch")?.value||"").toLowerCase(),status=$("handoverStatusFilter")?.value||"",priority=$("handoverPriorityFilter")?.value||"";
 document.querySelectorAll("#handoverRows .handover-row").forEach(row=>row.style.display=row.dataset.search.includes(q)&&(!status||row.dataset.status===status)&&(!priority||row.dataset.priority===priority)?"":"none");
}
async function saveHandover(){
 const title=$("handoverTitle").value.trim(),note=$("handoverNote").value.trim();
 if(!title||!note)return toast("Enter a title and note");
 const priority=$("handoverPriority").value;
 const {error}=await db.from("ops_handover_notes").insert({workspace_id:workspaceId,shift_id:currentShift?.id||null,title,note,priority,created_by:user.id});
 if(error)return toast(error.message);
 await recordAudit("handover_created","handover",null,{title,priority});
 toast("Handover saved");go("handover");
}
async function updateHandover(id){
 if(!isManager())return toast("Manager access required");
 const status=prompt("Set handover status: open, in_progress or resolved","in_progress");
 if(!["open","in_progress","resolved"].includes(status))return;
 const resolved=status==="resolved";
 const {error}=await db.from("ops_handover_notes").update({
  status,resolved_by:resolved?user.id:null,resolved_at:resolved?new Date().toISOString():null
 }).eq("id",id).eq("workspace_id",workspaceId);
 if(error)return toast("Could not update handover: "+error.message);
 await recordAudit("handover_status_changed","handover",id,{status});
 toast("Handover status updated");go("handover");
}
