/* BAR STOCK AI — Maintenance tracking
 * Uses verified ops_maintenance columns and workspace-scoped RLS.
 */
async function renderMaintenance(){
 const [issueResult,memberResult]=await Promise.all([
  db.from("ops_maintenance").select("*").eq("workspace_id",workspaceId).order("created_at",{ascending:false}).limit(100),
  isManager()?db.from("workspace_members").select("user_id,email,role").eq("workspace_id",workspaceId):Promise.resolve({data:[],error:null})
 ]);
 if(issueResult.error||memberResult.error)return `<div class="notice error">${esc(issueResult.error?.message||memberResult.error?.message)}</div>`;
 const people=memberResult.data||[];
 const rows=(issueResult.data||[]).map(n=>`<div class="check-row" style="align-items:flex-start"><div style="flex:1;min-width:180px"><strong>${esc(n.title)}</strong><small>${esc(n.location||"No location")} · ${esc(n.description||"No description")} · Reported ${dateText(n.created_at)}</small><small>Assigned to: ${esc(people.find(p=>p.user_id===n.assigned_to)?.email||"Unassigned")}</small></div><span class="pill ${n.status==="completed"?"green":n.priority==="urgent"||n.priority==="high"?"red":""}">${esc(n.status||"reported")}</span>${isManager()?`<div style="display:flex;flex-direction:column;gap:6px;min-width:150px"><select aria-label="Assign maintenance issue" onchange="assignMaintenance('${n.id}',this.value)"><option value="">Unassigned</option>${people.map(p=>`<option value="${p.user_id}" ${p.user_id===n.assigned_to?"selected":""}>${esc(p.email||p.user_id)} · ${esc(p.role||"staff")}</option>`).join("")}</select><button onclick="updateMaintenance('${n.id}')">Update status</button></div>`:""}</div>`).join("");
 return `<div class="grid two"><div class="card"><h2>Report maintenance issue</h2><label>Issue</label><input id="maintTitle" maxlength="120" placeholder="e.g. Fridge not cooling"><label>Location</label><input id="maintLocation" maxlength="120" placeholder="Bar, cellar, kitchen..."><label>Description</label><textarea id="maintDescription" rows="3"></textarea><label>Priority</label><select id="maintPriority"><option>normal</option><option>low</option><option>high</option><option>urgent</option></select><button class="primary" style="margin-top:12px" onclick="saveMaintenance()">Report issue</button></div><div class="card"><div class="eyebrow">MAINTENANCE CONTROL</div><h2>Keep faults moving</h2><p class="muted small">Managers can assign each issue to a workspace team member and update its progress. Record urgent hazards through the venue's normal escalation procedure as well.</p><div class="check-row"><div><strong>Reported</strong><small>New issue awaiting review.</small></div></div><div class="check-row"><div><strong>In progress</strong><small>Work has started or a contractor has been contacted.</small></div></div><div class="check-row"><div><strong>Completed</strong><small>Issue resolved and completion recorded.</small></div></div></div></div>
 <div class="section-head"><h2>Reported issues</h2><span class="pill">${issueResult.data?.length||0} shown</span></div><div class="card">${rows||'<div class="empty">No maintenance issues reported.</div>'}</div>`;
}
async function saveMaintenance(){
 const title=$("maintTitle").value.trim();if(!title)return toast("Enter an issue title");
 const {error}=await db.from("ops_maintenance").insert({workspace_id:workspaceId,title,location:$("maintLocation").value,description:$("maintDescription").value,priority:$("maintPriority").value,status:"reported",reported_by:user.id});
 if(error)return toast(error.message);
 await recordAudit("maintenance_reported","maintenance",null,{title,priority:$("maintPriority").value,location:$("maintLocation").value});
 toast("Maintenance issue reported");go("maintenance");
}
async function assignMaintenance(id,memberId){
 if(!isManager())return toast("Manager access required");
 const {error}=await db.from("ops_maintenance").update({assigned_to:memberId||null}).eq("id",id).eq("workspace_id",workspaceId);
 if(error)return toast("Could not assign issue: "+error.message);
 await recordAudit("maintenance_assignment_changed","maintenance",id,{assigned_to:memberId||null});
 toast(memberId?"Maintenance issue assigned":"Assignment cleared");
 go("maintenance");
}
async function updateMaintenance(id){
 if(!isManager())return toast("Manager access required");
 const status=prompt("Enter status: reported, assigned, in_progress or completed","in_progress");
 if(!["reported","assigned","in_progress","completed"].includes(status))return;
 const resolved=status==="completed";
 const {error}=await db.from("ops_maintenance").update({
  status,
  completed_at:resolved?new Date().toISOString():null
 }).eq("id",id).eq("workspace_id",workspaceId);
 if(error)return toast("Could not update issue: "+error.message);
 await recordAudit("maintenance_status_changed","maintenance",id,{status});
 toast("Maintenance status updated");go("maintenance");
}
