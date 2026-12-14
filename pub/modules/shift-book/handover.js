/* BAR STOCK AI — Shift book handover actions
 * Uses existing ops_handover_notes columns; no schema changes.
 */
async function updateHandover(id){
 if(!isManager())return toast("Manager access required");
 const status=prompt("Set handover status: open, in_progress or resolved","in_progress");
 if(!["open","in_progress","resolved"].includes(status))return;
 const resolved=status==="resolved";
 const {error}=await db.from("ops_handover_notes").update({
  status,
  resolved_by:resolved?user.id:null,
  resolved_at:resolved?new Date().toISOString():null
 }).eq("id",id).eq("workspace_id",workspaceId);
 if(error)return toast("Could not update handover: "+error.message);
 await recordAudit("handover_status_changed","handover",id,{status});
 toast("Handover status updated");
 go("handover");
}
