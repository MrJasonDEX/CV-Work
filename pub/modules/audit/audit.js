/* Audit writes use the controlled database function; actor identity comes from auth.uid(). */
async function recordAudit(action,entityType,entityId=null,details={}){
 if(!user||!workspaceId)return false;
 const safeDetails=details&&typeof details==="object"&&!Array.isArray(details)?details:{value:String(details??"")};
 try{
  const {error}=await db.rpc("record_audit_event",{
   p_workspace_id:workspaceId,p_action:action,p_entity_type:entityType,
   p_entity_id:entityId,p_details:safeDetails
  });
  if(error){console.warn("Audit entry could not be written:",error.message);return false;}
  return true;
 }catch(error){
  console.warn("Audit entry could not be written:",error?.message||error);
  return false;
 }
}
async function renderAuditLog(){
 const managerView=!isAdmin()&&userRole==="manager";
 if(!isAdmin()&&!managerView)return '<div class="notice error">Administrator or manager access required.</div>';
 let data,error;
 if(managerView){
  const result=await db.rpc("get_manager_audit_log",{p_workspace_id:workspaceId});
  data=result.data;error=result.error;
 }else{
  const result=await db.from("audit_log").select("id,actor_user_id,action,entity_type,entity_id,details,created_at").eq("workspace_id",workspaceId).order("created_at",{ascending:false}).limit(200);
  data=result.data;error=result.error;
 }
 if(error)return '<div class="notice error">Audit history could not be loaded: '+esc(error.message)+'</div>';
 const rows=(data||[]).map(entry=>{
  const details=!managerView&&entry.details&&typeof entry.details==="object"?JSON.stringify(entry.details):"";
  const entity=managerView?esc(entry.entity_type||"workspace"):esc(entry.entity_type||"workspace")+(entry.entity_id?' · '+esc(entry.entity_id):"");
  return '<div class="check-row"><div style="flex:1;min-width:180px"><strong>'+esc(String(entry.action||"Activity").replaceAll("_"," "))+'</strong><small>'+entity+'</small>'+
   (details?'<small>'+esc(details)+'</small>':"")+'</div><div class="muted small">'+dateText(entry.created_at)+'</div></div>';
 }).join("");
 return '<div class="section-head"><div><h2>Activity history</h2><p class="muted small">'+(managerView?"Limited operational activity for this workspace.":"Administrative audit entries for this workspace.")+'</p></div><button onclick="go(&#39;audit&#39;)">↻ Refresh</button></div>'+
 '<div class="notice">Audit entries are supplementary records. They do not replace supplier invoices, statutory records, incident books or other formal documents.</div>'+
 '<div class="card">'+(rows||'<div class="empty">No audit entries have been recorded yet. As actions are logged, they will appear here.</div>')+'</div>';
}
