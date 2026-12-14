/* BAR STOCK AI — Cleaning & hygiene
 * Daily cleaning checks use existing ops_tasks and ops_task_checks.
 * Follow the venue's cleaning schedule and product/COSHH instructions.
 */
async function renderCleaning(){
 if(!currentShift){
  return '<div class="card"><div class="eyebrow">CLEANING & HYGIENE</div><h2>No active shift</h2><p class="muted">Open today’s shift before recording cleaning checks.</p><button class="primary" onclick="go(&#39;operations&#39;)">Open daily operations</button></div>';
 }
 await seedTasks();
 const [taskResult,checkResult]=await Promise.all([
  db.from("ops_tasks").select("*").eq("workspace_id",workspaceId).eq("section","Cleaning & hygiene").eq("active",true).order("sort_order"),
  db.from("ops_task_checks").select("*").eq("shift_id",currentShift.id)
 ]);
 if(taskResult.error||checkResult.error)return '<div class="notice error">'+esc(taskResult.error?.message||checkResult.error?.message)+'</div>';
 const rows=(taskResult.data||[]).filter(t=>t.shift_type==="all"||t.shift_type===currentShift.shift_type),checks=checkResult.data||[];
 const completed=rows.filter(t=>checks.some(c=>c.task_id===t.id&&c.completed)).length;
 const items=rows.map(t=>{
  const c=checks.find(x=>x.task_id===t.id);
  return '<div class="check-row"><input type="checkbox" '+(c?.completed?'checked':'')+' onchange="toggleCleaningTask(&#39;'+t.id+'&#39;,this.checked)"><label><strong>'+esc(t.title)+'</strong><small>'+esc(t.instructions||'')+'</small>'+(c?.completed?'<small>Completed '+dateText(c.completed_at)+'</small>':'')+'</label></div>';
 }).join("");
 return '<div class="card"><div class="section-head"><div><div class="eyebrow">LIVE SHIFT CHECKS</div><h2>Cleaning & hygiene</h2></div><span class="pill">'+completed+'/'+rows.length+' complete</span></div>'+
 '<p class="muted small">Complete the checks relevant to this shift. Follow the venue cleaning schedule, product labels and COSHH guidance. Record any missed tasks or issues in the shift handover.</p>'+
 (items||'<div class="empty">No cleaning checks are configured yet.</div>')+
 '<div class="notice warning">Never mix cleaning chemicals. Use only approved products and follow the label, safety data and venue training. Report spills or exposure using the venue procedure.</div>'+
 '<button onclick="go(&#39;operations&#39;)">Open full shift checklist</button></div>';
}
async function toggleCleaningTask(taskId,checked){
 if(!currentShift)return toast("Open a shift first");
 const {data:existing,error:lookupError}=await db.from("ops_task_checks").select("id").eq("shift_id",currentShift.id).eq("task_id",taskId).maybeSingle();
 if(lookupError)return toast(lookupError.message);
 const payload={completed:checked,completed_by:checked?user.id:null,completed_at:checked?new Date().toISOString():null};
 const result=existing
  ?await db.from("ops_task_checks").update(payload).eq("id",existing.id)
  :await db.from("ops_task_checks").insert({workspace_id:workspaceId,shift_id:currentShift.id,task_id:taskId,...payload});
 if(result.error)return toast(result.error.message);
 toast(checked?"Cleaning check completed":"Cleaning check reopened");
 go("cleaning");
}
