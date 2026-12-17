(() => {
  "use strict";
  const SUPABASE_URL = "https://jtuujmfivkmwezwsckxm.supabase.co";
  const SUPABASE_KEY = "sb_publishable_Wixr7BFnUBXISywf1kuElQ_a9UbXtoy";
  const FUNCTION_URL = SUPABASE_URL + "/functions/v1/psn-unfriender";
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const $ = (id) => document.getElementById(id);
  const state = { user:null, npsso:null, friends:[], filter:"all", search:"", sort:"name", tagFilter:"", selected:new Set(), connected:false, settings:{whitelist_patterns:[],theme:"dark"}, backups:[], activity:[], busy:false, stopRequested:false };
  const connectModal = new bootstrap.Modal($("connectModal"));
  const friendModal = new bootstrap.Modal($("friendModal"));
  const toast = new bootstrap.Toast($("appToast"), {delay:2600});
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const dateLabel = value => value ? new Date(value).toLocaleString([], {dateStyle:"medium",timeStyle:"short"}) : "Never";
  const notify = message => { $("toastText").textContent=message; toast.show(); };
  const setBusy = (busy, buttonId) => { state.busy=busy; if(buttonId){const b=$(buttonId);b.disabled=busy;b.dataset.original ||= b.innerHTML;b.innerHTML=busy?'<span class="spinner-border spinner-border-sm"></span> Working…':b.dataset.original;} };
  async function api(action, payload={}) {
    const {data:{session}} = await db.auth.getSession();
    if(!session?.access_token) throw new Error("Your session has expired. Please sign in again.");
    const res = await fetch(FUNCTION_URL,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+session.access_token,"apikey":SUPABASE_KEY},body:JSON.stringify({action,...payload})});
    const data = await res.json().catch(()=>({error:"The server returned an unreadable response."}));
    if(!res.ok) throw new Error(data.error || "Request failed ("+res.status+").");
    return data;
  }
  async function logActivity(event_type,message,metadata={}) {
    const {error}=await db.from("psn_activity").insert({user_id:state.user.id,event_type,message,metadata});
    if(error) console.warn("Activity log:",error.message);
  }
  async function loadWorkspace() {
    const [friends,settings,backups,activity] = await Promise.all([
      db.from("psn_friends").select("*").order("online_id"),
      db.from("psn_settings").select("*").maybeSingle(),
      db.from("psn_backups").select("id,name,friend_count,created_at").order("created_at",{ascending:false}),
      db.from("psn_activity").select("*").order("created_at",{ascending:false}).limit(40)
    ]);
    for(const result of [friends,settings,backups,activity]) if(result.error) throw result.error;
    state.friends=friends.data||[]; state.settings=settings.data||{whitelist_patterns:[],theme:"dark"};
    state.backups=backups.data||[]; state.activity=activity.data||[]; state.connected=!!state.npsso;
    applyTheme(state.settings.theme); renderAll();
  }
  function applyTheme(theme){document.body.classList.toggle("light",theme==="light");state.settings.theme=theme||"dark";$("themeBtn").innerHTML=theme==="light"?'<i class="bi bi-moon"></i>':'<i class="bi bi-sun"></i>';}
  function updateConnectionUI(){document.querySelectorAll(".state-dot").forEach(n=>n.classList.toggle("online",state.connected));$("connectionLabel").textContent=state.connected?"PlayStation connected":"Not connected to PSN";$("settingsConnection").textContent=state.connected?"Connected · token held in this tab only":"Not connected";$("connectPrompt").classList.toggle("d-none",state.connected);$("connectBtn").innerHTML=state.connected?'<i class="bi bi-arrow-repeat"></i> Sync PSN':'<i class="bi bi-link-45deg"></i> Connect PSN';}
  function renderStats(){const active=state.friends.filter(f=>!f.removed_at);const unresolved=active.filter(f=>f.online_id==="Username unavailable"||/^\d{12,}$/.test(String(f.online_id||"")));const kept=active.filter(f=>f.is_kept);$("statTotal").textContent=active.length.toLocaleString();$("statKept").textContent=kept.length.toLocaleString();$("statReview").textContent=(active.length-kept.length).toLocaleString();const latest=active.reduce((v,f)=>!v||f.last_seen_at>v?f.last_seen_at:v,null);$("statSynced").textContent=latest?new Date(latest).toLocaleDateString([],{day:"numeric",month:"short"}):"Never";$("navFriendCount").textContent=active.length;$("filterAll").textContent=active.length;$("filterKeep").textContent=kept.length;$("filterReview").textContent=active.length-kept.length;$("filterRemoved").textContent=state.friends.length-active.length;$("filterNeedsId").textContent=unresolved.length;$("profileHealth").classList.toggle("d-none",unresolved.length===0);$("profileHealthCount").textContent=unresolved.length.toLocaleString();updateConnectionUI();}
  function visibleFriends(){const filtered=state.friends.filter(f=>{if(state.filter==="keep"&&(!f.is_kept||f.removed_at))return false;if(state.filter==="review"&&(f.is_kept||f.removed_at))return false;if(state.filter==="removed"&&!f.removed_at)return false;if(state.filter==="needs-id"&&(f.removed_at||(!/^\d{12,}$/.test(String(f.online_id||""))&&f.online_id!=="Username unavailable")))return false;if(state.filter==="all"&&f.removed_at)return false;const q=state.search.toLowerCase();if(state.tagFilter&&!(f.tags||[]).includes(state.tagFilter))return false;return !q||[f.online_id,f.display_name,f.profile_id,f.note,(f.tags||[]).join(" ")].some(v=>String(v||"").toLowerCase().includes(q));});const sorters={name:(x,y)=>String(x.online_id||"").localeCompare(String(y.online_id||""),undefined,{sensitivity:"base"}),"name-desc":(x,y)=>String(y.online_id||"").localeCompare(String(x.online_id||""),undefined,{sensitivity:"base"}),newest:(x,y)=>new Date(y.last_seen_at||0)-new Date(x.last_seen_at||0),oldest:(x,y)=>new Date(x.last_seen_at||0)-new Date(y.last_seen_at||0),added:(x,y)=>new Date(y.created_at||0)-new Date(x.created_at||0),"added-oldest":(x,y)=>new Date(x.created_at||0)-new Date(y.created_at||0),notes:(x,y)=>Number(!!(y.note||"").trim())-Number(!!(x.note||"").trim())};return filtered.sort(sorters[state.sort]||sorters.name);}
  function renderFriends(){
    const rows=visibleFriends();$("friendsBody").replaceChildren();
    if(!rows.length){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=5;td.innerHTML='<div class="empty-state"><div class="empty-icon"><i class="bi bi-search"></i></div><h3>No players found</h3><p>Try another search or change your filter.</p></div>';tr.append(td);$("friendsBody").append(tr);}
    rows.forEach(f=>{const tr=document.createElement("tr");const checked=state.selected.has(f.profile_id);const numericId=/^\d{12,}$/.test(String(f.online_id||""));const shownName=numericId?"Username unavailable":(f.display_name||f.online_id||"Unknown player");const shownHandle=numericId?"Account ID · "+f.profile_id:"@"+f.online_id;const avatar=f.avatar_url?'<img class="player-avatar" src="'+escapeHtml(f.avatar_url)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<div class="player-avatar-fallback">'+escapeHtml((numericId?"?":(f.online_id||"?").slice(0,1)).toUpperCase())+'</div>';const tags=(f.tags||[]).map(t=>'<span class="tag-chip">'+escapeHtml(t)+'</span>').join("");const status=f.removed_at?'<span class="status-pill removed"><i class="bi bi-person-dash"></i> Removed</span>':f.is_kept?'<span class="status-pill keep"><i class="bi bi-shield-check"></i> Keep</span>':'<span class="status-pill review"><i class="bi bi-eye"></i> Review</span>';tr.innerHTML='<td><input class="form-check-input row-check" type="checkbox" aria-label="Select '+escapeHtml(f.online_id)+'" '+(checked?"checked":"")+'></td><td><div class="player-cell">'+avatar+'<div><div class="player-name">'+escapeHtml(shownName)+'</div><div class="player-id">'+escapeHtml(shownHandle)+'</div></div></div></td><td>'+status+'</td><td><div class="notes-preview">'+escapeHtml(f.note||"No note added")+'</div>'+tags+'</td><td><div class="row-actions"><button class="row-action copy-id-action" title="Copy PSN account reference" aria-label="Copy PSN account reference"><i class="bi bi-copy"></i></button><button class="row-action edit-action" title="Edit note and tags" aria-label="Edit friend details"><i class="bi bi-pencil"></i></button><button class="row-action keep-action" title="'+(f.is_kept?"Move to review":"Protect friend")+'"><i class="bi '+(f.is_kept?"bi-arrow-counterclockwise":"bi-shield-check")+'"></i></button></div></td>';
      tr.querySelector(".row-check").addEventListener("change",e=>{if(e.target.checked)state.selected.add(f.profile_id);else state.selected.delete(f.profile_id);renderSelection();});
      tr.querySelector(".edit-action").addEventListener("click",()=>openFriendEditor(f));
      tr.querySelector(".copy-id-action").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(String(f.profile_id));notify("PSN account reference copied");}catch(e){notify("Clipboard access unavailable in this browser");}});
      tr.querySelector(".keep-action").addEventListener("click",()=>toggleKeep(f));
      $("friendsBody").append(tr);
    });
    $("tableSummary").textContent=rows.length+" of "+state.friends.length+" saved friends";renderSelection();
  }
  function renderSelection(){const visible=visibleFriends();const n=state.selected.size;$("selectedCount").textContent=n+" selected";["bulkKeepBtn","bulkReviewBtn","bulkRemoveBtn"].forEach(id=>$(id).disabled=!n||state.busy);$("selectAll").checked=visible.length>0&&visible.every(f=>state.selected.has(f.profile_id));$("selectAll").indeterminate=visible.some(f=>state.selected.has(f.profile_id))&&!$("selectAll").checked;}
  function renderBackups(){
    const host=$("backupList");host.replaceChildren();
    const backups=state.backups||[];
    const totalFriends=backups.reduce((sum,b)=>sum+(Number(b.friend_count)||0),0);
    const oldest=backups.length?backups[backups.length-1]:null;
    const latest=backups[0]||null;
    $("backupSummary").innerHTML=backups.length
      ? '<div class="backup-summary-grid"><div class="backup-summary-stat"><span>Saved snapshots</span><strong>'+backups.length.toLocaleString()+'</strong></div><div class="backup-summary-stat"><span>Friend records saved</span><strong>'+totalFriends.toLocaleString()+'</strong></div><div class="backup-summary-stat"><span>Latest recovery point</span><strong class="backup-summary-date">'+escapeHtml(dateLabel(latest.created_at))+'</strong><small>'+escapeHtml(latest.name||"Untitled backup")+'</small></div><div class="backup-summary-stat"><span>History since</span><strong class="backup-summary-date">'+escapeHtml(dateLabel(oldest.created_at))+'</strong><small>Oldest saved snapshot</small></div></div>'
      : '<div class="backup-empty-summary"><i class="bi bi-shield-check"></i><div><b>Your recovery history starts here</b><span>Create a snapshot before making significant changes. Backups preserve your saved friend details, notes, tags and Keep/Review choices.</span></div></div>';
    const retention=$("backupRetention"),keep=Number(retention.value||25);
    $("applyBackupRetention").disabled=!backups.length||keep===0||backups.length<=keep;
    if(!backups.length){host.innerHTML='<div class="empty-card"><i class="bi bi-archive"></i><br>No backups yet. Create your first snapshot to give your workspace a recovery point.</div>';return;}
    backups.forEach((b,index)=>{
      const el=document.createElement("article");el.className="backup-card";
      const when=dateLabel(b.created_at);
      el.innerHTML='<div class="backup-icon"><i class="bi bi-archive"></i></div><div class="backup-info"><div class="backup-name-line"><b>'+escapeHtml(b.name||"Untitled backup")+'</b>'+(index===0?'<span class="backup-latest">LATEST</span>':'')+'</div><small><span>'+Number(b.friend_count||0).toLocaleString()+' friends</span><span class="backup-dot">·</span><span>'+escapeHtml(when)+'</span></small><span class="backup-subline">Saved recovery point · '+escapeHtml(new Date(b.created_at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}))+'</span></div><div class="backup-actions"><button class="btn btn-sm btn-outline-soft compare-btn"><i class="bi bi-arrows"></i><span>Compare</span></button><button class="btn btn-sm btn-outline-soft restore-btn"><i class="bi bi-arrow-counterclockwise"></i><span>Restore details</span></button><button class="btn btn-sm btn-outline-soft export-btn" title="Export" aria-label="Export backup"><i class="bi bi-download"></i></button><button class="btn btn-sm btn-danger-soft delete-btn" title="Delete backup" aria-label="Delete backup"><i class="bi bi-trash3"></i></button></div>';
      el.querySelector(".compare-btn").addEventListener("click",()=>compareBackup(b.id).catch(e=>notify("Compare failed: "+e.message)));
      el.querySelector(".restore-btn").addEventListener("click",()=>restoreBackup(b.id).catch(e=>notify("Restore failed: "+e.message)));
      el.querySelector(".export-btn").addEventListener("click",()=>exportBackup(b.id).catch(e=>notify("Export failed: "+e.message)));
      el.querySelector(".delete-btn").addEventListener("click",()=>deleteBackup(b.id).catch(e=>notify("Delete failed: "+e.message)));
      host.append(el);
    });
  }
  function renderActivity(){$("activityList").replaceChildren();if(!state.activity.length){$("activityList").innerHTML='<div class="empty-card">Activity will appear here as you use the app.</div>';return;}state.activity.forEach(a=>{const el=document.createElement("div");el.className="activity-item";const icon={connected:"bi-link-45deg",synced:"bi-arrow-repeat",friend_removed:"bi-person-dash",backup_created:"bi-archive",backup_restored:"bi-arrow-counterclockwise",settings_updated:"bi-sliders",disconnected:"bi-unlink"}[a.event_type]||"bi-dot";el.innerHTML='<div class="activity-icon"><i class="bi '+icon+'"></i></div><div class="activity-copy"><b>'+escapeHtml(a.message)+'</b><p>'+escapeHtml(a.metadata?.detail||"")+'</p><time>'+dateLabel(a.created_at)+'</time></div>';$("activityList").append(el);});}
  function renderInsights(){
    const active=state.friends.filter(f=>!f.removed_at),kept=active.filter(f=>f.is_kept),review=active.length-kept.length;
    const noted=active.filter(f=>(f.note||"").trim()).length;
    const tagCounts=new Map();active.forEach(f=>(f.tags||[]).forEach(t=>{const label=String(t||"").trim();if(label)tagCounts.set(label,(tagCounts.get(label)||0)+1);}));
    $("insightTotal").textContent=active.length.toLocaleString();$("insightNotes").textContent=noted.toLocaleString();$("insightTags").textContent=tagCounts.size.toLocaleString();$("insightBackups").textContent=state.backups.length.toLocaleString();
    $("insightKeepBar").style.width=(active.length?Math.round(kept.length/active.length*100):0)+"%";$("insightKeepLabel").textContent=kept.length+" protected";$("insightReviewLabel").textContent=review+" to review";
    const removed=state.friends.filter(f=>f.removed_at).length;
    const rows=[["Protected",kept.length,"keep"],["Needs review",review,"review"],["Previously removed",removed,"removed"]];
    $("insightBreakdown").innerHTML=rows.map(([label,count,kind])=>'<div class="breakdown-row"><div><span class="breakdown-dot '+kind+'"></span>'+label+'</div><b>'+count.toLocaleString()+'</b></div><div class="breakdown-track"><span class="'+kind+'" style="width:'+(state.friends.length?Math.round(count/state.friends.length*100):0)+'%"></span></div>').join("");
    const tags=[...tagCounts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8);
    $("insightTagList").innerHTML=tags.length?tags.map(([tag,count])=>'<div class="tag-stat"><span>'+escapeHtml(tag)+'</span><b>'+count+'</b></div>').join(""):'<div class="insight-empty">No tags yet. Add tags from a friend\'s edit button to organise your list.</div>';
    const latest=state.backups[0],age=latest?Math.max(0,Math.floor((Date.now()-new Date(latest.created_at).getTime())/86400000)):null;
    $("insightBackupHealth").innerHTML=latest?'<div class="backup-health-date">'+escapeHtml(latest.name)+'</div><div class="backup-health-age">'+(age===0?'Created today':age+' days ago')+'</div><div class="insight-muted">'+latest.friend_count+' saved records in your latest backup.</div>':'<div class="insight-empty">You have no recovery point yet. Create a backup before making significant changes.</div>';
    const cutoff=Date.now()-30*86400000,recent=state.activity.filter(a=>new Date(a.created_at).getTime()>=cutoff);
    const counts=[["Syncs",recent.filter(a=>a.event_type==="synced").length],["Backups",recent.filter(a=>a.event_type==="backup_created").length],["Removals",recent.filter(a=>a.event_type==="friend_removed").length],["Settings",recent.filter(a=>a.event_type==="settings_updated").length]];
    const max=Math.max(1,...counts.map(x=>x[1]));
    $("insightActivity").innerHTML=counts.map(([label,count])=>'<div class="activity-bar-row"><span>'+label+'</span><div class="activity-bar-track"><i style="width:'+(count/max*100)+'%"></i></div><b>'+count+'</b></div>').join("")+'<div class="insight-muted">'+recent.length+' recorded actions in the last 30 days.</div>';
  }
  function renderTagFilter(){const select=$("tagFilter");if(!select)return;const tags=[...new Set(state.friends.flatMap(f=>f.tags||[]).map(t=>String(t||"").trim()).filter(Boolean))].sort((x,y)=>x.localeCompare(y,undefined,{sensitivity:"base"}));select.innerHTML='<option value="">All tags</option>'+tags.map(tag=>'<option value="'+escapeHtml(tag)+'">'+escapeHtml(tag)+'</option>').join("");if(tags.includes(state.tagFilter))select.value=state.tagFilter;else{state.tagFilter="";select.value="";}}
  function renderAll(){renderTagFilter();renderStats();renderFriends();renderBackups();renderActivity();renderInsights();$("whitelistInput").value=(state.settings.whitelist_patterns||[]).join("\n");}
  function showView(name){if(name==="timeline")renderTimeline().catch(e=>notify("Timeline: "+e.message));document.querySelectorAll(".view-panel").forEach(v=>v.classList.add("d-none"));$("view-"+name).classList.remove("d-none");document.querySelectorAll(".side-link[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===name));$("crumbCurrent").textContent={friends:"Friends",insights:"Insights",backups:"Backups",activity:"Activity",timeline:"Friend timeline",settings:"Settings"}[name]||"Friends";}
  async function renderTimeline(){
    const host=$("timelineContent");host.innerHTML='<div class="empty-card"><span class="spinner-border spinner-border-sm"></span> Loading snapshots…</div>';
    const {data,error}=await db.from("psn_backups").select("id,name,friend_count,snapshot,created_at").order("created_at",{ascending:true});
    if(error)throw error;
    const snapshots=(data||[]).map(b=>({...b,snapshot:Array.isArray(b.snapshot)?b.snapshot:[]}));
    $("timelineSnapshots").textContent=snapshots.length.toLocaleString();
    $("timelineLatest").textContent=snapshots.length?new Date(snapshots[snapshots.length-1].created_at).toLocaleDateString([],{day:"numeric",month:"short"}):"Never";
    if(snapshots.length<2){$("timelineAdded").textContent="—";$("timelineMissing").textContent="—";host.innerHTML='<div class="empty-card"><i class="bi bi-clock-history"></i><h3>Your timeline starts with snapshots</h3><p>Create at least two backups on different dates. The app will then compare them and show additions, missing friends and organisation changes.</p></div>';return;}
    const changes=snapshots.slice(1).reverse().map((current,idx)=>{
      const previous=snapshots[snapshots.length-2-idx];
      const before=new Map(previous.snapshot.map(f=>[f.profile_id,f]));
      const after=new Map(current.snapshot.map(f=>[f.profile_id,f]));
      const added=[...after.keys()].filter(id=>!before.has(id));
      const missing=[...before.keys()].filter(id=>!after.has(id));
      const updated=[...after.keys()].filter(id=>before.has(id)&&((!!before.get(id).is_kept)!==!!after.get(id).is_kept||(before.get(id).note||"")!==(after.get(id).note||"")||JSON.stringify(before.get(id).tags||[])!==JSON.stringify(after.get(id).tags||[])));
      const label=(id,map)=>map.get(id)?.online_id||id;
      return {current,previous,added,missing,updated,label};
    });
    $("timelineAdded").textContent=changes[0].added.length.toLocaleString();
    $("timelineMissing").textContent=changes[0].missing.length.toLocaleString();
    host.innerHTML=changes.map(change=>{
      const list=(ids,map,kind)=>ids.length?'<div class="timeline-change-list">'+ids.slice(0,12).map(id=>'<span class="timeline-chip '+kind+'">'+escapeHtml(change.label(id,map))+'</span>').join("")+(ids.length>12?'<span class="timeline-more">+'+(ids.length-12)+' more</span>':"")+'</div>':'<div class="timeline-none">No changes detected</div>';
      return '<article class="timeline-entry"><div class="timeline-entry-head"><div><b>'+escapeHtml(change.current.name||"Snapshot")+'</b><small>'+dateLabel(change.current.created_at)+' · '+change.current.friend_count+' friends</small></div><span class="timeline-period">Compared with '+escapeHtml(change.previous.name||"previous snapshot")+'</span></div><div class="timeline-change-grid"><section><div class="timeline-change-title added"><i class="bi bi-person-plus"></i> Added · '+change.added.length+'</div>'+list(change.added, new Map(change.current.snapshot.map(f=>[f.profile_id,f])),"added")+'</section><section><div class="timeline-change-title missing"><i class="bi bi-person-dash"></i> Missing · '+change.missing.length+'</div>'+list(change.missing,new Map(change.previous.snapshot.map(f=>[f.profile_id,f])),"missing")+'</section><section><div class="timeline-change-title updated"><i class="bi bi-pencil-square"></i> Organisation changes · '+change.updated.length+'</div>'+list(change.updated,new Map(change.current.snapshot.map(f=>[f.profile_id,f])),"updated")+'</section></div></article>';
    }).join("");
  }
  async function saveFriend(f,patch){const {error}=await db.from("psn_friends").update({...patch,updated_at:new Date().toISOString()}).eq("user_id",state.user.id).eq("profile_id",f.profile_id);if(error)throw error;Object.assign(f,patch);renderAll();}
  async function toggleKeep(f){try{await saveFriend(f,{is_kept:!f.is_kept});notify(f.is_kept?"Friend protected":"Moved to review");}catch(e){notify(e.message);}}
  function openFriendEditor(f){
    $("editProfileId").value=f.profile_id;
    const unresolved=f.online_id==="Username unavailable"||/^[0-9]{12,}$/.test(String(f.online_id||""));
    $("friendModalTitle").textContent="Friend details";
    $("friendMeta").innerHTML='<div><span>Online ID</span><b>'+escapeHtml(unresolved?"Not resolved":(f.online_id||"Unknown"))+'</b></div><div><span>Organisation</span><b class="friend-org-status">'+(f.is_kept?"Protected · Keep":"Review")+'</b></div><div><span>First recorded</span><b>'+escapeHtml(dateLabel(f.created_at))+'</b></div><div><span>Last seen in sync</span><b>'+escapeHtml(dateLabel(f.last_seen_at))+'</b></div><div class="meta-wide"><span>PSN account reference</span><b class="meta-id">'+escapeHtml(f.profile_id)+'</b></div><div><span>Profile lookup</span><b class="'+(unresolved?"meta-warning":"meta-good")+'">'+(unresolved?"Needs resolution":"Online ID available")+'</b></div>';
    $("noteInput").value=f.note||"";
    $("tagsInput").value=(f.tags||[]).join(", ");
    $("friendKeepToggle").textContent=f.is_kept?"Move to review":"Protect friend";
    $("friendKeepToggle").className=f.is_kept?"btn btn-outline-soft":"btn btn-accent";
    friendModal.show();
  }
  async function createBackup(name="Manual backup"){const snapshot=state.friends.map(f=>({profile_id:f.profile_id,online_id:f.online_id,display_name:f.display_name,avatar_url:f.avatar_url,is_kept:f.is_kept,note:f.note,tags:f.tags,removed_at:f.removed_at}));const {error}=await db.from("psn_backups").insert({user_id:state.user.id,name,friend_count:snapshot.length,snapshot});if(error)throw error;await logActivity("backup_created","Created backup: "+name,{friend_count:snapshot.length});await loadWorkspace();notify("Backup created");}
  async function restoreBackup(id){if(!confirm("Restore organisation details from this backup? This restores notes, tags and Keep/Review status for friends who are still active in your saved list. It will NOT re-add anyone on PlayStation or undo a removal."))return;const {data,error}=await db.from("psn_backups").select("name,snapshot").eq("id",id).single();if(error)throw error;const snapshot=data.snapshot||[];let restored=0,skipped=0;for(const f of snapshot){const current=state.friends.find(x=>x.profile_id===f.profile_id);if(!current||current.removed_at){skipped++;continue;}const {error:updateError}=await db.from("psn_friends").update({is_kept:!!f.is_kept,note:f.note||"",tags:Array.isArray(f.tags)?f.tags:[],updated_at:new Date().toISOString()}).eq("user_id",state.user.id).eq("profile_id",f.profile_id);if(updateError)throw updateError;restored++;}await logActivity("backup_restored","Restored organisation details from: "+data.name,{restored,skipped});await loadWorkspace();notify("Restored "+restored+" · skipped "+skipped+" (no PSN changes made)");}
  async function compareBackup(id){const {data,error}=await db.from("psn_backups").select("name,snapshot").eq("id",id).single();if(error)throw error;const before=new Map((data.snapshot||[]).map(f=>[f.profile_id,f]));const now=new Map(state.friends.map(f=>[f.profile_id,f]));const added=[...now.keys()].filter(k=>!before.has(k));const missing=[...before.keys()].filter(k=>!now.has(k));const changed=[...before.keys()].filter(k=>now.has(k)&&((!!before.get(k).is_kept)!==!!now.get(k).is_kept||(before.get(k).note||"")!==(now.get(k).note||"")));const names=(ids,map)=>ids.slice(0,8).map(id=>map.get(id)?.online_id||id).join(", ");alert("Compared: "+data.name+" → current workspace\n\nAdded since backup ("+added.length+"): "+(names(added,now)||"None") +"\nMissing from current ("+missing.length+"): "+(names(missing,before)||"None")+"\nChanged keep status or notes ("+changed.length+"): "+(names(changed,now)||"None"));}
  function renderBackupCompareOptions(){
    const from=$("backupCompareFrom"),to=$("backupCompareTo"),button=$("compareSnapshotsBtn");
    const previousFrom=from.value,previousTo=to.value;
    const options=state.backups.map(b=>'<option value="'+escapeHtml(b.id)+'">'+escapeHtml(b.name)+' · '+dateLabel(b.created_at)+'</option>').join("");
    from.innerHTML=options;to.innerHTML=options;
    if(state.backups.some(b=>b.id===previousFrom))from.value=previousFrom;
    else if(state.backups.length)from.value=state.backups[state.backups.length-1].id;
    if(state.backups.some(b=>b.id===previousTo))to.value=previousTo;
    else if(state.backups.length>1)to.value=state.backups[0].id;
    if(from.value===to.value&&state.backups.length>1)to.value=state.backups.find(b=>b.id!==from.value)?.id||"";
    button.disabled=state.backups.length<2;
    if(state.backups.length<2)$("backupCompareResult").textContent="Create at least two backups to compare snapshots.";
  }
  async function compareSnapshots(){
    const fromId=$("backupCompareFrom").value,toId=$("backupCompareTo").value;
    if(!fromId||!toId||fromId===toId){notify("Choose two different backups to compare");return;}
    const {data,error}=await db.from("psn_backups").select("id,name,snapshot,created_at").eq("user_id",state.user.id).in("id",[fromId,toId]);
    if(error)throw error;
    if(!data||data.length!==2)throw new Error("One or both backups could not be loaded.");
    const ordered=[...data].sort((x,y)=>new Date(x.created_at)-new Date(y.created_at));
    const older=ordered[0],newer=ordered[1];
    const beforeRows=Array.isArray(older.snapshot)?older.snapshot:[],afterRows=Array.isArray(newer.snapshot)?newer.snapshot:[];
    const before=new Map(beforeRows.map(f=>[f.profile_id,f])),after=new Map(afterRows.map(f=>[f.profile_id,f]));
    const added=[...after.keys()].filter(id=>!before.has(id));
    const missing=[...before.keys()].filter(id=>!after.has(id));
    const changed=[...before.keys()].filter(id=>{
      if(!after.has(id))return false;
      const a=before.get(id),b=after.get(id);
      return (!!a.is_kept)!==!!b.is_kept||(a.note||"")!==(b.note||"")||JSON.stringify([...(a.tags||[])].sort())!==JSON.stringify([...(b.tags||[])].sort())||!!a.removed_at!==!!b.removed_at;
    });
    const label=f=>{const value=f?.online_id||f?.display_name||"";return /^\d{12,}$/.test(String(value))?"Username unavailable":String(value||"Unknown player");};
    const list=(ids,map,kind)=>ids.length?'<ul class="backup-diff-list '+kind+'">'+ids.slice(0,30).map(id=>'<li>'+escapeHtml(label(map.get(id)))+'</li>').join("")+'</ul>'+(ids.length>30?'<small class="backup-diff-more">And '+(ids.length-30)+' more…</small>':""):'<p class="backup-diff-none">No changes</p>';
    $("backupCompareResult").innerHTML='<div class="backup-diff-summary"><b>'+escapeHtml(older.name)+' → '+escapeHtml(newer.name)+'</b><span>'+dateLabel(older.created_at)+' to '+dateLabel(newer.created_at)+'</span></div><div class="backup-diff-grid"><section><b class="added-text">Added · '+added.length+'</b>'+list(added,after,"added")+'</section><section><b class="missing-text">Missing · '+missing.length+'</b>'+list(missing,before,"missing")+'</section><section><b class="changed-text">Organisation changed · '+changed.length+'</b>'+list(changed,after,"changed")+'</section></div>';
  }
  async function deleteBackup(id){
    const backup=state.backups.find(b=>b.id===id);if(!backup)return;
    if(!confirm("Permanently delete the backup “"+backup.name+"”? This only deletes this saved snapshot. It does not change your PlayStation friends list."))return;
    const {data,error}=await db.from("psn_backups").delete().eq("user_id",state.user.id).eq("id",id).select("id");
    if(error)throw error;
    if(!data||data.length!==1)throw new Error("The backup was not deleted. Refresh and check your backup list.");
    await logActivity("backup_deleted","Deleted backup: "+backup.name,{backup_id:id});
    await loadWorkspace();notify("Backup deleted");
  }
  async function applyBackupRetention(){
    const keep=Number($("backupRetention").value||25);
    if(keep===0){notify("Retention is set to keep all backups");return;}
    const candidates=state.backups.slice(keep);
    if(!candidates.length){notify("No older backups need cleaning up");return;}
    const oldest=candidates[candidates.length-1];
    if(!confirm("Delete "+candidates.length+" older backup(s), keeping the newest "+keep+"?\n\nOldest backup to delete: "+oldest.name+" · "+dateLabel(oldest.created_at)+"\n\nThis cannot be undone. Export any snapshot you want to keep first."))return;
    const ids=candidates.map(b=>b.id);
    const {data,error}=await db.from("psn_backups").delete().eq("user_id",state.user.id).in("id",ids).select("id");
    if(error)throw error;
    if(!data||data.length!==ids.length)throw new Error("Only "+(data?.length||0)+" of "+ids.length+" backups were deleted. Refresh the list and review what remains.");
    await logActivity("backups_pruned","Cleaned up "+data.length+" older backups",{deleted_count:data.length,retained_count:keep});
    await loadWorkspace();notify("Removed "+data.length+" older backups · kept "+keep);
  }
  async function exportBackup(id){const {data,error}=await db.from("psn_backups").select("*").eq("id",id).single();if(error)throw error;downloadFile("psn-backup-"+id+".json",JSON.stringify(data,null,2),"application/json");}
  function downloadFile(name,content,type){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
  function exportCsv(){const head=["Online ID","Display name","Status","Note","Tags","Removed"];const lines=[head,...state.friends.map(f=>[f.online_id,f.display_name,f.removed_at?"Removed":f.is_kept?"Keep":"Review",f.note,(f.tags||[]).join("; "),f.removed_at||""])];const csv=lines.map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");downloadFile("psn-friends.csv",csv,"text/csv");}
  async function exportJson(){try{const {data:backups,error}=await db.from("psn_backups").select("*").order("created_at",{ascending:false});if(error)throw error;downloadFile("psn-workspace.json",JSON.stringify({format:"psn-unfriender-workspace",version:1,exported_at:new Date().toISOString(),friends:state.friends,settings:state.settings,backups:backups||[]},null,2),"application/json");notify("Full workspace export created");}catch(e){notify("Export failed: "+e.message);}}
  async function syncFriends(){if(!state.npsso){connectModal.show();notify("Reconnect your PlayStation account to sync.");return;}setBusy(true,"syncBtn");try{const result=await api("load",{npsso:state.npsso});state.connected=true;await loadWorkspace();notify("Synced "+result.count+" friends · "+(result.usernames_found??0)+" profiles resolved · "+(result.usernames_missing??0)+" unresolved");}catch(e){notify(e.message);}finally{setBusy(false,"syncBtn");}}
  async function connect(){const token=$("npssoInput").value.trim();if(!token){$("connectError").textContent="Paste your NPSSO token first."; $("connectError").classList.remove("d-none");return;}const btn=$("saveConnectionBtn");btn.disabled=true;btn.innerHTML='<span class="spinner-border spinner-border-sm"></span> Verifying…';$("connectError").classList.add("d-none");try{const result=await api("connect",{npsso:token});state.npsso=token;state.connected=true;$("npssoInput").value="";connectModal.hide();await loadWorkspace();notify("PlayStation connected · "+(result.friend_count??"")+" friends · "+(result.usernames_found??0)+" profiles resolved · "+(result.usernames_missing??0)+" unresolved");}catch(e){$("connectError").textContent=e.message;$("connectError").classList.remove("d-none");}finally{btn.disabled=false;btn.innerHTML='Verify & connect <i class="bi bi-arrow-right"></i>';}}
  async function removeSelected(){const ids=[...state.selected];if(!ids.length)return;if(!state.npsso){connectModal.show();notify("Reconnect your PlayStation account before removing friends.");return;}const selected=state.friends.filter(f=>ids.includes(f.profile_id)&&!f.is_kept&&!f.removed_at);if(!selected.length){notify("Protected friends cannot be removed. Move them to Review first.");return;}const preview=selected.slice(0,8).map(f=>"@"+f.online_id).join(", ")+(selected.length>8?" and "+(selected.length-8)+" more":"");if(!confirm("Permanently remove "+selected.length+" friend(s) from PlayStation?\n\n"+preview+"\n\nThis cannot be undone. A local backup cannot re-add them."))return;setBusy(true,"bulkRemoveBtn");state.stopRequested=false;$("stopRemoveBtn").disabled=false;$("stopRemoveBtn").textContent="Stop";$("stopRemoveBtn").classList.remove("d-none");let removed=0,failed=[];try{await createBackup("Before removal · "+new Date().toLocaleString());for(let i=0;i<selected.length;i+=10){if(state.stopRequested)break;const batch=selected.slice(i,i+10);const r=await api("remove",{profile_ids:batch.map(f=>f.profile_id),confirm:true,npsso:state.npsso});removed+=r.removed.length;failed.push(...r.failures);}state.selected.clear();await loadWorkspace();notify((state.stopRequested?"Stopped · ":"")+"Removed "+removed+" · "+failed.length+" failed");}catch(e){notify(e.message);}finally{$("stopRemoveBtn").classList.add("d-none");setBusy(false,"bulkRemoveBtn");}}
  async function saveSettings(){const patterns=$("whitelistInput").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);try{for(const p of patterns)new RegExp(p);const {error}=await db.from("psn_settings").upsert({user_id:state.user.id,whitelist_patterns:patterns,theme:state.settings.theme,updated_at:new Date().toISOString()},{onConflict:"user_id"});if(error)throw error;state.settings.whitelist_patterns=patterns;await logActivity("settings_updated","Updated whitelist protection",{pattern_count:patterns.length});notify("Whitelist saved");}catch(e){notify("Invalid regex or save error: "+e.message);}}
  async function handleBackupImport(file){try{const parsed=JSON.parse(await file.text());const raw=Array.isArray(parsed)?parsed:parsed.snapshot||parsed.friends;if(!Array.isArray(raw))throw new Error("This file does not contain a friend snapshot.");if(raw.length>5000)throw new Error("This backup is larger than the supported 5,000 records.");const snapshot=raw.filter(f=>f&&typeof f==="object"&&typeof f.profile_id==="string"&&f.profile_id.length>0&&f.profile_id.length<=128).map(f=>({profile_id:f.profile_id,online_id:String(f.online_id||f.profile_id).slice(0,64),display_name:String(f.display_name||f.online_id||f.profile_id).slice(0,100),avatar_url:typeof f.avatar_url==="string"&&/^https:\/\//i.test(f.avatar_url)?f.avatar_url:null,is_kept:f.is_kept===true,note:String(f.note||"").slice(0,2000),tags:Array.isArray(f.tags)?f.tags.filter(t=>typeof t==="string").slice(0,20).map(t=>t.slice(0,40)):[],removed_at:f.removed_at||null}));if(!snapshot.length)throw new Error("No valid friend records were found in this file.");const name=prompt("Name this imported backup","Imported backup");if(!name)return;const {error}=await db.from("psn_backups").insert({user_id:state.user.id,name:name.slice(0,100),friend_count:snapshot.length,snapshot});if(error)throw error;await loadWorkspace();notify("Backup imported");}catch(e){notify(e.message);}}
  async function removeConnection(){if(!confirm("Disconnect PlayStation? The temporary token held in this tab will be cleared. Your notes and backups will remain."))return;state.npsso=null;state.connected=false;await logActivity("disconnected","Disconnected PlayStation Network");await loadWorkspace();notify("PlayStation disconnected");}
  async function showApp(){ $("authScreen").classList.add("d-none");$("appShell").classList.remove("d-none");$("userEmail").textContent=state.user.email||"Signed in";try{await loadWorkspace();}catch(e){notify(e.message);}}
  async function init(){if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("./sw.js").catch(()=>{});const {data:{session}}=await db.auth.getSession();if(session){state.user=session.user;await showApp();}db.auth.onAuthStateChange(async(event,session)=>{if(event==="SIGNED_IN"&&session){state.user=session.user;await showApp();}if(event==="SIGNED_OUT"){state.user=null;state.npsso=null;state.connected=false;state.friends=[];$("appShell").classList.add("d-none");$("authScreen").classList.remove("d-none");}});}
  $("loginForm").addEventListener("submit",async e=>{e.preventDefault();const email=$("emailInput").value.trim();$("authMessage").textContent="Sending your secure sign-in link…";const {error}=await db.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+location.pathname}});$("authMessage").textContent=error?error.message:"Check your inbox for your sign-in link. You can safely close this page."});
  $("signOutBtn").addEventListener("click",()=>db.auth.signOut());
  $("connectBtn").addEventListener("click",()=>state.connected?syncFriends():connectModal.show());$("connectPromptBtn").addEventListener("click",()=>connectModal.show());$("settingsConnectBtn").addEventListener("click",()=>connectModal.show());$("saveConnectionBtn").addEventListener("click",connect);$("syncBtn").addEventListener("click",syncFriends);
  $("insightsSyncBtn").addEventListener("click",()=>{renderInsights();notify("Insights refreshed from saved workspace data");});
  $("searchInput").addEventListener("input",e=>{state.search=e.target.value;renderFriends();});
  $("showNeedsIdBtn").addEventListener("click",()=>{state.filter="needs-id";document.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("active",x.dataset.filter==="needs-id"));renderFriends();});
  $("tagFilter").addEventListener("change",e=>{state.tagFilter=e.target.value;renderFriends();});
  $("friendSort").addEventListener("change",e=>{state.sort=e.target.value;renderFriends();});
  $("timelineBackupBtn").addEventListener("click",()=>createBackup("Timeline snapshot · "+new Date().toLocaleString()));
  document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{state.filter=b.dataset.filter;document.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("active",x===b));renderFriends();}));
  document.querySelectorAll(".side-link[data-view]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
  $("selectAll").addEventListener("change",e=>{visibleFriends().forEach(f=>e.target.checked?state.selected.add(f.profile_id):state.selected.delete(f.profile_id));renderFriends();});
  $("bulkKeepBtn").addEventListener("click",async()=>{try{for(const f of state.friends.filter(f=>state.selected.has(f.profile_id)))await saveFriend(f,{is_kept:true});state.selected.clear();notify("Selected friends protected");}catch(e){notify(e.message);}});
  $("bulkReviewBtn").addEventListener("click",async()=>{try{for(const f of state.friends.filter(f=>state.selected.has(f.profile_id)))await saveFriend(f,{is_kept:false});state.selected.clear();notify("Moved selected friends to review");}catch(e){notify(e.message);}});
  $("bulkRemoveBtn").addEventListener("click",removeSelected);$("stopRemoveBtn").addEventListener("click",()=>{state.stopRequested=true;$("stopRemoveBtn").textContent="Stopping…";$("stopRemoveBtn").disabled=true;});
  $("saveFriendBtn").addEventListener("click",async()=>{const f=state.friends.find(x=>x.profile_id===$("editProfileId").value);if(!f)return;const tags=$("tagsInput").value.split(",").map(t=>t.trim()).filter(Boolean).slice(0,20);try{await saveFriend(f,{note:$("noteInput").value.trim(),tags});friendModal.hide();notify("Friend details saved");}catch(e){notify(e.message);}});
  $("friendKeepToggle").addEventListener("click",async()=>{const f=state.friends.find(x=>x.profile_id===$("editProfileId").value);if(!f)return;try{await toggleKeep(f);$("friendKeepToggle").textContent=f.is_kept?"Move to review":"Protect friend";$("friendKeepToggle").className=f.is_kept?"btn btn-outline-soft":"btn btn-accent";const status=$("friendMeta").querySelector(".friend-org-status");if(status)status.textContent=f.is_kept?"Protected · Keep":"Review";}catch(e){notify(e.message);}});
  $("compareSnapshotsBtn").addEventListener("click",()=>compareSnapshots().catch(e=>notify("Comparison failed: "+e.message)));  $("backupQuickBtn").addEventListener("click",()=>createBackup());$("createBackupBtn").addEventListener("click",()=>createBackup("Manual backup · "+new Date().toLocaleString()));$("applyBackupRetention").addEventListener("click",()=>applyBackupRetention().catch(e=>notify("Cleanup failed: "+e.message)));$("backupRetention").addEventListener("change",()=>renderBackups());
  $("importBackupBtn").addEventListener("click",()=>$("backupFileInput").click());$("backupFileInput").addEventListener("change",e=>{if(e.target.files[0])handleBackupImport(e.target.files[0]);e.target.value="";});
  $("saveSettingsBtn").addEventListener("click",saveSettings);$("disconnectBtn").addEventListener("click",removeConnection);
  $("exportCsvBtn").addEventListener("click",exportCsv);$("exportJsonBtn").addEventListener("click",exportJson);
  $("themeBtn").addEventListener("click",async()=>{const theme=state.settings.theme==="dark"?"light":"dark";applyTheme(theme);if(state.user){const {error}=await db.from("psn_settings").upsert({user_id:state.user.id,whitelist_patterns:state.settings.whitelist_patterns||[],theme,updated_at:new Date().toISOString()},{onConflict:"user_id"});if(error)notify(error.message);}});

  init();
})();