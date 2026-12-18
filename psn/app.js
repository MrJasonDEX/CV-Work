(() => {
  "use strict";
  const SUPABASE_URL = "https://jtuujmfivkmwezwsckxm.supabase.co";
  const SUPABASE_KEY = "sb_publishable_Wixr7BFnUBXISywf1kuElQ_a9UbXtoy";
  const FUNCTION_URL = SUPABASE_URL + "/functions/v1/psn-unfriender";
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const $ = (id) => document.getElementById(id);
  const state = { user:null, role:"customer", plan:"free", subscriptionStatus:"free", npsso:null, friends:[], filter:"all", search:"", sort:"name", tagFilter:"", selected:new Set(), connected:false, settings:{whitelist_patterns:[],theme:"dark"}, activity:[], psnProfile:null, games:[], xboxCardCreated:false, communityStats:null, busy:false, stopRequested:false };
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
  async function adminApi(action,payload={}) { const {data:{session}}=await db.auth.getSession();if(!session?.access_token)throw new Error("Please sign in again.");const response=await fetch(SUPABASE_URL+"/functions/v1/psn-admin",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+session.access_token,"apikey":SUPABASE_KEY},body:JSON.stringify({action,...payload})});const result=await response.json().catch(()=>({error:"Unreadable admin response"}));if(!response.ok)throw new Error(result.error||"Admin request failed");return result; }
  let adminMembersCache=[];
  function renderAdminRows(){
    const body=$("adminMembers"),q=($("adminMemberSearch")?.value||"").trim().toLowerCase(),role=$("adminRoleFilter")?.value||"all";
    const members=adminMembersCache.filter(m=>(role==="all"||m.role===role)&&(!q||[m.username,m.email,m.user_id].some(v=>String(v||"").toLowerCase().includes(q))));
    body.innerHTML=members.map(m=>'<tr><td><div class="admin-member-cell"><span class="admin-member-avatar">'+escapeHtml((m.username||"G").slice(0,1).toUpperCase())+'</span><div><b>'+escapeHtml(m.username||"Player")+'</b><small>'+escapeHtml(m.email||"Email unavailable")+'</small></div></div></td><td><span class="role-pill role-'+escapeHtml(m.role)+'">'+escapeHtml(m.role)+'</span></td><td>'+escapeHtml(m.created_at?new Date(m.created_at).toLocaleDateString([],{day:"numeric",month:"short",year:"numeric"}):"—")+'</td><td><span class="admin-access-pill"><i class="bi bi-check-circle-fill"></i> Free access</span></td><td>'+(state.role==="owner"&&m.role!=="owner"?'<div class="admin-role-actions"><select class="form-select form-select-sm admin-role-select" data-user="'+escapeHtml(m.user_id)+'"><option value="customer" '+(m.role==="customer"?"selected":"")+'>Member</option><option value="staff" '+(m.role==="staff"?"selected":"")+'>Staff</option><option value="admin" '+(m.role==="admin"?"selected":"")+'>Admin</option></select><button class="btn btn-sm btn-outline-soft" data-save-role="'+escapeHtml(m.user_id)+'" title="Save role"><i class="bi bi-check2"></i></button></div>':(m.role==="owner"?"<span class=\"muted\">Protected</span>":"<span class=\"muted\">Owner only</span>"))+'</td></tr>').join("")||'<tr><td colspan="5"><div class="empty-state"><h3>No members found</h3><p>Try another name or role filter.</p></div></td></tr>';
  }
  async function renderAdmin(){
    $("adminMembers").innerHTML='<tr><td colspan="5">Loading member accounts…</td></tr>';
    try{
      const [overview,members]=await Promise.all([adminApi("overview"),adminApi("list_members")]);
      $("adminTotalMembers").textContent=Number(overview.total_members||0).toLocaleString();
      $("adminTeamCount").textContent=Number(overview.team_count||0).toLocaleString();
      $("adminFreeCount").textContent=Number(overview.free_members||0).toLocaleString();
      $("adminActivityCount").textContent=Number(overview.recent_activity||0).toLocaleString();
      $("ownerDisplayName").textContent=overview.owner?.username||"JasonDEX";
      $("ownerEmail").textContent=overview.owner?.email||"";
      $("ownerFriendCount").textContent=Number(overview.owner?.friend_count||0).toLocaleString();
      $("ownerActivityCount").textContent=Number(overview.owner?.activity_count||0).toLocaleString();
      $("ownerJoinedAt").textContent=overview.owner?.created_at?new Date(overview.owner.created_at).toLocaleDateString([],{day:"numeric",month:"short",year:"numeric"}):"—";
      adminMembersCache=members.members||[];
      renderAdminRows();
    }catch(e){$("adminMembers").innerHTML='<tr><td colspan="5">'+escapeHtml(e.message)+'</td></tr>';notify(e.message);}
  }
  async function loadCommunityStats(){
    try{
      const stats=await adminApi("community_overview");
      state.communityStats=stats;
      $("communityMemberCount").textContent=Number(stats.total_members||0).toLocaleString();
      $("communityToolCount").textContent=Number(stats.tools_available||6).toLocaleString();
      $("communityPlatformCount").textContent=Number(stats.platforms||2).toLocaleString();
      const total=Number(stats.total_members||0);
      $("communityMemberMessage").textContent=total===1?"You're the first player in the Playerbase community.":total<10?"You're one of the first "+total+" players to join Playerbase.":total<100?"You're part of a growing community of "+total+" players.":total.toLocaleString()+" players have joined the Playerbase community.";
      $("communityGrowthBar").style.width=Math.max(2,Math.min(100,total))+"%";
      $("communityGrowthLabel").textContent=total.toLocaleString()+" / 100 founding-member milestone · "+Number(stats.joined_this_month||0).toLocaleString()+" joined this month";
    }catch(error){
      $("communityMemberCount").textContent="—";
      $("communityMemberMessage").textContent="Community count is temporarily unavailable.";
      $("communityGrowthLabel").textContent="Please refresh in a moment.";
      console.warn("Community stats:",error.message);
    }
    updateDashboardProgress();
  }
  function updateDashboardProgress(){
    const steps=[!!state.psnProfile,state.connected,state.games.length>0,state.xboxCardCreated];
    const ids=["stepProfile","stepPsn","stepGames","stepXbox"];
    const icons=["person","playstation","controller","xbox"];
    steps.forEach((done,i)=>{
      const el=$(ids[i]);if(!el)return;
      el.classList.toggle("complete",done);
      el.innerHTML=done?'<i class="bi bi-check-lg"></i>':'<i class="bi bi-'+icons[i]+'"></i>';
    });
    $("onboardingProgress").textContent=steps.filter(Boolean).length+" / 4";
    $("dashboardUsername").textContent=($("userEmail").textContent||"Player").split("@")[0]||"Player";
  }
  function renderDashboard(){updateDashboardProgress();}
  async function logActivity(event_type,message,metadata={}) {
    const {error}=await db.from("psn_activity").insert({user_id:state.user.id,event_type,message,metadata});
    if(error) console.warn("Activity log:",error.message);
  }
  async function loadWorkspace() {
    const [friends,settings,activity] = await Promise.all([
      db.from("psn_friends").select("*").order("online_id"),
      db.from("psn_settings").select("*").maybeSingle(),
      db.from("psn_activity").select("*").order("created_at",{ascending:false}).limit(40)
    ]);
    for(const result of [friends,settings,activity]) if(result.error) throw result.error;
    state.friends=friends.data||[]; state.settings=settings.data||{whitelist_patterns:[],theme:"dark"};
    state.activity=activity.data||[]; state.connected=!!state.npsso;
    applyTheme(state.settings.theme); renderAll(); updateDashboardProgress();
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
  function renderActivity(){$("activityList").replaceChildren();if(!state.activity.length){$("activityList").innerHTML='<div class="empty-card">Activity will appear here as you use the app.</div>';return;}state.activity.forEach(a=>{const el=document.createElement("div");el.className="activity-item";const icon={connected:"bi-link-45deg",synced:"bi-arrow-repeat",friend_removed:"bi-person-dash",settings_updated:"bi-sliders",disconnected:"bi-unlink"}[a.event_type]||"bi-dot";el.innerHTML='<div class="activity-icon"><i class="bi '+icon+'"></i></div><div class="activity-copy"><b>'+escapeHtml(a.message)+'</b><p>'+escapeHtml(a.metadata?.detail||"")+'</p><time>'+dateLabel(a.created_at)+'</time></div>';$("activityList").append(el);});}
  function renderInsights(){
    const active=state.friends.filter(f=>!f.removed_at),kept=active.filter(f=>f.is_kept),review=active.length-kept.length;
    const noted=active.filter(f=>(f.note||"").trim()).length;
    const tagCounts=new Map();active.forEach(f=>(f.tags||[]).forEach(t=>{const label=String(t||"").trim();if(label)tagCounts.set(label,(tagCounts.get(label)||0)+1);}));
    $("insightTotal").textContent=active.length.toLocaleString();$("insightNotes").textContent=noted.toLocaleString();$("insightTags").textContent=tagCounts.size.toLocaleString();
    $("insightKeepBar").style.width=(active.length?Math.round(kept.length/active.length*100):0)+"%";$("insightKeepLabel").textContent=kept.length+" protected";$("insightReviewLabel").textContent=review+" to review";
    const removed=state.friends.filter(f=>f.removed_at).length;
    const rows=[["Protected",kept.length,"keep"],["Needs review",review,"review"],["Previously removed",removed,"removed"]];
    $("insightBreakdown").innerHTML=rows.map(([label,count,kind])=>'<div class="breakdown-row"><div><span class="breakdown-dot '+kind+'"></span>'+label+'</div><b>'+count.toLocaleString()+'</b></div><div class="breakdown-track"><span class="'+kind+'" style="width:'+(state.friends.length?Math.round(count/state.friends.length*100):0)+'%"></span></div>').join("");
    const tags=[...tagCounts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8);
    $("insightTagList").innerHTML=tags.length?tags.map(([tag,count])=>'<div class="tag-stat"><span>'+escapeHtml(tag)+'</span><b>'+count+'</b></div>').join(""):'<div class="insight-empty">No tags yet. Add tags from a friend\'s edit button to organise your list.</div>';
    const cutoff=Date.now()-30*86400000,recent=state.activity.filter(a=>new Date(a.created_at).getTime()>=cutoff);
    const counts=[["Syncs",recent.filter(a=>a.event_type==="synced").length],["Friend removals",recent.filter(a=>a.event_type==="friend_removed").length],["Organisation updates",recent.filter(a=>a.event_type==="friend_updated"||a.event_type==="settings_updated").length]];
    const max=Math.max(1,...counts.map(x=>x[1]));
    $("insightActivity").innerHTML=counts.map(([label,count])=>'<div class="activity-bar-row"><span>'+label+'</span><div class="activity-bar-track"><i style="width:'+(count/max*100)+'%"></i></div><b>'+count+'</b></div>').join("")+'<div class="insight-muted">'+recent.length+' recorded actions in the last 30 days.</div>';
  }
  async function lookupPlayer(event){
    event.preventDefault();
    if(!state.npsso){notify("Connect your PlayStation account first.");connectModal.show();return;}
    const query=$("playerLookupInput").value.trim();if(!query)return;
    const button=$("playerLookupBtn"),result=$("playerLookupResult");
    button.disabled=true;button.innerHTML='<span class="spinner-border spinner-border-sm"></span> Searching…';
    result.innerHTML='<div class="profile-empty"><span class="spinner-border spinner-border-sm"></span> Searching PlayStation Network…</div>';
    try{
      const data=await api("lookup_player",{npsso:state.npsso,online_id:query});
      const p=data.profile||{},t=p.trophySummary?.earnedTrophies||{};
      const avatars=Array.isArray(p.avatarUrls)?p.avatarUrls:[];
      const avatar=avatars.map(a=>typeof a==="string"?a:(a.avatarUrl||a.url)).find(u=>typeof u==="string"&&/^https:\/\//i.test(u));
      const status=p.primaryOnlineStatus||p.presences?.[0]?.onlineStatus||"Unknown";
      const game=p.presences?.[0]?.titleInfo?.[0]?.titleName||p.presences?.[0]?.gameStatus||"";
      result.innerHTML='<article class="player-result-card"><div class="player-result-top">'+(avatar?'<img class="player-result-avatar" src="'+escapeHtml(avatar)+'" alt="">':'<div class="player-result-avatar-fallback"><i class="bi bi-person"></i></div>')+'<div class="player-result-name"><div class="eyebrow">PLAYSTATION PLAYER</div><h3>'+escapeHtml(p.onlineId||query)+'</h3><span class="player-presence '+(String(status).toLowerCase()==="online"?"is-online":"")+'">'+escapeHtml(status)+'</span></div><a class="btn btn-outline-soft btn-sm" href="https://psnprofiles.com/'+encodeURIComponent(p.onlineId||query)+'" target="_blank" rel="noopener">View trophy profile <i class="bi bi-box-arrow-up-right"></i></a></div><p class="player-result-bio">'+escapeHtml(p.aboutMe||"No public About Me text.")+'</p><div class="player-result-stats"><div><b>'+escapeHtml(p.trophySummary?.level??"—")+'</b><span>Trophy level</span></div><div><b>'+Number(t.platinum||0)+'</b><span>Platinum</span></div><div><b>'+Number(t.gold||0)+'</b><span>Gold</span></div><div><b>'+Number(t.silver||0)+'</b><span>Silver</span></div><div><b>'+Number(t.bronze||0)+'</b><span>Bronze</span></div></div>'+(game?'<div class="player-current-game"><i class="bi bi-controller"></i><span>Currently playing</span><b>'+escapeHtml(game)+'</b></div>':'')+'<div class="player-result-foot">Account reference: '+escapeHtml(p.accountId||"Not supplied")+'</div></article>';
      notify("Player profile loaded");
    }catch(error){result.innerHTML='<div class="profile-empty">'+escapeHtml(error.message)+'</div>';notify(error.message);}
    finally{button.disabled=false;button.innerHTML='Find player <i class="bi bi-arrow-right"></i>';}
  }
  function durationHours(value){
    if(typeof value==="number")return value/3600;
    const match=String(value||"").match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/i);
    return match?(Number(match[1]||0)+Number(match[2]||0)/60+Number(match[3]||0)/3600):0;
  }
  function formatHours(value){const hours=Number(value||0);if(!hours)return "—";return hours>=100?Math.round(hours).toLocaleString()+"h":hours.toFixed(1)+"h";}
  const collectionKey=()=> "playerbase:psn-collection:"+state.user.id;
  function loadCollection(){try{const saved=JSON.parse(localStorage.getItem(collectionKey())||"{}");state.collection=saved&&typeof saved==="object"?saved:{};}catch(e){state.collection={};}}
  function gameKey(game){return String(game.titleId||game.npTitleId||game.name||"").trim().toLowerCase();}
  function setGameStatus(key,status){if(!state.collection)state.collection={};if(status)state.collection[key]=status;else delete state.collection[key];try{localStorage.setItem(collectionKey(),JSON.stringify(state.collection));}catch(e){notify("Could not save your collection on this device.");}renderGames();}
  function renderGames(){
    const query=$("gameSearch").value.trim().toLowerCase(),platform=$("gamePlatformFilter").value,sort=$("gameSort").value,status=$("gameStatusFilter")?.value||"all";
    const games=state.games.filter(g=>(platform==="all"||g.category===platform)&&(!query||g.name.toLowerCase().includes(query))&&(status==="all"||(state.collection||{})[gameKey(g)]===status));
    const sorter={recent:(a,b)=>new Date(b.lastPlayedDateTime||0)-new Date(a.lastPlayedDateTime||0),hours:(a,b)=>durationHours(b.playDuration)-durationHours(a.playDuration),name:(a,b)=>a.name.localeCompare(b.name),first:(a,b)=>new Date(a.firstPlayedDateTime||0)-new Date(b.firstPlayedDateTime||0)};
    games.sort(sorter[sort]||sorter.recent);
    const counts={backlog:0,playing:0,completed:0};Object.values(state.collection||{}).forEach(s=>{if(counts[s]!==undefined)counts[s]++;});
    $("collectionBacklog").textContent=counts.backlog;$("collectionPlaying").textContent=counts.playing;$("collectionCompleted").textContent=counts.completed;
    $("gameLibraryGrid").innerHTML=games.length?games.map(g=>{const key=gameKey(g),current=(state.collection||{})[key]||"";const safeId=key.replace(/[^a-z0-9_-]/g,"");return '<article class="game-card"><div class="game-art">'+(g.imageUrl?'<img src="'+escapeHtml(g.imageUrl)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span><i class="bi bi-controller"></i></span>')+'<span class="game-platform">'+escapeHtml(g.category==="ps5_native_game"?"PS5":g.category==="ps4_game"?"PS4":g.category==="pspc_game"?"PC":"GAME")+'</span></div><div class="game-card-copy"><b>'+escapeHtml(g.name)+'</b><div class="game-card-meta"><span><i class="bi bi-clock"></i> '+formatHours(durationHours(g.playDuration))+'</span><span><i class="bi bi-controller"></i> '+Number(g.playCount||0)+' sessions</span></div><small>'+escapeHtml(g.lastPlayedDateTime?dateLabel(g.lastPlayedDateTime):"No recent play date")+'</small><label class="collection-status-label" for="collection-'+escapeHtml(safeId)+'">MY STATUS</label><select class="form-select form-select-sm collection-status-select" id="collection-'+escapeHtml(safeId)+'" data-collection-key="'+escapeHtml(key)+'"><option value="">Not organised</option><option value="backlog" '+(current==="backlog"?"selected":"")+'>Backlog</option><option value="playing" '+(current==="playing"?"selected":"")+'>Playing</option><option value="completed" '+(current==="completed"?"selected":"")+'>Completed</option><option value="dropped" '+(current==="dropped"?"selected":"")+'>Not playing</option></select></div></article>';}).join(""):'<div class="profile-empty">No games match those filters.</div>';
  }
  async function loadGames(){
    if(!state.npsso){$("gamesConnectPrompt").classList.remove("d-none");notify("Connect your PlayStation account first.");return;}
    const button=$("loadGamesBtn");button.disabled=true;button.innerHTML='<span class="spinner-border spinner-border-sm"></span> Loading…';
    try{
      const result=await api("my_games",{npsso:state.npsso});state.games=result.games||[];
      $("gamesConnectPrompt").classList.add("d-none");$("gameStats").classList.remove("d-none");
      $("gameCount").textContent=state.games.length.toLocaleString();
      const hours=state.games.reduce((sum,g)=>sum+durationHours(g.playDuration),0);$("gameHours").textContent=formatHours(hours);
      const recent=state.games.filter(g=>g.lastPlayedDateTime).sort((a,b)=>new Date(b.lastPlayedDateTime)-new Date(a.lastPlayedDateTime))[0];
      $("gameRecent").textContent=recent?.name||"—";
      $("gamePlatforms").textContent=[...new Set(state.games.map(g=>g.category).filter(Boolean))].map(x=>x==="ps5_native_game"?"PS5":x==="ps4_game"?"PS4":x==="pspc_game"?"PC":x).join(" · ")||"—";
      renderGames();updateDashboardProgress();notify("Loaded "+state.games.length+" games from PlayStation");
    }catch(error){notify(error.message);}
    finally{button.disabled=false;button.innerHTML='<i class="bi bi-arrow-repeat"></i> Load game library';}
  }
  function renderPsnProfile(profile){
    state.psnProfile=profile||{};
    const name=profile.onlineId||profile.onlineID||"PlayStation player";
    const about=profile.aboutMe||"";
    const avatarList=Array.isArray(profile.avatarUrls)?profile.avatarUrls:Array.isArray(profile.avatars)?profile.avatars:[];
    const avatars=avatarList.map(a=>typeof a==="string"?a:(a.url||a.avatarUrl)).filter(u=>typeof u==="string"&&/^https:\/\//i.test(u));
    const uniqueAvatars=[...new Set(avatars)];
    $("profileConnectPrompt").classList.add("d-none");$("psnProfileCard").classList.remove("d-none");
    $("psnProfileName").textContent=name;$("psnProfileAbout").textContent=about||"No About Me text is currently visible.";
    $("psnProfileAvatar").innerHTML=uniqueAvatars[0]?'<img src="'+escapeHtml(uniqueAvatars[0])+'" alt="PlayStation avatar">':'<i class="bi bi-person"></i>';
    const plus=profile.plus===1||profile.plus===true||profile.isPlus===true;
    const trophy=profile.trophySummary||profile.trophySummary?.earnedTrophies||{};
    const meta=[profile.accountId?"Account ID available":null,plus?"PlayStation Plus":null,profile.isOfficiallyVerified?"Verified profile":null].filter(Boolean);
    $("psnProfileMeta").innerHTML=meta.map(x=>'<span>'+escapeHtml(x)+'</span>').join("")||'<span>Profile details loaded</span>';
    $("profileLoadedAt").textContent="Loaded "+new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
    if(!$("aboutMeEditor").dataset.edited){$("aboutMeEditor").value=about;$("aboutMeEditor").dataset.current=about;}
    updateBioPreview();
    $("avatarGallery").innerHTML=uniqueAvatars.length?uniqueAvatars.map((url,i)=>'<button type="button" class="avatar-tile" data-avatar-index="'+i+'" title="Copy avatar image URL"><img src="'+escapeHtml(url)+'" alt="PSN avatar '+(i+1)+'" loading="lazy"><span>Copy image URL</span></button>').join(""):'<div class="profile-empty">Sony did not return avatar images for this profile.</div>';
    $("avatarGallery").querySelectorAll("[data-avatar-index]").forEach((button,i)=>button.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(uniqueAvatars[i]);notify("Avatar image URL copied");}catch(e){notify("Clipboard unavailable");}}));
    const earned=profile.trophySummary?.earnedTrophies||profile.trophySummary||{};
    const totals=[["Platinum",earned.platinum??earned.earnedTrophies?.platinum??0,"platinum"],["Gold",earned.gold??earned.earnedTrophies?.gold??0,"gold"],["Silver",earned.silver??earned.earnedTrophies?.silver??0,"silver"],["Bronze",earned.bronze??earned.earnedTrophies?.bronze??0,"bronze"]];
    const level=profile.trophySummary?.level??profile.trophySummary?.levelProgress??null;
    $("profileTrophySummary").innerHTML='<div class="trophy-level"><b>'+escapeHtml(level??"—")+'</b><span>Trophy level</span></div><div class="trophy-count-grid">'+totals.map(([label,count,kind])=>'<div class="trophy-count '+kind+'"><b>'+Number(count||0).toLocaleString()+'</b><span>'+label+'</span></div>').join("")+'</div>';
    updateDashboardProgress();
  }
  function updateBioPreview(){
    const value=$("aboutMeEditor").value||"";
    $("aboutMeCount").textContent=value.length+" / 140";
    $("aboutMePreview").textContent=value||"Your introduction will appear here.";
    $("aboutMeEditor").dataset.edited="true";
    try{sessionStorage.setItem("psn-about-me-draft",value);}catch(e){}
  }
  async function loadPsnProfile(){
    if(!state.npsso){$("profileConnectPrompt").classList.remove("d-none");notify("Connect your PlayStation account first.");return;}
    const button=$("loadProfileBtn");button.disabled=true;button.innerHTML='<span class="spinner-border spinner-border-sm"></span> Loading…';
    try{const result=await api("my_profile",{npsso:state.npsso});renderPsnProfile(result.profile||result);notify("PlayStation profile loaded");}
    catch(error){notify(error.message);}
    finally{button.disabled=false;button.innerHTML='<i class="bi bi-arrow-repeat"></i> Load PSN profile';}
  }
  function renderTagFilter(){const select=$("tagFilter");if(!select)return;const tags=[...new Set(state.friends.flatMap(f=>f.tags||[]).map(t=>String(t||"").trim()).filter(Boolean))].sort((x,y)=>x.localeCompare(y,undefined,{sensitivity:"base"}));select.innerHTML='<option value="">All tags</option>'+tags.map(tag=>'<option value="'+escapeHtml(tag)+'">'+escapeHtml(tag)+'</option>').join("");if(tags.includes(state.tagFilter))select.value=state.tagFilter;else{state.tagFilter="";select.value="";}}
  function renderAll(){renderTagFilter();renderStats();renderFriends();renderActivity();renderInsights();$("whitelistInput").value=(state.settings.whitelist_patterns||[]).join("\n");}
  function showView(name){const panel=$("view-"+name);if(!panel){console.warn("Unknown Playerbase view:",name);return;}document.querySelectorAll(".view-panel").forEach(v=>v.classList.add("d-none"));panel.classList.remove("d-none");document.querySelectorAll(".side-link[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===name));$("crumbCurrent").textContent={dashboard:"Dashboard",friends:"Friends Manager",profile:"PSN Profile Studio",games:"Game Library",explorer:"Player Explorer",xbox:"Xbox Gamer Card",insights:"PSN Insights",activity:"Account Activity",settings:"Account Settings",admin:"Owner Administration"}[name]||"Dashboard";if(name==="profile"&&state.connected&&!state.psnProfile)loadPsnProfile();if(name==="games"&&state.connected&&!state.games.length)loadGames();if(name==="insights")renderInsights();if(name==="activity")renderActivity();if(name==="settings"){const input=$("whitelistInput");if(input)input.value=(state.settings.whitelist_patterns||[]).join("\n");updateConnectionUI();}if(name==="admin"&&["owner","admin","staff"].includes(state.role))renderAdmin();if(name==="dashboard")renderDashboard();}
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
  function downloadFile(name,content,type){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
  function exportCsv(){const head=["Online ID","Display name","Status","Note","Tags","Removed"];const safeCell=value=>{let text=String(value??"");if(/^[\s\u0000-\u001f]*[=+@\-]/.test(text))text="\t"+text;return '"' + text.replace(/"/g,'""') + '"' ;};const lines=[head,...state.friends.map(f=>[f.online_id,f.display_name,f.removed_at?"Removed":f.is_kept?"Keep":"Review",f.note,(f.tags||[]).join("; "),f.removed_at||""])];const csv=lines.map(row=>row.map(safeCell).join(",")).join("\r\n");downloadFile("psn-friends.csv",csv,"text/csv;charset=utf-8");}
  function exportJson(){downloadFile("psn-friends.json",JSON.stringify({format:"psn-unfriender-friends",version:1,exported_at:new Date().toISOString(),friends:state.friends,settings:state.settings},null,2),"application/json");notify("Friends data export created");}
  async function syncFriends(){if(!state.npsso){connectModal.show();notify("Reconnect your PlayStation account to sync.");return;}setBusy(true,"syncBtn");try{const result=await api("load",{npsso:state.npsso});state.connected=true;await loadWorkspace();notify("Synced "+result.count+" friends · "+(result.usernames_found??0)+" profiles resolved · "+(result.usernames_missing??0)+" unresolved");}catch(e){notify(e.message);}finally{setBusy(false,"syncBtn");}}
  async function connect(){const token=$("npssoInput").value.trim();if(!token){$("connectError").textContent="Paste your NPSSO token first."; $("connectError").classList.remove("d-none");return;}const btn=$("saveConnectionBtn");btn.disabled=true;btn.innerHTML='<span class="spinner-border spinner-border-sm"></span> Verifying…';$("connectError").classList.add("d-none");try{const result=await api("connect",{npsso:token});state.npsso=token;state.connected=true;$("npssoInput").value="";connectModal.hide();await loadWorkspace();notify("PlayStation connected · "+(result.friend_count??"")+" friends · "+(result.usernames_found??0)+" profiles resolved · "+(result.usernames_missing??0)+" unresolved");}catch(e){$("connectError").textContent=e.message;$("connectError").classList.remove("d-none");}finally{btn.disabled=false;btn.innerHTML='Verify & connect <i class="bi bi-arrow-right"></i>';}}
  async function removeSelected(){const ids=[...state.selected];if(!ids.length)return;if(!state.npsso){connectModal.show();notify("Reconnect your PlayStation account before removing friends.");return;}const selected=state.friends.filter(f=>ids.includes(f.profile_id)&&!f.is_kept&&!f.removed_at);if(!selected.length){notify("Protected friends cannot be removed. Move them to Review first.");return;}const preview=selected.slice(0,8).map(f=>"@"+f.online_id).join(", ")+(selected.length>8?" and "+(selected.length-8)+" more":"");if(!confirm("Permanently remove "+selected.length+" friend(s) from PlayStation?\n\n"+preview+"\n\nThis cannot be undone. You would need to send a new friend request to reconnect."))return;setBusy(true,"bulkRemoveBtn");state.stopRequested=false;$("stopRemoveBtn").disabled=false;$("stopRemoveBtn").textContent="Stop";$("stopRemoveBtn").classList.remove("d-none");let removed=0,failed=[];try{
      // No backup step: removal still requires explicit review and confirmation.
      for(let i=0;i<selected.length;i+=10){if(state.stopRequested)break;const batch=selected.slice(i,i+10);const r=await api("remove",{profile_ids:batch.map(f=>f.profile_id),confirm:true,npsso:state.npsso});removed+=r.removed.length;failed.push(...r.failures);}state.selected.clear();await loadWorkspace();notify((state.stopRequested?"Stopped · ":"")+"Removed "+removed+" · "+failed.length+" failed");}catch(e){notify(e.message);}finally{$("stopRemoveBtn").classList.add("d-none");setBusy(false,"bulkRemoveBtn");}}
  async function saveSettings(){const patterns=$("whitelistInput").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);try{for(const p of patterns)new RegExp(p);const {error}=await db.from("psn_settings").upsert({user_id:state.user.id,whitelist_patterns:patterns,theme:state.settings.theme,updated_at:new Date().toISOString()},{onConflict:"user_id"});if(error)throw error;state.settings.whitelist_patterns=patterns;await logActivity("settings_updated","Updated whitelist protection",{pattern_count:patterns.length});notify("Whitelist saved");}catch(e){notify("Invalid regex or save error: "+e.message);}}
  async function removeConnection(){if(!confirm("Disconnect PlayStation? The temporary token held in this tab will be cleared. Your saved friend notes and tags will remain."))return;state.npsso=null;state.connected=false;await logActivity("disconnected","Disconnected PlayStation Network");await loadWorkspace();notify("PlayStation disconnected");}
  async function showApp(){ $("authScreen").classList.add("d-none");$("appShell").classList.remove("d-none");$("userEmail").textContent=state.user.email||"Signed in";try{const [p,r,s]=await Promise.all([db.from("psn_profiles").select("username").eq("user_id",state.user.id).maybeSingle(),db.from("psn_user_roles").select("role").eq("user_id",state.user.id).maybeSingle(),db.from("psn_subscriptions").select("plan_key,status").eq("user_id",state.user.id).maybeSingle()]);if(p.data?.username)$("userEmail").textContent=p.data.username;state.role=r.data?.role||"customer";state.plan=s.data?.plan_key||"free";state.subscriptionStatus=s.data?.status||"free";if($("userRank"))$("userRank").textContent=state.role.toUpperCase();if($("userPlan"))$("userPlan").textContent=state.plan.toUpperCase()+" · "+state.subscriptionStatus.toUpperCase();if(["owner","admin","staff"].includes(state.role))$("adminNav").classList.remove("d-none");else $("adminNav").classList.add("d-none");await loadWorkspace();loadCollection();loadXboxCard();await loadCommunityStats();showView("dashboard");}catch(e){notify(e.message);}}
  async function init(){
    if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("./sw.js").catch(()=>{});
    // Subscribe before reading the session so the PASSWORD_RECOVERY event is not missed.
    db.auth.onAuthStateChange(async(event,session)=>{
      if(event==="PASSWORD_RECOVERY"&&session){
        state.user=session.user;$("appShell").classList.add("d-none");$("authScreen").classList.remove("d-none");
        $("loginForm").classList.add("d-none");$("forgotPasswordBtn").classList.add("d-none");
        document.querySelector(".auth-mode-switch").classList.add("d-none");$("recoveryPanel").classList.remove("d-none");
        $("authTitle").textContent="Choose a new password.";$("authSubtitle").textContent="Set a new password for your Playerbase account.";
        $("authMessage").textContent="Your reset link is verified. Choose a strong new password.";
      }
      if(event==="SIGNED_IN"&&session){state.user=session.user;await showApp();}
      if(event==="SIGNED_OUT"){
        state.user=null;state.npsso=null;state.connected=false;state.friends=[];
        $("appShell").classList.add("d-none");$("authScreen").classList.remove("d-none");
        $("loginForm").classList.remove("d-none");$("forgotPasswordBtn").classList.remove("d-none");
        document.querySelector(".auth-mode-switch").classList.remove("d-none");$("recoveryPanel").classList.add("d-none");
      }
    });
    const {data:{session}}=await db.auth.getSession();
    if(session&&$("recoveryPanel").classList.contains("d-none")){state.user=session.user;await showApp();}
  }
  let authMode="login";
  function setAuthMode(mode){authMode=mode;const signup=mode==="signup";$("usernameField").classList.toggle("d-none",!signup);$("usernameInput").required=signup;$("emailInput").type=signup?"email":"text";$("emailInput").autocomplete=signup?"email":"username";$("emailInput").placeholder=signup?"you@example.com":"you@example.com or your_username";$("emailInput").previousElementSibling.textContent=signup?"Email address":"Email or username";$("passwordInput").autocomplete=signup?"new-password":"current-password";$("passwordInput").minLength=signup?10:1;$("authTitle").textContent=signup?"Create your account.":"Welcome back.";$("authSubtitle").textContent=signup?"Choose a username and set up your private workspace.":"Sign in with your email or username and password.";$("authSubmit").querySelector("span").textContent=signup?"Create account":"Log in";$("forgotPasswordBtn").classList.toggle("d-none",signup);document.querySelectorAll("[data-auth-mode]").forEach(b=>b.classList.toggle("active",b.dataset.authMode===mode));$("authMessage").textContent=signup?"Your username must be 3–24 letters, numbers or underscores.":"Enter your email or username and password."; }
  document.querySelectorAll("[data-auth-mode]").forEach(b=>b.addEventListener("click",()=>setAuthMode(b.dataset.authMode)));
  $("loginForm").addEventListener("submit",async e=>{e.preventDefault();const identifier=$("emailInput").value.trim();const password=$("passwordInput").value;const button=$("authSubmit");button.disabled=true;$("authMessage").textContent=authMode==="signup"?"Creating your account…":"Signing you in…";try{let result;if(authMode==="signup"){const username=$("usernameInput").value.trim();if(!/^[A-Za-z0-9_]{3,24}$/.test(username))throw new Error("Username must be 3–24 characters using letters, numbers or underscores.");result=await db.auth.signUp({email:identifier,password,options:{data:{username}}});if(result.error)throw result.error;if(result.data.session){$("authMessage").textContent="Account created. Welcome in!";}else{$("authMessage").textContent="Account created. Check your email to verify your address, then log in with your email or username and password.";}}else if(identifier.includes("@")){result=await db.auth.signInWithPassword({email:identifier,password});if(result.error)throw result.error;$("authMessage").textContent="Signed in successfully.";}else{if(!/^[A-Za-z0-9_]{3,24}$/.test(identifier))throw new Error("Enter a valid email address or username.");const response=await fetch(SUPABASE_URL+"/functions/v1/psn-auth",{method:"POST",headers:{"Content-Type":"application/json","apikey":SUPABASE_KEY},body:JSON.stringify({username:identifier,password})});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Unable to sign in.");result=await db.auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token});if(result.error)throw result.error;$("authMessage").textContent="Signed in successfully.";} }catch(error){$("authMessage").textContent=error.message||"Unable to complete sign in.";}finally{button.disabled=false;}});


  $("passwordRecoveryForm").addEventListener("submit",async e=>{e.preventDefault();const password=$("newPasswordInput").value;const confirmPassword=$("confirmPasswordInput").value;if(password.length<10){$("authMessage").textContent="Your new password must be at least 10 characters.";return;}if(password!==confirmPassword){$("authMessage").textContent="The passwords do not match.";return;}const button=$("saveNewPasswordBtn");button.disabled=true;button.textContent="Updating password…";try{const {error}=await db.auth.updateUser({password});if(error)throw error;$("authMessage").textContent="Password updated successfully. Opening your workspace…";$("recoveryPanel").classList.add("d-none");$("loginForm").classList.remove("d-none");document.querySelector(".auth-mode-switch").classList.remove("d-none");await showApp();}catch(error){$("authMessage").textContent=error.message||"Could not update your password.";}finally{button.disabled=false;button.innerHTML='Update password <i class="bi bi-arrow-right"></i>';}});

  $("forgotPasswordBtn").addEventListener("click",async()=>{const email=$("emailInput").value.trim();if(!email.includes("@")){$("authMessage").textContent="Enter the email address on your account first. Password reset cannot be sent to a username.";return;}const button=$("forgotPasswordBtn");button.disabled=true;$("authMessage").textContent="Sending password reset email…";try{const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});if(error)throw error;$("authMessage").textContent="If an account exists for that address, a password reset email has been sent.";}catch(error){$("authMessage").textContent=error.message||"Could not send the reset email.";}finally{button.disabled=false;}});

  $("adminNav").addEventListener("click",()=>{if(["owner","admin","staff"].includes(state.role))renderAdmin();});
  $("adminRefresh").addEventListener("click",renderAdmin);
  $("communityRefresh").addEventListener("click",loadCommunityStats);
  document.querySelectorAll("[data-go-view]").forEach(button=>button.addEventListener("click",()=>showView(button.dataset.goView)));
  document.querySelectorAll("[data-connect-psn]").forEach(button=>button.addEventListener("click",()=>connectModal.show()));
  $("adminMemberSearch").addEventListener("input",renderAdminRows);
  $("adminRoleFilter").addEventListener("change",renderAdminRows);
  $("adminMembers").addEventListener("click",async e=>{const button=e.target.closest("[data-save-role]");if(!button)return;const userId=button.dataset.saveRole;const select=$("adminMembers").querySelector('[data-user="'+CSS.escape(userId)+'"]');if(!select)return;button.disabled=true;try{await adminApi("set_role",{user_id:userId,role:select.value});notify("Member role updated");await renderAdmin();}catch(error){notify(error.message);}finally{button.disabled=false;}});
  const xboxStorageKey=()=> "playerbase:xbox-card:"+state.user.id;
  const refreshXboxPreview=()=>{$("xboxPreviewName").textContent=$("xboxGamertag").value.trim()||"YourGamertag";$("xboxPreviewBio").textContent=$("xboxBio").value.trim()||"Your gaming bio appears here.";};
  const loadXboxCard=()=>{try{const saved=JSON.parse(localStorage.getItem(xboxStorageKey())||"null");if(saved){$("xboxGamertag").value=saved.gamertag||"";$("xboxBio").value=saved.bio||"";state.xboxCardCreated=true;$("xboxSaveStatus").textContent="Saved in this browser · "+new Date(saved.saved_at).toLocaleString();}refreshXboxPreview();updateDashboardProgress();}catch(e){console.warn("Xbox card could not be loaded",e);}};
  $("xboxGamertag").addEventListener("input",refreshXboxPreview);
  $("xboxBio").addEventListener("input",refreshXboxPreview);
  $("saveXboxCard").addEventListener("click",()=>{const tag=$("xboxGamertag").value.trim();if(!tag){notify("Add your Xbox gamertag first.");$("xboxGamertag").focus();return;}const saved={gamertag:tag,bio:$("xboxBio").value.trim(),saved_at:new Date().toISOString()};localStorage.setItem(xboxStorageKey(),JSON.stringify(saved));state.xboxCardCreated=true;$("xboxSaveStatus").textContent="Saved in this browser · "+new Date(saved.saved_at).toLocaleString();updateDashboardProgress();notify("Xbox gamer card saved on this device.");});
  $("resetXboxCard").addEventListener("click",()=>{if(!confirm("Clear your saved Xbox gamer card from this browser?"))return;localStorage.removeItem(xboxStorageKey());$("xboxGamertag").value="";$("xboxBio").value="";state.xboxCardCreated=false;$("xboxSaveStatus").textContent="No saved gamer card on this device.";refreshXboxPreview();updateDashboardProgress();notify("Xbox gamer card cleared.");});
  $("copyXboxCard").addEventListener("click",async()=>{const tag=$("xboxGamertag").value.trim();if(!tag){notify("Add your Xbox gamertag first.");$("xboxGamertag").focus();return;}const card="XBOX PLAYER CARD\n"+tag+"\n"+$("xboxBio").value.trim()+"\nPLAYERBASE MEMBER";try{await navigator.clipboard.writeText(card);notify("Gamer card text copied.");}catch(e){notify("Clipboard access unavailable in this browser.");}});
  $("deleteAccountBtn").addEventListener("click",async()=>{if(!confirm("Permanently delete your Playerbase account and all saved workspace data? This cannot be undone."))return;const typed=prompt('Type DELETE to confirm permanent account deletion:');if(typed!=="DELETE")return;const button=$("deleteAccountBtn");button.disabled=true;button.textContent="Deleting account…";try{const {data:{session}}=await db.auth.getSession();if(!session?.access_token)throw new Error("Please sign in again before deleting your account.");const response=await fetch(SUPABASE_URL+"/functions/v1/psn-account",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+session.access_token,"apikey":SUPABASE_KEY},body:JSON.stringify({confirm:"DELETE"})});const result=await response.json().catch(()=>({error:"Unreadable response"}));if(!response.ok)throw new Error(result.error||"Account deletion failed.");notify("Account and saved workspace data deleted.");await db.auth.signOut({scope:"local"});}catch(error){notify(error.message||"Account deletion failed.");button.disabled=false;button.innerHTML='<i class="bi bi-trash3"></i> Delete my account';}});
  $("signOutBtn").addEventListener("click",async()=>{state.npsso=null;state.connected=false;state.selected.clear();await db.auth.signOut();});
  $("connectBtn").addEventListener("click",()=>state.connected?syncFriends():connectModal.show());$("connectPromptBtn").addEventListener("click",()=>connectModal.show());$("settingsConnectBtn").addEventListener("click",()=>connectModal.show());$("saveConnectionBtn").addEventListener("click",connect);$("syncBtn").addEventListener("click",syncFriends);
  $("insightsSyncBtn").addEventListener("click",()=>{renderInsights();notify("Insights refreshed from saved workspace data");});
  $("loadProfileBtn").addEventListener("click",loadPsnProfile);$("profileConnectBtn").addEventListener("click",()=>connectModal.show());
  $("playerLookupForm").addEventListener("submit",lookupPlayer);
    $("loadGamesBtn").addEventListener("click",loadGames);$("gamesConnectBtn").addEventListener("click",()=>connectModal.show());
  $("gameSearch").addEventListener("input",renderGames);$("gamePlatformFilter").addEventListener("change",renderGames);$("gameStatusFilter").addEventListener("change",renderGames);$("gameSort").addEventListener("change",renderGames);$("gameLibraryGrid").addEventListener("change",e=>{const select=e.target.closest("[data-collection-key]");if(select)setGameStatus(select.dataset.collectionKey,select.value);});

  $("aboutMeEditor").addEventListener("input",updateBioPreview);
  $("copyAboutMeBtn").addEventListener("click",async()=>{try{await navigator.clipboard.writeText($("aboutMeEditor").value);notify("About Me bio copied. Paste it into your PlayStation profile settings.");}catch(e){notify("Clipboard access unavailable");}});
  $("useCurrentBioBtn").addEventListener("click",()=>{$("aboutMeEditor").value=state.psnProfile?.aboutMe||$("aboutMeEditor").dataset.current||"";updateBioPreview();notify("Current PSN bio restored");});
  $("clearAboutMeBtn").addEventListener("click",()=>{$("aboutMeEditor").value="";updateBioPreview();});
  try{const savedDraft=sessionStorage.getItem("psn-about-me-draft");if(savedDraft!==null){$("aboutMeEditor").value=savedDraft;updateBioPreview();}}catch(e){}
  
  $("searchInput").addEventListener("input",e=>{state.search=e.target.value;renderFriends();});
  document.addEventListener("keydown",e=>{const target=e.target;const typing=target&&(target.isContentEditable||["INPUT","TEXTAREA","SELECT"].includes(target.tagName));if((e.key==="k"&&(e.ctrlKey||e.metaKey)||e.key==="/")&&!typing){e.preventDefault();showView("friends");$("searchInput").focus();}if(e.key==="Escape"&&target===$("searchInput")&&$("searchInput").value){$("searchInput").value="";state.search="";renderFriends();}});
  $("showNeedsIdBtn").addEventListener("click",()=>{state.filter="needs-id";document.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("active",x.dataset.filter==="needs-id"));renderFriends();});
  $("tagFilter").addEventListener("change",e=>{state.tagFilter=e.target.value;renderFriends();});
  $("friendSort").addEventListener("change",e=>{state.sort=e.target.value;renderFriends();}); // Snapshot-based timeline retired.
  document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{state.filter=b.dataset.filter;document.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("active",x===b));renderFriends();}));
  document.querySelectorAll(".side-link[data-view]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
  $("selectAll").addEventListener("change",e=>{visibleFriends().forEach(f=>e.target.checked?state.selected.add(f.profile_id):state.selected.delete(f.profile_id));renderFriends();});
  async function bulkSetKeep(keep){const targets=state.friends.filter(f=>state.selected.has(f.profile_id)&&!f.removed_at);if(!targets.length){notify("No active friends selected");return;}const ids=targets.map(f=>f.profile_id);try{const {error}=await db.from("psn_friends").update({is_kept:keep,updated_at:new Date().toISOString()}).eq("user_id",state.user.id).in("profile_id",ids);if(error)throw error;targets.forEach(f=>f.is_kept=keep);state.selected.clear();renderAll();notify(keep?"Selected friends protected":"Moved selected friends to review");}catch(e){notify(e.message);}}
  $("bulkKeepBtn").addEventListener("click",()=>bulkSetKeep(true));
  $("bulkReviewBtn").addEventListener("click",()=>bulkSetKeep(false));
  $("bulkRemoveBtn").addEventListener("click",removeSelected);$("stopRemoveBtn").addEventListener("click",()=>{state.stopRequested=true;$("stopRemoveBtn").textContent="Stopping…";$("stopRemoveBtn").disabled=true;});
  $("saveFriendBtn").addEventListener("click",async()=>{const f=state.friends.find(x=>x.profile_id===$("editProfileId").value);if(!f)return;const tags=$("tagsInput").value.split(",").map(t=>t.trim()).filter(Boolean).slice(0,20);try{await saveFriend(f,{note:$("noteInput").value.trim(),tags});friendModal.hide();notify("Friend details saved");}catch(e){notify(e.message);}});
  $("friendKeepToggle").addEventListener("click",async()=>{const f=state.friends.find(x=>x.profile_id===$("editProfileId").value);if(!f)return;try{await toggleKeep(f);$("friendKeepToggle").textContent=f.is_kept?"Move to review":"Protect friend";$("friendKeepToggle").className=f.is_kept?"btn btn-outline-soft":"btn btn-accent";const status=$("friendMeta").querySelector(".friend-org-status");if(status)status.textContent=f.is_kept?"Protected · Keep":"Review";}catch(e){notify(e.message);}});
  // Backup UI and snapshot controls are intentionally retired.
  $("saveSettingsBtn").addEventListener("click",saveSettings);$("disconnectBtn").addEventListener("click",removeConnection);
  $("exportCsvBtn").addEventListener("click",exportCsv);$("exportJsonBtn").addEventListener("click",exportJson);
  $("themeBtn").addEventListener("click",async()=>{const theme=state.settings.theme==="dark"?"light":"dark";applyTheme(theme);if(state.user){const {error}=await db.from("psn_settings").upsert({user_id:state.user.id,whitelist_patterns:state.settings.whitelist_patterns||[],theme,updated_at:new Date().toISOString()},{onConflict:"user_id"});if(error)notify(error.message);}});

  document.querySelectorAll('input[type="password"]').forEach(input=>{const wrap=document.createElement("div");wrap.className="password-field-wrap";input.parentNode.insertBefore(wrap,input);wrap.append(input);const toggle=document.createElement("button");toggle.type="button";toggle.className="password-visibility-toggle";toggle.setAttribute("aria-label","Show password");toggle.setAttribute("aria-pressed","false");toggle.innerHTML='<i class="bi bi-eye"></i>';toggle.addEventListener("click",()=>{const visible=input.type==="password";input.type=visible?"text":"password";toggle.setAttribute("aria-label",visible?"Hide password":"Show password");toggle.setAttribute("aria-pressed",String(visible));toggle.innerHTML=visible?'<i class="bi bi-eye-slash"></i>':'<i class="bi bi-eye"></i>';});wrap.append(toggle);});
  init();
})();