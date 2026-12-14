/* BAR STOCK AI — Safety & Compliance checklist
 * Uses existing ops_tasks and ops_task_checks tables.
 */
async function renderCompliance(){
 if(!currentShift){
  return '<div class="card"><div class="eyebrow">SAFETY & COMPLIANCE</div><h2>No active shift</h2><p class="muted">Open today’s shift before completing safety checks.</p><button class="primary" onclick="go(&#39;operations&#39;)">Open daily operations</button></div>';
 }
 await seedTasks();
 const results=await Promise.all([
  db.from("ops_tasks").select("*").eq("workspace_id",workspaceId).eq("section","Safety & compliance").eq("active",true).order("sort_order"),
  db.from("ops_task_checks").select("*").eq("shift_id",currentShift.id)
 ]);
 const taskResult=results[0],checkResult=results[1];
 if(taskResult.error||checkResult.error)return '<div class="notice error">'+esc(taskResult.error?.message||checkResult.error?.message)+'</div>';
 const rows=(taskResult.data||[]).filter(t=>t.shift_type==="all"||t.shift_type===currentShift.shift_type),checks=checkResult.data||[];
 const completed=rows.filter(t=>checks.some(c=>c.task_id===t.id&&c.completed)).length;
 const items=rows.map(t=>{
  const c=checks.find(x=>x.task_id===t.id);
  return '<div class="check-row"><input type="checkbox" '+(c?.completed?'checked':'')+' onchange="toggleComplianceTask(&#39;'+t.id+'&#39;,this.checked)"><label><strong>'+esc(t.title)+'</strong><small>'+esc(t.instructions||'')+'</small>'+(c?.completed?'<small>Completed '+dateText(c.completed_at)+'</small>':'')+'</label></div>';
 }).join("");
 return '<div class="card"><div class="section-head"><div><div class="eyebrow">LIVE SHIFT CHECKS</div><h2>Safety & compliance</h2></div><span class="pill">'+completed+'/'+rows.length+' complete</span></div>'+
 '<p class="muted small">These are operational reminders, not a substitute for required training, statutory records or the venue’s formal compliance procedures.</p>'+
 (items||'<div class="empty">No safety checks are configured yet.</div>')+
 '<div class="notice warning">Record incidents, refusals and hazards using the venue’s approved reporting process. Escalate urgent risks to the duty manager.</div>'+
 '<button onclick="go(&#39;operations&#39;)">Open full shift checklist</button></div>';
}
async function toggleComplianceTask(taskId,checked){
 if(!currentShift)return toast("Open a shift first");
 const {data:existing,error:lookupError}=await db.from("ops_task_checks").select("id").eq("shift_id",currentShift.id).eq("task_id",taskId).maybeSingle();
 if(lookupError)return toast(lookupError.message);
 const payload={completed:checked,completed_by:checked?user.id:null,completed_at:checked?new Date().toISOString():null};
 const result=existing
  ?await db.from("ops_task_checks").update(payload).eq("id",existing.id)
  :await db.from("ops_task_checks").insert({workspace_id:workspaceId,shift_id:currentShift.id,task_id:taskId,...payload});
 if(result.error)return toast(result.error.message);
 toast(checked?"Safety check completed":"Safety check reopened");
 go("compliance");
}
