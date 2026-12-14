/* BAR STOCK AI — Events & Functions module
 * Existing ops_events RLS allows workspace members to read and managers to manage.
 */
let eventRecords=[];
async function renderEvents(){
 const {data,error}=await db.from("ops_events").select("*").eq("workspace_id",workspaceId).order("starts_at",{ascending:true,nullsFirst:false}).limit(100);
 if(error)return '<div class="notice error">Could not load events: '+esc(error.message)+'</div>';
 const rows=data||[];
 eventRecords=rows;
 const eventRows=rows.map(e=>{
  const type=String(e.event_type||"other").replace(/_/g," ");
  const busy=String(e.expected_busy_level||"normal").replace(/_/g," ");
  return '<div class="check-row event-row" data-title="'+esc((e.title||"").toLowerCase())+'" data-type="'+esc(e.event_type||"other")+'" data-start="'+esc(e.starts_at||"")+'"><div style="flex:1;min-width:0"><strong>'+esc(e.title)+'</strong><small>'+esc(type)+' · '+(e.starts_at?dateText(e.starts_at):"Date not set")+' · '+esc(e.notes||"No staff notes")+'</small></div><span class="pill '+(busy==="very busy"||busy==="busy"?"red":"")+'">'+esc(busy)+'</span>'+(isManager()?'<div class="actions"><button onclick="openEventEdit(\''+e.id+'\')">Edit</button><button class="danger" onclick="deleteEvent(\''+e.id+'\')">Delete</button></div>':"")+'</div>';
 }).join("");
 const editor=isManager()?'<div class="card"><div class="eyebrow">VENUE DIARY</div><h2 id="eventFormTitle">Add an event or function</h2>'+
  '<p class="muted small">Record live entertainment, sports, quizzes, private functions and busy trading dates.</p>'+
  '<label>Event name</label><input id="eventTitle" maxlength="120" placeholder="e.g. Saturday live music">'+
  '<label>Event type</label><select id="eventType"><option value="live_music">Live music</option><option value="sports">Sport</option><option value="quiz">Quiz / games</option><option value="private_function">Private function</option><option value="community">Community event</option><option value="other">Other</option></select>'+
  '<label>Date and start time</label><input id="eventStarts" type="datetime-local">'+
  '<label>Expected busy level</label><select id="eventBusy"><option value="normal">Normal</option><option value="quiet">Quiet</option><option value="busy">Busy</option><option value="very_busy">Very busy</option></select>'+
  '<label>Staff notes</label><textarea id="eventNotes" rows="3" placeholder="Setup, timings, staffing notes and anything the next shift should know"></textarea>'+
  '<div class="actions"><button class="primary" style="margin-top:12px" onclick="saveEvent()">Save to venue diary</button><button id="eventCancelEdit" class="hidden" onclick="resetEventForm()">Cancel edit</button></div></div>':
  '<div class="notice">The venue diary is view-only for staff. Managers can add, edit or remove events and functions.</div>';
 return '<div class="grid two">'+editor+
  '<div class="card"><div class="eyebrow">PLANNING</div><h2>Using the venue diary</h2>'+
  '<div class="check-row"><div><strong>Plan ahead</strong><small>Record functions and entertainment as soon as they are confirmed.</small></div></div>'+
  '<div class="check-row"><div><strong>Prepare the team</strong><small>Use staff notes for setup, timings and service considerations.</small></div></div>'+
  '<div class="check-row"><div><strong>Flag busy dates</strong><small>Set the expected trading level so managers can plan the shift.</small></div></div>'+
  '<p class="muted small">This diary does not replace a confirmed rota or booking system.</p></div></div>'+
  '<div class="section-head"><h2>Upcoming and recorded events</h2><button onclick="go(\'events\')">↻ Refresh</button></div>'+
  '<div class="toolbar"><input id="eventSearch" placeholder="Search events and notes..." oninput="filterEvents()"><select id="eventRange" onchange="filterEvents()"><option value="upcoming">Upcoming</option><option value="all">All dates</option><option value="past">Past</option></select><select id="eventTypeFilter" onchange="filterEvents()"><option value="">All event types</option><option value="live_music">Live music</option><option value="sports">Sport</option><option value="quiz">Quiz / games</option><option value="private_function">Private function</option><option value="community">Community event</option><option value="other">Other</option></select></div>'+
  '<div class="card" id="eventList">'+(eventRows||'<div class="empty">No events have been added yet.</div>')+'</div>';
}
function filterEvents(){
 const q=($("eventSearch")?.value||"").trim().toLowerCase();
 const range=$("eventRange")?.value||"upcoming";
 const type=$("eventTypeFilter")?.value||"";
 const now=Date.now();
 document.querySelectorAll("#eventList .event-row").forEach(row=>{
  const start=row.dataset.start?new Date(row.dataset.start).getTime():NaN;
  const dateMatch=range==="all"||(range==="upcoming"&&(!Number.isFinite(start)||start>=now))||(range==="past"&&Number.isFinite(start)&&start<now);
  const textMatch=(row.dataset.title+" "+row.textContent.toLowerCase()).includes(q);
  const typeMatch=!type||row.dataset.type===type;
  row.style.display=dateMatch&&textMatch&&typeMatch?"":"none";
 });
}
function resetEventForm(){
 if(!$("eventTitle"))return;
 $("eventTitle").value="";$("eventType").value="live_music";$("eventStarts").value="";$("eventBusy").value="normal";$("eventNotes").value="";
 $("eventFormTitle").textContent="Add an event or function";
 $("eventCancelEdit").classList.add("hidden");
 $("eventTitle").dataset.editId="";
}
function openEventEdit(id){
 if(!isManager())return toast("Manager access required");
 const event=eventRecords.find(e=>e.id===id);
 if(!event)return toast("Event not found. Refresh and try again.");
 $("eventTitle").value=event.title||"";$("eventType").value=event.event_type||"other";
 if(event.starts_at){const d=new Date(event.starts_at);$("eventStarts").value=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")+"T"+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");}else $("eventStarts").value="";
 $("eventBusy").value=event.expected_busy_level||"normal";$("eventNotes").value=event.notes||"";
 $("eventFormTitle").textContent="Edit event";$("eventCancelEdit").classList.remove("hidden");$("eventTitle").dataset.editId=id;
 $("eventTitle").scrollIntoView({behavior:"smooth",block:"center"});
}
async function saveEvent(){
 if(!isManager())return toast("Manager access required");
 const title=$("eventTitle").value.trim();
 if(!title)return toast("Enter an event name");
 const localStart=$("eventStarts").value;
 let startsAt=null;
 if(localStart){const parsed=new Date(localStart);if(Number.isNaN(parsed.getTime()))return toast("Enter a valid event date and time");startsAt=parsed.toISOString();}
 const editId=$("eventTitle").dataset.editId||"";
 const payload={title,event_type:$("eventType").value,starts_at:startsAt,expected_busy_level:$("eventBusy").value,notes:$("eventNotes").value.trim()||null};
 const result=editId
  ?await db.from("ops_events").update(payload).eq("id",editId).eq("workspace_id",workspaceId)
  :await db.from("ops_events").insert({...payload,workspace_id:workspaceId,created_by:user.id});
 if(result.error)return toast("Could not save event: "+result.error.message);
 await recordAudit(editId?"event_updated":"event_created","event",editId||null,{title,event_type:payload.event_type,starts_at:startsAt});
 toast(editId?"Event updated":"Event added to the venue diary");go("events");
}
async function deleteEvent(id){
 if(!isManager())return toast("Manager access required");
 const event=eventRecords.find(e=>e.id===id);
 if(!event)return toast("Event not found. Refresh and try again.");
 if(!confirm("Delete "+event.title+" from the venue diary?"))return;
 const {error}=await db.from("ops_events").delete().eq("id",id).eq("workspace_id",workspaceId);
 if(error)return toast("Could not delete event: "+error.message);
 await recordAudit("event_deleted","event",id,{title:event.title});
 toast("Event deleted");go("events");
}
