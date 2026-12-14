/* Best-effort audit writer. Database RLS checks workspace membership and actor identity. */
async function recordAudit(action,entityType,entityId=null,details={}){
 if(!user||!workspaceId)return;
 const {error}=await db.from("audit_log").insert({
  workspace_id:workspaceId,actor_user_id:user.id,action,entity_type:entityType,
  entity_id:entityId,details:details&&typeof details==="object"?details:{value:String(details)}
 });
 if(error)console.warn("Audit entry could not be written:",error.message);
}
/* BAR STOCK AI — Admin audit trail
 * Read-only view of existing public.audit_log. RLS restricts this table to workspace admins.
 */
async function renderAuditLog(){
 if(!isAdmin())return '<div class="notice error">Administrator access required.</div>';
 const {data,error}=await db.from("audit_log").select("id,actor_user_id,action,entity_type,entity_id,details,created_at").eq("workspace_id",workspaceId).order("created_at",{ascending:false}).limit(200);
 if(error)return '<div class="notice error">Audit history could not be loaded: '+esc(error.message)+'</div>';
 const rows=(data||[]).map(entry=>{
  const details=entry.details&&typeof entry.details==="object"?JSON.stringify(entry.details):String(entry.details||"");
  return '<div class="check-row"><div style="flex:1;min-width:180px"><strong>'+esc(String(entry.action||"Activity").replaceAll("_"," "))+'</strong><small>'+esc(entry.entity_type||"workspace")+(entry.entity_id?' · '+esc(entry.entity_id):'')+'</small><small>'+esc(details)+'</small></div><div class="muted small">'+dateText(entry.created_at)+'</div></div>';
 }).join("");
 return '<div class="section-head"><div><h2>Activity history</h2><p class="muted small">Administrative audit entries for this workspace.</p></div><button onclick="go(&#39;audit&#39;)">↻ Refresh</button></div>'+
 '<div class="notice">Audit entries are supplementary records. They do not replace supplier invoices, statutory records, incident books or other formal documents.</div>'+
 '<div class="card">'+(rows||'<div class="empty">No audit entries have been recorded yet. As actions are logged, they will appear here.</div>')+'</div>';
}
