/* BAR STOCK AI — Events & Functions module
 * Uses the existing public.ops_events table. No schema changes.
 */
async function renderEvents(){
 const {data,error}=await db.from("ops_events").select("*").eq("workspace_id",workspaceId).order("starts_at",{ascending:true,nullsFirst:false}).limit(100);
 if(error)return '<div class="notice error">Could not load events: '+esc(error.message)+'</div>';
 const rows=data||[];
 const eventRows=rows.map(e=>{
  const type=String(e.event_type||"other").replace(/_/g," ");
  const busy=String(e.expected_busy_level||"normal").replace(/_/g," ");
  return '<div class="check-row"><div style="flex:1;min-width:0"><strong>'+esc(e.title)+'</strong><small>'+esc(type)+' · '+(e.starts_at?dateText(e.starts_at):"Date not set")+' · '+esc(e.notes||"No staff notes")+'</small></div><span class="pill '+(busy==="very busy"||busy==="busy"?"red":"")+'">'+esc(busy)+'</span></div>';
 }).join("");
 return '<div class="grid two">'+
  '<div class="card"><div class="eyebrow">VENUE DIARY</div><h2>Add an event or function</h2>'+
  '<p class="muted small">Record live entertainment, sports, quizzes, private functions and busy trading dates.</p>'+
  '<label>Event name</label><input id="eventTitle" maxlength="120" placeholder="e.g. Saturday live music">'+
  '<label>Event type</label><select id="eventType"><option value="live_music">Live music</option><option value="sports">Sport</option><option value="quiz">Quiz / games</option><option value="private_function">Private function</option><option value="community">Community event</option><option value="other">Other</option></select>'+
  '<label>Date and start time</label><input id="eventStarts" type="datetime-local">'+
  '<label>Expected busy level</label><select id="eventBusy"><option value="normal">Normal</option><option value="quiet">Quiet</option><option value="busy">Busy</option><option value="very_busy">Very busy</option></select>'+
  '<label>Staff notes</label><textarea id="eventNotes" rows="3" placeholder="Setup, timings, staffing notes and anything the next shift should know"></textarea>'+
  '<button class="primary" style="margin-top:12px" onclick="saveEvent()">Save to venue diary</button></div>'+
  '<div class="card"><div class="eyebrow">PLANNING</div><h2>Using the venue diary</h2>'+
  '<div class="check-row"><div><strong>Plan ahead</strong><small>Record functions and entertainment as soon as they are confirmed.</small></div></div>'+
  '<div class="check-row"><div><strong>Prepare the team</strong><small>Use staff notes for setup, timings and service considerations.</small></div></div>'+
  '<div class="check-row"><div><strong>Flag busy dates</strong><small>Set the expected trading level so managers can plan the shift.</small></div></div>'+
  '<p class="muted small">This diary does not replace a confirmed rota or booking system.</p></div></div>'+
  '<div class="section-head"><h2>Upcoming and recorded events</h2><button onclick="go(\'events\')">↻ Refresh</button></div>'+
  '<div class="card">'+(eventRows||'<div class="empty">No events have been added yet.</div>')+'</div>';
}
async function saveEvent(){
 const title=$("eventTitle").value.trim();
 if(!title)return toast("Enter an event name");
 const localStart=$("eventStarts").value;
 let startsAt=null;
 if(localStart){
  const parsed=new Date(localStart);
  if(Number.isNaN(parsed.getTime()))return toast("Enter a valid event date and time");
  startsAt=parsed.toISOString();
 }
 const payload={workspace_id:workspaceId,title,event_type:$("eventType").value,starts_at:startsAt,expected_busy_level:$("eventBusy").value,notes:$("eventNotes").value.trim()||null,created_by:user.id};
 const {error}=await db.from("ops_events").insert(payload);
 if(error)return toast("Could not save event: "+error.message);
 await recordAudit("event_created","event",null,{title,event_type:payload.event_type,starts_at:startsAt});
 toast("Event added to the venue diary");
 go("events");
}
