import { renderPageHeading } from "../../shared/page-heading.js";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dateLabel=v=>v?new Date(v).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"}):"—";
const money=v=>new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(Number(v||0));
const managers=["owner","admin","manager"];
const sections=[
 ["checklists","Shift checks","bi-clipboard-check"],["handovers","Handovers","bi-arrow-left-right"],["tasks","Tasks","bi-list-task"],
 ["maintenance","Maintenance","bi-tools"],["incidents","Incidents","bi-shield-exclamation"],["cashup","Cash-up","bi-cash-coin"]
];
export async function renderOperationsPage(root,client,companyId,venue,role,user){
 const canManage=managers.includes(role);
 if(!venue){root.innerHTML=renderPageHeading("Daily operations","Opening, closing and shift records.")+'<div class="ops-empty">No venue is assigned to your account yet.</div>';return;}
 let active="checklists",data={},message="";
 const specs={
  checklists:{table:"shift_checklists",order:"created_at",fields:"id,name,checklist_type,items,is_active,created_at"},
  runs:{table:"shift_checklist_runs",order:"started_at",fields:"id,checklist_name,checklist_type,items,status,started_by,started_at,completed_at,notes"},
  handovers:{table:"handover_notes",order:"created_at",fields:"id,title,body,category,priority,status,created_by,created_at"},
  tasks:{table:"operational_tasks",order:"due_at",fields:"id,title,description,category,priority,status,assigned_to,due_at,created_by,completed_at,is_recurring,recurrence"},
  maintenance:{table:"maintenance_requests",order:"created_at",fields:"id,title,description,area,priority,status,reported_by,assigned_to,due_on,resolution_notes"},
  incidents:{table:"incident_records",order:"occurred_at",fields:"id,incident_type,occurred_at,location,description,action_taken,severity,status,reported_by"},
  cashup:{table:"cashup_records",order:"business_date",fields:"id,business_date,till_total,cash_counted,card_total,paid_outs,expected_cash,variance,notes,status,completed_by"}
 };
 async function load(){
  const names=Object.keys(specs);
  const results=await Promise.all(names.map(k=>client.from(specs[k].table).select(specs[k].fields).eq("company_id",companyId).eq("venue_id",venue.id).order(specs[k].order,{ascending:false}).limit(50)));
  for(let i=0;i<names.length;i++){if(results[i].error)throw results[i].error;data[names[i]]=results[i].data||[];}
 }
 const notify=(text,ok=false)=>{message=text;const el=root.querySelector("#ops-feedback");if(el){el.textContent=text;el.className="ops-feedback"+(ok?" is-success":"");}};
 const field=(label,name,type="text",required=false,extra="")=>'<label>'+label+'<input name="'+name+'" type="'+type+'" '+(required?"required":"")+' '+extra+'></label>';
 const select=(label,name,options)=>'<label>'+label+'<select name="'+name+'">'+options.map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join("")+'</select></label>';
 const btn=(label,action,id,cls="ops-button")=>'<button type="button" class="'+cls+'" data-action="'+action+'" data-id="'+esc(id)+'">'+label+'</button>';
 const badge=(status)=>'<span class="ops-status ops-status--'+esc(status)+'">'+esc(String(status||"").replaceAll("_"," "))+'</span>';
 const empty=(txt)=>'<div class="ops-empty">'+txt+'</div>';
 const header=(title,sub,action)=>'<div class="ops-section-head"><div><h2>'+title+'</h2><p>'+sub+'</p></div>'+(action||"")+'</div>';
 function card(title,meta,body,actions=""){return '<article class="ops-card"><div class="ops-card-head"><div><h3>'+title+'</h3><p>'+meta+'</p></div></div><div class="ops-card-body">'+body+'</div>'+(actions?'<div class="ops-card-actions">'+actions+'</div>':"")+'</article>';}
 function draw(){
  const openTasks=(data.tasks||[]).filter(x=>x.status!=="completed"&&x.status!=="cancelled").length;
  const openMaintenance=(data.maintenance||[]).filter(x=>!["completed","cancelled"].includes(x.status)).length;
  const openIncidents=(data.incidents||[]).filter(x=>x.status!=="closed").length;
  root.innerHTML=renderPageHeading("Daily operations","Everything the team needs to open, run and close the venue.")+
   '<div class="ops-summary"><article><span>Open tasks</span><strong>'+openTasks+'</strong></article><article><span>Maintenance</span><strong>'+openMaintenance+'</strong></article><article><span>Incidents to review</span><strong>'+openIncidents+'</strong></article><article><span>Open handovers</span><strong>'+(data.handovers||[]).filter(x=>x.status!=="resolved").length+'</strong></article></div>'+
   '<nav class="ops-tabs" aria-label="Daily operations sections">'+sections.map(([k,t,i])=>'<button type="button" data-tab="'+k+'" class="'+(active===k?"is-active":"")+'"><i class="bi '+i+'"></i><span>'+t+'</span></button>').join("")+'</nav>'+
   '<div id="ops-feedback" class="ops-feedback" role="status" aria-live="polite">'+esc(message)+'</div><section class="ops-panel">'+renderActive()+'</section>';
 }
 function renderActive(){
  if(active==="checklists")return renderChecks();
  if(active==="handovers")return renderHandovers();
  if(active==="tasks")return renderTasks();
  if(active==="maintenance")return renderMaintenance();
  if(active==="incidents")return renderIncidents();
  return renderCashup();
 }
 function renderChecks(){
  const templates=data.checklists||[],runs=data.runs||[];
  return header("Opening & closing checks","Create reusable checklists and record each shift's sign-off.",canManage?'<button class="ops-button" data-action="show-form" data-form="checklist">+ New checklist</button>':"")+
   '<form id="ops-checklist-form" class="ops-form" hidden><h3>New checklist</h3>'+field("Checklist name","name","text",true)+select("Type","checklist_type",[["opening","Opening"],["closing","Closing"],["cleaning","Cleaning"],["food_safety","Food safety"],["other","Other"]])+'<label>Checklist items <textarea name="items" rows="5" required placeholder="Check front door and windows\nCheck cellar temperature\nComplete cleaning schedule"></textarea></label><button class="ops-button ops-button--primary">Save checklist</button></form>'+
   '<h3 class="ops-subheading">Your checklists</h3>'+(templates.length?'<div class="ops-list">'+templates.map(x=>card(esc(x.name),esc(x.checklist_type),'<p>'+x.items.length+' checks · '+(x.is_active?"Active":"Inactive")+'</p>',btn("Start check","start-check",x.id))).join("")+'</div>':empty("No checklists yet. Create your opening and closing routines."))+
   '<h3 class="ops-subheading">Recent shift records</h3>'+(runs.length?'<div class="ops-list">'+runs.map(x=>card(esc(x.checklist_name),dateLabel(x.started_at),badge(x.status)+' <span>'+x.items.filter(i=>i.done).length+'/'+x.items.length+' completed</span>',x.status==="in_progress"?btn("Continue","continue-check",x.id):"")).join("")+'</div>':empty("Completed and in-progress checks will appear here."));
 }
 function renderHandovers(){
  const rows=data.handovers||[];
  return header("Shift handovers","Leave clear notes for the next person taking over.",'<button class="ops-button" data-action="show-form" data-form="handover">+ Add handover</button>')+
   '<form id="ops-handover-form" class="ops-form" hidden><h3>New handover note</h3>'+field("Title","title","text",true)+select("Category","category",[["general","General"],["staff","Staff"],["stock","Stock"],["maintenance","Maintenance"],["customer","Customer"],["security","Security"],["cash","Cash"]])+select("Priority","priority",[["normal","Normal"],["low","Low"],["high","High"],["urgent","Urgent"]])+'<label>What does the next shift need to know?<textarea name="body" rows="4" required></textarea></label><button class="ops-button ops-button--primary">Save handover</button></form>'+
   (rows.length?'<div class="ops-list">'+rows.map(x=>card(esc(x.title),dateLabel(x.created_at)+' · '+esc(x.category),'<p>'+esc(x.body)+'</p>'+badge(x.status)+' '+badge(x.priority),x.status!=="resolved"?btn(x.status==="open"?"Acknowledge":"Mark resolved","handover-status",x.id):"")).join("")+'</div>':empty("No handover notes yet."));
 }
 function renderTasks(){
  const rows=data.tasks||[];
  return header("Shift tasks","Assign work, track progress and keep recurring jobs visible.",'<button class="ops-button" data-action="show-form" data-form="task">+ Add task</button>')+
   '<form id="ops-task-form" class="ops-form" hidden><h3>New task</h3>'+field("Task","title","text",true)+select("Category","category",[["general","General"],["cleaning","Cleaning"],["stock","Stock"],["maintenance","Maintenance"],["compliance","Compliance"],["customer","Customer"]])+select("Priority","priority",[["normal","Normal"],["low","Low"],["high","High"],["urgent","Urgent"]])+field("Due","due_at","datetime-local")+field("Assigned user ID (optional)","assigned_to")+'<label>Details<textarea name="description" rows="3"></textarea></label><button class="ops-button ops-button--primary">Create task</button></form>'+
   (rows.length?'<div class="ops-list">'+rows.map(x=>card(esc(x.title),esc(x.category)+' · '+(x.due_at?dateLabel(x.due_at):"No due date"),'<p>'+esc(x.description||"")+'</p>'+badge(x.status)+' '+badge(x.priority),x.status!=="completed"&&x.status!=="cancelled"?btn("Mark complete","task-complete",x.id):"")).join("")+'</div>':empty("No tasks on the board."));
 }
 function renderMaintenance(){
  const rows=data.maintenance||[];
  return header("Maintenance log","Report faults, record repairs and track outstanding jobs.",'<button class="ops-button" data-action="show-form" data-form="maintenance">+ Report issue</button>')+
   '<form id="ops-maintenance-form" class="ops-form" hidden><h3>Report maintenance</h3>'+field("Issue","title","text",true)+field("Area / equipment","area")+select("Priority","priority",[["normal","Normal"],["low","Low"],["high","High"],["urgent","Urgent"]])+field("Target date","due_on","date")+'<label>Description<textarea name="description" rows="3"></textarea></label><button class="ops-button ops-button--primary">Submit report</button></form>'+
   (rows.length?'<div class="ops-list">'+rows.map(x=>card(esc(x.title),esc(x.area||"Venue")+" · "+dateLabel(x.due_on),'<p>'+esc(x.description||"")+'</p>'+badge(x.status)+' '+badge(x.priority),!["completed","cancelled"].includes(x.status)?btn("Mark in progress / complete","maintenance-next",x.id):"")).join("")+'</div>':empty("No maintenance issues reported."));
 }
 function renderIncidents(){
  const rows=data.incidents||[];
  return header("Incident & accident log","Record accidents, near misses, customer and security incidents.",'<button class="ops-button" data-action="show-form" data-form="incident">+ Record incident</button>')+
   '<form id="ops-incident-form" class="ops-form" hidden><h3>New incident record</h3>'+select("Type","incident_type",[["accident","Accident"],["near_miss","Near miss"],["customer","Customer"],["security","Security"],["property","Property"],["other","Other"]])+select("Severity","severity",[["low","Low"],["moderate","Moderate"],["serious","Serious"],["critical","Critical"]])+field("Date and time","occurred_at","datetime-local")+field("Location","location")+'<label>What happened?<textarea name="description" rows="4" required></textarea></label><label>Immediate action taken<textarea name="action_taken" rows="3"></textarea></label><button class="ops-button ops-button--primary">Save incident securely</button></form>'+
   (rows.length?'<div class="ops-list">'+rows.map(x=>card(esc(x.incident_type),dateLabel(x.occurred_at)+' · '+esc(x.location||"Location not recorded"),'<p>'+esc(x.description)+'</p>'+badge(x.severity)+' '+badge(x.status),x.status!=="closed"&&canManage?btn("Close record","incident-close",x.id):"")).join("")+'</div>':empty("No incidents recorded."));
 }
 function renderCashup(){
  const rows=data.cashup||[];
  return header("Daily cash-up","Record takings, cash counted and any difference.",'<button class="ops-button" data-action="show-form" data-form="cashup">+ New cash-up</button>')+
   '<form id="ops-cashup-form" class="ops-form" hidden><h3>Cash-up record</h3>'+field("Business date","business_date","date",true)+field("Till total (£)","till_total","number",true,'step="0.01" min="0"')+field("Cash counted (£)","cash_counted","number",true,'step="0.01" min="0"')+field("Card total (£)","card_total","number",false,'step="0.01" min="0"')+field("Paid outs (£)","paid_outs","number",false,'step="0.01" min="0"')+field("Expected cash (£)","expected_cash","number",true,'step="0.01" min="0"')+'<label>Notes<textarea name="notes" rows="3"></textarea></label><button class="ops-button ops-button--primary">Save cash-up</button></form>'+
   (rows.length?'<div class="ops-list">'+rows.map(x=>card(new Date(x.business_date+"T12:00:00").toLocaleDateString("en-GB",{dateStyle:"medium"}),badge(x.status),'<div class="ops-money-grid"><span>Till '+money(x.till_total)+'</span><span>Cash '+money(x.cash_counted)+'</span><span>Card '+money(x.card_total)+'</span><strong>Variance '+money(x.variance)+'</strong></div>'+esc(x.notes||""),canManage&&x.status==="submitted"?btn("Approve","cashup-approve",x.id):"")).join("")+'</div>':empty("No cash-ups recorded yet."));
 }
 async function insert(table,payload){const {error}=await client.from(table).insert({...payload,company_id:companyId,venue_id:venue.id});if(error)throw error;await load();draw();notify("Saved successfully.",true);}
 async function update(table,id,payload){const {error}=await client.from(table).update(payload).eq("id",id).eq("company_id",companyId).eq("venue_id",venue.id);if(error)throw error;await load();draw();notify("Updated successfully.",true);}
 root.addEventListener("click",async e=>{
  const tab=e.target.closest("[data-tab]");if(tab){active=tab.dataset.tab;draw();return;}
  const action=e.target.closest("[data-action]");if(!action)return;
  const a=action.dataset.action,id=action.dataset.id;
  try{
   if(a==="show-form"){const f=root.querySelector("#ops-"+action.dataset.form+"-form");if(f){f.hidden=!f.hidden;f.scrollIntoView({behavior:"smooth",block:"center"});}return;}
   if(a==="start-check"||a==="continue-check"){
    let template=(data.checklists||[]).find(x=>x.id===id),run=(data.runs||[]).find(x=>x.id===id);
    if(a==="start-check"){const items=(template.items||[]).map((label,i)=>({id:String(i),label,done:false}));await insert("shift_checklist_runs",{checklist_id:template.id,checklist_name:template.name,checklist_type:template.checklist_type,items,status:"in_progress",started_by:user.id});return;}
    if(run){const items=run.items.map((item,i)=>'<label class="ops-check-item"><input type="checkbox" data-check-index="'+i+'" '+(item.done?"checked":"")+'><span>'+esc(item.label)+'</span></label>').join("");root.querySelector(".ops-panel").innerHTML=header(esc(run.checklist_name),"Complete each check, then sign off.")+'<form id="ops-run-form"><div class="ops-checklist-items">'+items+'</div><label>Shift notes<textarea name="notes" rows="3">'+esc(run.notes||"")+'</textarea></label><button class="ops-button ops-button--primary">Complete checklist</button><button type="button" class="ops-button" data-action="back-checks">Back</button></form>';root.querySelector("#ops-run-form").addEventListener("submit",async ev=>{ev.preventDefault();const updated=run.items.map((it,i)=>({...it,done:!!root.querySelector('[data-check-index="'+i+'"]')?.checked}));if(updated.some(x=>!x.done)&&!confirm("Some checks are incomplete. Sign off anyway?"))return;await update("shift_checklist_runs",run.id,{items:updated,status:updated.every(x=>x.done)?"completed":"needs_attention",completed_by:user.id,completed_at:new Date().toISOString(),notes:new FormData(ev.currentTarget).get("notes")});active="checklists";draw();});}
    return;
   }
   if(a==="back-checks"){active="checklists";draw();return;}
   if(a==="handover-status"){const row=data.handovers.find(x=>x.id===id);const status=row.status==="open"?"acknowledged":"resolved";await update("handover_notes",id,{status,...(status==="acknowledged"?{acknowledged_by:user.id}:{resolved_by:user.id}),updated_at:new Date().toISOString()});return;}
   if(a==="task-complete"){await update("operational_tasks",id,{status:"completed",completed_by:user.id,completed_at:new Date().toISOString(),updated_at:new Date().toISOString()});return;}
   if(a==="maintenance-next"){const row=data.maintenance.find(x=>x.id===id);const status=row.status==="reported"?"in_progress":"completed";await update("maintenance_requests",id,{status,completed_at:status==="completed"?new Date().toISOString():null,updated_at:new Date().toISOString()});return;}
   if(a==="incident-close"){await update("incident_records",id,{status:"closed",reviewed_by:user.id,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()});return;}
   if(a==="cashup-approve"){await update("cashup_records",id,{status:"approved",approved_by:user.id,approved_at:new Date().toISOString(),updated_at:new Date().toISOString()});return;}
  }catch(err){notify(err.message||"Something went wrong. Please try again.");}
 });
 const formMap={
  "ops-checklist-form":async f=>{const fd=new FormData(f);const items=String(fd.get("items")).split("\n").map(x=>x.trim()).filter(Boolean);if(!items.length)throw new Error("Add at least one checklist item.");await insert("shift_checklists",{name:fd.get("name"),checklist_type:fd.get("checklist_type"),items,created_by:user.id});},
  "ops-handover-form":async f=>{const fd=new FormData(f);await insert("handover_notes",{title:fd.get("title"),body:fd.get("body"),category:fd.get("category"),priority:fd.get("priority"),created_by:user.id});},
  "ops-task-form":async f=>{const fd=new FormData(f);await insert("operational_tasks",{title:fd.get("title"),description:fd.get("description"),category:fd.get("category"),priority:fd.get("priority"),due_at:fd.get("due_at")||null,assigned_to:fd.get("assigned_to")||null,created_by:user.id});},
  "ops-maintenance-form":async f=>{const fd=new FormData(f);await insert("maintenance_requests",{title:fd.get("title"),area:fd.get("area"),priority:fd.get("priority"),due_on:fd.get("due_on")||null,description:fd.get("description"),reported_by:user.id});},
  "ops-incident-form":async f=>{const fd=new FormData(f);await insert("incident_records",{incident_type:fd.get("incident_type"),severity:fd.get("severity"),occurred_at:fd.get("occurred_at")||new Date().toISOString(),location:fd.get("location"),description:fd.get("description"),action_taken:fd.get("action_taken"),reported_by:user.id});},
  "ops-cashup-form":async f=>{const fd=new FormData(f);await insert("cashup_records",{business_date:fd.get("business_date"),till_total:Number(fd.get("till_total")),cash_counted:Number(fd.get("cash_counted")),card_total:Number(fd.get("card_total")||0),paid_outs:Number(fd.get("paid_outs")||0),expected_cash:Number(fd.get("expected_cash")),notes:fd.get("notes"),completed_by:user.id,status:"submitted"});}
 };
 root.addEventListener("submit",async e=>{const handler=formMap[e.target.id];if(!handler)return;e.preventDefault();try{await handler(e.target);}catch(err){notify(err.message||"Could not save this record.");}});
 try{await load();draw();}catch(err){root.innerHTML=renderPageHeading("Daily operations","Your shift records.")+'<div class="ops-empty ops-error">Could not load daily operations: '+esc(err.message)+'</div>';}
}
