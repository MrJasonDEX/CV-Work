/* BAR STOCK AI — Operations reports
 * Read-only reporting over verified workspace operations tables.
 * No stock valuation or product cost reporting is included.
 */
async function renderReports(){
 return '<div class="section-head"><div><h2>Operations reports</h2><p class="muted small">Shift activity, required task completion, handovers, maintenance and venue events.</p></div><select id="reportRange" onchange="loadOperationsReports()"><option value="7">Last 7 days</option><option value="30" selected>Last 30 days</option><option value="90">Last 90 days</option></select></div><div id="operationsReportContent"><div class="empty">Loading reports…</div></div>';
}
async function loadOperationsReports(){
 const root=$("operationsReportContent");if(!root)return;
 const days=Number($("reportRange")?.value||30);
 const since=new Date(Date.now()-days*86400000);
 const sinceDate=since.toISOString().slice(0,10),sinceIso=since.toISOString(),todayDate=new Date().toISOString().slice(0,10);
 const [shiftResult,checkResult,taskResult,handoverResult,maintenanceResult,eventResult,movementResult]=await Promise.all([
  db.from("ops_shifts").select("id,shift_date,shift_type,status,opened_at,closed_at").eq("workspace_id",workspaceId).gte("shift_date",sinceDate).lte("shift_date",todayDate).order("shift_date",{ascending:false}).limit(300),
  db.from("ops_task_checks").select("id,shift_id,task_id,completed,completed_at,created_at").eq("workspace_id",workspaceId).gte("created_at",sinceIso).limit(1500),
  db.from("ops_tasks").select("id,shift_type,required,active").eq("workspace_id",workspaceId).eq("active",true),
  db.from("ops_handover_notes").select("id,status,priority,created_at").eq("workspace_id",workspaceId).gte("created_at",sinceIso).limit(500),
  db.from("ops_maintenance").select("id,status,priority,created_at,completed_at").eq("workspace_id",workspaceId).gte("created_at",sinceIso).limit(500),
  db.from("ops_events").select("id,starts_at,event_type,expected_busy_level").eq("workspace_id",workspaceId).gte("starts_at",sinceIso).limit(500),
  db.from("stock_movements").select("id,movement_type,created_at").eq("workspace_id",workspaceId).gte("created_at",sinceIso).limit(1500)
 ]);
 const error=[shiftResult,checkResult,taskResult,handoverResult,maintenanceResult,eventResult,movementResult].find(r=>r.error);
 if(error){root.innerHTML='<div class="notice error">Could not load reports: '+esc(error.error.message)+'</div>';return}
 const shifts=shiftResult.data||[],checks=checkResult.data||[],templates=taskResult.data||[],handovers=handoverResult.data||[],maintenance=maintenanceResult.data||[],events=eventResult.data||[],movements=movementResult.data||[];
 const completedShifts=shifts.filter(s=>s.status==="completed").length;
 const requiredFor=shift=>templates.filter(t=>t.required&&(t.shift_type==="all"||t.shift_type===shift.shift_type));
 const expectedChecks=shifts.reduce((sum,shift)=>sum+requiredFor(shift).length,0);
 const completedChecks=shifts.reduce((sum,shift)=>sum+requiredFor(shift).filter(t=>checks.some(c=>c.shift_id===shift.id&&c.task_id===t.id&&c.completed)).length,0);
 const openHandovers=handovers.filter(n=>n.status!=="resolved").length;
 const openMaintenance=maintenance.filter(n=>n.status!=="completed").length;
 const movementTypes=[...new Set(movements.map(m=>m.movement_type))].sort();
 const movementSummary=movementTypes.map(type=>'<div class="check-row"><strong>'+esc(type.replaceAll("_"," "))+'</strong><span class="pill">'+movements.filter(m=>m.movement_type===type).length+'</span></div>').join("");
 const shiftRows=shifts.map(shift=>{
  const expected=requiredFor(shift);
  const done=expected.filter(t=>checks.some(c=>c.shift_id===shift.id&&c.task_id===t.id&&c.completed)).length;
  const pct=expected.length?Math.round(done/expected.length*100):0;
  return '<tr><td>'+esc(shift.shift_date)+'</td><td>'+esc(shift.shift_type)+'</td><td><span class="pill '+(shift.status==="completed"?"green":"")+'">'+esc(shift.status)+'</span></td><td>'+done+'/'+expected.length+'</td><td>'+pct+'%</td><td>'+dateText(shift.opened_at)+'</td></tr>';
 }).join("");
 root.innerHTML='<div class="grid">'+
  '<div class="card"><div class="stat-label">SHIFTS</div><div class="stat">'+shifts.length+'</div><div class="muted small">'+completedShifts+' completed</div></div>'+
  '<div class="card"><div class="stat-label">REQUIRED TASK COMPLETION</div><div class="stat">'+(expectedChecks?Math.round(completedChecks/expectedChecks*100):0)+'%</div><div class="muted small">'+completedChecks+'/'+expectedChecks+' required checks</div></div>'+
  '<div class="card"><div class="stat-label">OPEN HANDOVERS</div><div class="stat">'+openHandovers+'</div><div class="muted small">'+handovers.length+' recorded in period</div></div>'+
  '<div class="card"><div class="stat-label">OPEN MAINTENANCE</div><div class="stat">'+openMaintenance+'</div><div class="muted small">'+maintenance.length+' reported in period</div></div>'+
  '<div class="card"><div class="stat-label">EVENTS</div><div class="stat">'+events.length+'</div><div class="muted small">Starting in selected period</div></div>'+
  '<div class="card"><div class="stat-label">STOCK MOVEMENTS</div><div class="stat">'+movements.length+'</div><div class="muted small">Movement records in period</div></div></div>'+
  '<div class="grid two"><div class="card"><h2>Stock activity</h2>'+(movementSummary||'<div class="empty">No stock movements in this period.</div>')+'</div><div class="card"><h2>Operational snapshot</h2><div class="check-row"><span>Shift completion</span><strong>'+(shifts.length?Math.round(completedShifts/shifts.length*100):0)+'%</strong></div><div class="check-row"><span>Required task completion</span><strong>'+(expectedChecks?Math.round(completedChecks/expectedChecks*100):0)+'%</strong></div><div class="check-row"><span>Handovers resolved</span><strong>'+(handovers.length?handovers.length-openHandovers:0)+'/'+handovers.length+'</strong></div><div class="check-row"><span>Maintenance completed</span><strong>'+(maintenance.length?maintenance.length-openMaintenance:0)+'/'+maintenance.length+'</strong></div></div></div>'+
  '<div class="section-head"><h2>Shift history</h2><span class="muted small">Required tasks compared with each shift template</span></div>'+
  '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Shift</th><th>Status</th><th>Tasks</th><th>Completion</th><th>Opened</th></tr></thead><tbody>'+(shiftRows||'<tr><td colspan="6" class="empty">No shifts recorded in this period.</td></tr>')+'</tbody></table></div>'+
  '<p class="muted small">Reports reflect records available to this workspace and the selected date range. They are operational summaries, not statutory or financial reports.</p>';
}
