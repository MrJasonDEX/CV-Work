/* TavernStack Platform Control Centre — platform owner only */
(()=>{
 const $p=id=>document.getElementById(id);
 let platformAdmin=false;
 const escp=s=>typeof esc==='function'?esc(s):String(s??'');
 const moneyP=p=>'£'+(Number(p||0)/100).toFixed(2);
 const dateP=d=>d?new Date(d).toLocaleDateString('en-GB'):'—';
 const msgP=s=>typeof toast==='function'?toast(s):alert(s);
 window.platformCloseModal=()=>{const m=document.getElementById('modal');if(m)m.innerHTML=''};
 async function checkPlatformAdmin(){
   if(!user?.id){platformAdmin=false;return false}
   const {data,error}=await db.from('platform_admins').select('user_id').eq('user_id',user.id).maybeSingle();
   platformAdmin=!error&&!!data;
   const nav=$p('platform-owner-nav');
   if(nav)nav.hidden=!platformAdmin;
   return platformAdmin;
 }
 function addPlatformNav(){
   const nav=document.querySelector('.nav');
   if(!nav||$p('platform-owner-nav'))return;
   const section=document.createElement('div');
   section.id='platform-owner-nav';
   section.hidden=true;
   section.innerHTML='<div class="nav-label">PLATFORM OWNER</div><button data-page="platform" onclick="go(\'platform\')"><span class="nav-icon">⚙</span>Platform control centre</button><button data-page="platform-enquiries" onclick="go(\'platform-enquiries\')"><span class="nav-icon">✉</span>Enquiries & feedback <span id="platform-enquiry-count" class="pill amber" hidden></span></button>';
   nav.appendChild(section);
 }
 async function platformPage(){
   if(!await checkPlatformAdmin())return '<div class="notice error">Platform owner access required.</div>';
   const [plansRes,subsRes,workspacesRes,venuesRes,membersRes,activityRes,requestsRes]=await Promise.all([
     db.from('subscription_plans').select('*').order('sort_order'),
     db.rpc('platform_list_subscriptions'),
     db.from('workspaces').select('id,name,created_at,created_by').order('created_at',{ascending:false}),
     db.from('venues').select('id,workspace_id,name,active'),
     db.from('workspace_members').select('workspace_id,user_id,role'),
     db.from('audit_log').select('workspace_id,created_at').order('created_at',{ascending:false}).limit(3000),
     db.from('access_requests').select('id,name,venue_name,email,phone,plan_code,message,status,admin_notes,contacted_at,created_at,updated_at').order('created_at',{ascending:false}).limit(200)
   ]);
   const error=[plansRes,subsRes,workspacesRes,venuesRes,membersRes,activityRes,requestsRes].find(x=>x.error);
   if(error)return '<div class="notice error">Unable to load platform controls: '+escp(error.error.message)+'</div>';
   const plans=plansRes.data||[],subs=subsRes.data||[],ws=workspacesRes.data||[],venues=venuesRes.data||[],members=membersRes.data||[],activity=activityRes.data||[],requests=requestsRes.data||[];
   const subsByWorkspace=new Map(subs.map(x=>[x.workspace_id,x]));
   const venueCounts=new Map(),userCounts=new Map(),lastActivity=new Map();
   venues.forEach(v=>venueCounts.set(v.workspace_id,(venueCounts.get(v.workspace_id)||0)+1));
   members.forEach(m=>userCounts.set(m.workspace_id,(userCounts.get(m.workspace_id)||0)+1));
   activity.forEach(a=>{if(!lastActivity.has(a.workspace_id))lastActivity.set(a.workspace_id,a.created_at)});
   const active=subs.filter(x=>(x.lifecycle_status||x.status)==='active').length,trials=subs.filter(x=>(x.lifecycle_status||x.status)==='trial'&&(!x.trial_ends_at||new Date(x.trial_ends_at)>new Date())).length,paused=subs.filter(x=>['paused','cancelled'].includes(x.lifecycle_status||x.status)||((x.lifecycle_status||x.status)==='trial'&&x.trial_ends_at&&new Date(x.trial_ends_at)<=new Date())).length;
   const planOptions=plans.filter(p=>p.active).map(p=>'<option value="'+escp(p.code)+'">'+escp(p.name)+' · '+moneyP(p.monthly_price_pence)+'/mo</option>').join('');
   const companyRows=ws.map(w=>{
     const x=subsByWorkspace.get(w.id)||{},status=x.lifecycle_status||x.status||'unconfigured',count=venueCounts.get(w.id)||0,users=userCounts.get(w.id)||0;
     const expired=status==='trial'&&x.trial_ends_at&&new Date(x.trial_ends_at)<=new Date(),displayStatus=expired?'paused':status;
     const cls=displayStatus==='active'?'green':displayStatus==='trial'?'amber':['paused','cancelled','past_due','suspended'].includes(displayStatus)?'red':'';
     return '<tr><td><strong>'+escp(w.name)+'</strong><div class="small muted">'+escp(w.id)+'</div></td><td>'+escp(x.plan_code||'—')+'</td><td><span class="pill '+cls+'">'+escp(displayStatus)+'</span></td><td>'+count+' / '+Number(x.venue_limit||1)+'</td><td>'+users+'</td><td>'+dateP(lastActivity.get(w.id)||w.created_at)+'</td><td>'+dateP(x.trial_ends_at)+'</td><td><button onclick="platformEditSubscription(\''+w.id+'\')">Manage</button></td></tr>';
   }).join('')||'<tr><td colspan="8" class="empty">No customer companies yet.</td></tr>';
   const requestRows=requests.map(r=>'<tr><td><strong>'+escp(r.name)+'</strong><div class="small muted">'+escp(r.venue_name)+'</div></td><td><a href="mailto:'+escp(r.email)+'">'+escp(r.email)+'</a><div class="small muted">'+escp(r.phone||'No phone')+'</div></td><td>'+escp(r.plan_code)+'</td><td>'+dateP(r.created_at)+'</td><td><span class="pill">'+escp(r.status)+'</span></td><td><textarea id="requestNotes-'+r.id+'" rows="2" placeholder="Private notes">'+escp(r.admin_notes||'')+'</textarea><button class="soft" onclick="platformSaveRequestNotes(\''+r.id+'\')">Save notes</button></td><td>'+(r.status!=='contacted'&&r.status!=='converted'?'<button class="soft" onclick="platformUpdateAccessRequest(\''+r.id+'\',\'contacted\')">Mark contacted</button> ':'')+(r.status!=='converted'?'<button class="primary" onclick="platformUpdateAccessRequest(\''+r.id+'\',\'converted\')">Mark converted</button>':'')+'</td></tr>').join('')||'<tr><td colspan="7" class="empty">No access requests yet.</td></tr>';
   return '<div class="welcome-panel"><div><div class="eyebrow">TAVERNSTACK · PLATFORM OWNER</div><h2>Platform control centre</h2><p>Manage customer companies, access requests, plans and trials manually. No online payments are enabled.</p></div><div class="welcome-mark">TS</div></div>'+
   '<div class="grid dashboard-stats"><div class="card"><div class="stat-label">CUSTOMER WORKSPACES</div><div class="stat">'+ws.length+'</div></div><div class="card"><div class="stat-label">ACTIVE</div><div class="stat">'+active+'</div></div><div class="card"><div class="stat-label">TRIAL</div><div class="stat">'+trials+'</div></div><div class="card"><div class="stat-label">PAUSED / CANCELLED</div><div class="stat">'+paused+'</div></div></div>'+
   '<div class="section"><h2>Register a customer company</h2><span class="small muted">The owner must already have registered a TavernStack login.</span></div>'+
   '<div class="card"><div class="form-grid"><div><label>Company / pub group name</label><input id="pCompany" placeholder="e.g. The Example Pub Company"></div><div><label>First venue name</label><input id="pVenue" placeholder="e.g. The Example Arms"></div><div><label>Owner login email</label><input id="pOwnerEmail" type="email" placeholder="owner@example.co.uk"></div><div><label>Starting plan</label><select id="pPlan">'+planOptions+'</select></div><div><label>Trial length (days)</label><input id="pTrialDays" type="number" min="0" max="90" value="14"></div><div><label>Venue allowance (within plan limit)</label><input id="pVenueLimit" type="number" min="1" value="1"></div><div class="full"><label>Private company notes</label><textarea id="pNotes" rows="2" placeholder="Onboarding notes, agreed terms, contact details…"></textarea></div></div><button class="primary" style="margin-top:14px" onclick="platformCreateCompany()">Create company and grant trial</button><div class="small muted" style="margin-top:9px">This creates the company workspace, first venue, owner membership and trial record. The owner must already have a login.</div></div>'+
   '<div class="section"><h2>Customer companies</h2><button onclick="platformPageRefresh()">Refresh</button></div>'+
   '<div class="table-wrap"><table><thead><tr><th>Company</th><th>Plan</th><th>Status</th><th>Venues</th><th>Users</th><th>Last activity</th><th>Trial ends</th><th></th></tr></thead><tbody>'+companyRows+'</tbody></table></div>'+
   '<div class="section"><h2>Access requests</h2><span class="small muted">'+requests.length+' submissions · private to platform owners</span></div><div class="table-wrap"><table><thead><tr><th>Contact / venue</th><th>Email / phone</th><th>Plan</th><th>Received</th><th>Status</th><th>Private notes</th><th>Actions</th></tr></thead><tbody>'+requestRows+'</tbody></table></div>'+
   '<div class="section"><h2>Available plans</h2></div><div class="grid">'+plans.map(p=>'<div class="card"><div class="stat-label">'+escp(p.code.toUpperCase())+'</div><h2>'+escp(p.name)+'</h2><div class="stat">'+moneyP(p.monthly_price_pence)+'</div><div class="small muted">per month · '+Number(p.venue_limit)+' venues · '+Number(p.staff_limit||5)+' staff</div><p class="small">'+escp(p.description||'')+'</p><span class="pill">'+(p.active?'Available':'Disabled')+'</span></div>').join('')+'</div>';
 }

 async function platformEnquiriesPage(){
   if(!await checkPlatformAdmin())return '<div class="notice error">Platform owner access required.</div>';
   const {data,error}=await db.from('access_requests').select('id,name,venue_name,email,phone,plan_code,message,status,admin_notes,contacted_at,created_at,updated_at').order('created_at',{ascending:false}).limit(200);
   if(error)return '<div class="notice error">Unable to load enquiries: '+escp(error.message)+'</div>';
   const rows=data||[],counts={new:0,contacted:0,converted:0,closed:0};rows.forEach(r=>counts[r.status]=(counts[r.status]||0)+1);
   const cards=rows.map(r=>{
     const status=r.status||'new',cls=status==='new'?'amber':status==='converted'?'green':status==='closed'?'red':'';
     const subject='TavernStack enquiry — '+r.venue_name;
     const emailUrl='mailto:'+encodeURIComponent(r.email)+'?subject='+encodeURIComponent(subject);
     const phoneUrl=r.phone?'tel:'+encodeURIComponent(r.phone):'';
     return '<article class="card platform-enquiry-card" data-enquiry-status="'+escp(status)+'" style="margin-bottom:14px">'+
       '<div class="row" style="align-items:flex-start"><div><div class="eyebrow">ENQUIRY · '+dateP(r.created_at)+'</div><h2 style="margin:5px 0 3px">'+escp(r.name)+'</h2><div class="muted">'+escp(r.venue_name)+'</div></div><span class="pill '+cls+'">'+escp(status.replace('_',' '))+'</span></div>'+
       '<div class="grid two" style="margin-top:12px"><div><div class="stat-label">EMAIL</div><a href="'+emailUrl+'">'+escp(r.email)+'</a></div><div><div class="stat-label">PHONE</div>'+(r.phone?'<a href="'+phoneUrl+'">'+escp(r.phone)+'</a>':'<span class="muted">Not provided</span>')+'</div><div><div class="stat-label">PLAN OF INTEREST</div><strong>'+escp(r.plan_code)+'</strong></div><div><div class="stat-label">RECEIVED</div><strong>'+new Date(r.created_at).toLocaleString('en-GB')+'</strong></div></div>'+
       '<div style="margin-top:14px"><div class="stat-label">MESSAGE / WHAT THEY NEED</div><div style="white-space:pre-wrap;overflow-wrap:anywhere;margin-top:6px">'+(r.message?escp(r.message):'<span class="muted">No additional message supplied.</span>')+'</div></div>'+
       '<div style="margin-top:16px"><label for="requestNotes-'+r.id+'">Private follow-up notes</label><textarea id="requestNotes-'+r.id+'" rows="3" maxlength="5000" placeholder="Record when you contacted them, what was discussed and the next step…">'+escp(r.admin_notes||'')+'</textarea><div class="small muted">Only platform owners can see these notes.</div></div>'+
       '<div class="quick-actions" style="margin-top:12px">'+
       '<a href="'+emailUrl+'" style="display:inline-flex;align-items:center;padding:10px 14px;border-radius:9px;background:var(--ts-subtle);color:var(--ts-ink);text-decoration:none;font-weight:750">Email contact</a>'+
       (r.phone?'<a href="'+phoneUrl+'" style="display:inline-flex;align-items:center;padding:10px 14px;border-radius:9px;background:var(--ts-ink);color:var(--ts-border);text-decoration:none;font-weight:700">Call contact</a>':'')+
       '<button class="soft" onclick="platformSaveRequestNotes(\''+r.id+'\')">Save private notes</button>'+
       '<select aria-label="Update enquiry status" onchange="platformUpdateAccessRequest(\''+r.id+'\',this.value)">'+['new','contacted','converted','closed'].map(s=>'<option value="'+s+'" '+(s===status?'selected':'')+'>'+s.replace('_',' ').replace(/^\w/,x=>x.toUpperCase())+'</option>').join('')+'</select>'+
       '</div></article>';
   }).join('')||'<div class="card empty">No enquiries have been submitted yet. New homepage requests will appear here automatically.</div>';
   return '<div class="welcome-panel"><div><div class="eyebrow">TAVERNSTACK · OWNER INBOX</div><h2>Enquiries & feedback</h2><p>Every homepage access request, with contact details and private follow-up notes. You decide who to contact and when.</p></div><div class="welcome-mark">✉</div></div>'+
   '<div class="grid dashboard-stats"><div class="card"><div class="stat-label">NEW ENQUIRIES</div><div class="stat">'+counts.new+'</div></div><div class="card"><div class="stat-label">CONTACTED</div><div class="stat">'+counts.contacted+'</div></div><div class="card"><div class="stat-label">CONVERTED</div><div class="stat">'+counts.converted+'</div></div><div class="card"><div class="stat-label">CLOSED</div><div class="stat">'+counts.closed+'</div></div></div>'+
   '<div class="section"><h2>All submissions</h2><div class="toolbar"><label for="platformEnquiryFilter">Show</label><select id="platformEnquiryFilter" onchange="platformFilterEnquiries()"><option value="all">All enquiries</option><option value="new">New</option><option value="contacted">Contacted</option><option value="converted">Converted</option><option value="closed">Closed</option></select><button class="soft" onclick="go(\'platform-enquiries\')">Refresh</button></div></div>'+
   '<div id="platform-enquiry-list">'+cards+'</div>';
 }
 window.platformFilterEnquiries=function(){
   const filter=$p('platformEnquiryFilter')?.value||'all';
   document.querySelectorAll('.platform-enquiry-card').forEach(card=>card.hidden=filter!=='all'&&card.dataset.enquiryStatus!==filter);
 };
 async function refreshPlatformEnquiryBadge(){
   if(!await checkPlatformAdmin())return;
   const badge=$p('platform-enquiry-count');if(!badge)return;
   const {count,error}=await db.from('access_requests').select('id',{count:'exact',head:true}).eq('status','new');
   if(error)return;
   badge.textContent=String(count||0);badge.hidden=!(count>0);
 }
 window.platformCreateCompany=async function(){
   if(!await checkPlatformAdmin())return msgP('Platform owner access required.');
   const company=$p('pCompany').value.trim(),venueName=$p('pVenue').value.trim(),email=$p('pOwnerEmail').value.trim();
   const days=Number($p('pTrialDays').value),limit=Number($p('pVenueLimit').value);
   if(!company||!venueName||!email)return msgP('Enter the company, first venue and owner email.');
   if(!Number.isInteger(days)||days<0||days>90||!Number.isInteger(limit)||limit<1)return msgP('Trial must be 0–90 days and venue allowance at least 1.');
   const {data,error}=await db.rpc('platform_create_customer_workspace',{p_company_name:company,p_venue_name:venueName,p_owner_email:email,p_plan_code:$p('pPlan').value,p_trial_days:days,p_venue_limit:limit,p_admin_notes:$p('pNotes').value.trim()||null});
   if(error)return msgP(error.message);
   msgP('Customer company created. Workspace: '+data.workspace_id);await render();
 };
 window.platformEditSubscription=async function(workspaceId){
   if(!await checkPlatformAdmin())return msgP('Platform owner access required.');
   const {data:sub,error}=await db.rpc('platform_get_subscription',{p_workspace_id:workspaceId});
   const {data:w}=await db.from('workspaces').select('name').eq('id',workspaceId).maybeSingle();const {data:privateNotes}=await db.from('platform_company_notes').select('notes').eq('workspace_id',workspaceId).maybeSingle();
   if(error)return msgP(error.message);
   const plans=await db.from('subscription_plans').select('code,name').order('sort_order');
   const options=(plans.data||[]).map(p=>'<option value="'+escp(p.code)+'" '+(p.code===sub?.plan_code?'selected':'')+'>'+escp(p.name)+'</option>').join('');
   $('modal').innerHTML='<div class="modal-bg"><div class="modal"><div class="modal-head"><h2>Manage '+escp(w?.name||'customer')+'</h2><button onclick="platformCloseModal()">✕</button></div><label>Plan</label><select id="pePlan">'+options+'</select><label>Subscription status</label><select id="peStatus">'+['trial','active','paused','cancelled'].map(x=>'<option '+(x===(sub?.lifecycle_status||(['past_due','suspended'].includes(sub?.status)?'paused':(sub?.status||'trial')))?'selected':'')+' value="'+x+'">'+x.replace('_',' ')+'</option>').join('')+'</select><label>Trial end date</label><input id="peTrial" type="date" value="'+(sub?.trial_ends_at?new Date(sub.trial_ends_at).toISOString().slice(0,10):'')+'"><label>Venue allowance</label><input id="peLimit" type="number" min="1" value="'+Number(sub?.venue_limit||1)+'"><label>Billing email</label><input id="peEmail" type="email" value="'+escp(sub?.billing_email||'')+'"><label>Internal notes</label><textarea id="peNotes">'+escp(privateNotes?.notes||'')+'</textarea><button class="primary" style="width:100%;margin-top:15px" onclick="platformSaveSubscription(\''+workspaceId+'\')">Save subscription</button></div></div>';
 };
 window.platformSaveSubscription=async function(workspaceId){
   if(!await checkPlatformAdmin())return msgP('Platform owner access required.');
   const trial=$p('peTrial').value;
   const selectedStatus=$p('peStatus').value;const payload={plan_code:$p('pePlan').value,lifecycle_status:selectedStatus,trial_ends_at:trial?new Date(trial+'T23:59:59Z').toISOString():null,venue_limit:Math.max(1,Number($p('peLimit').value)||1),billing_email:$p('peEmail').value.trim()||null};
   if(payload.lifecycle_status==='trial'&&!payload.trial_ends_at)return msgP('Set a trial end date for a trial subscription.');
   const {error}=await db.rpc('platform_update_subscription',{p_workspace_id:workspaceId,p_plan_code:payload.plan_code,p_lifecycle_status:payload.lifecycle_status,p_trial_ends_at:payload.trial_ends_at,p_venue_limit:payload.venue_limit,p_billing_email:payload.billing_email});
   if(error)return msgP(error.message);const {error:notesError}=await db.from('platform_company_notes').upsert({workspace_id:workspaceId,notes:$p('peNotes').value.trim(),updated_by:user.id,updated_at:new Date().toISOString()},{onConflict:'workspace_id'});if(notesError)return msgP(notesError.message);platformCloseModal();msgP('Customer subscription updated.');await render();
 };
 window.platformUpdateAccessRequest=async function(id,status){
   if(!await checkPlatformAdmin())return msgP('Platform owner access required.');
   if(!['contacted','converted','closed'].includes(status))return msgP('Choose a valid request status.');
   const payload={status,updated_at:new Date().toISOString()};
   if(status==='contacted')payload.contacted_at=new Date().toISOString();
   const {error}=await db.from('access_requests').update(payload).eq('id',id);
   if(error)return msgP(error.message);msgP('Enquiry status updated.');await refreshPlatformEnquiryBadge();await render();
 };
 window.platformSaveRequestNotes=async function(id){
   if(!await checkPlatformAdmin())return msgP('Platform owner access required.');
   const notes=$p('requestNotes-'+id)?.value||'';
   const {error}=await db.from('access_requests').update({admin_notes:notes,updated_at:new Date().toISOString()}).eq('id',id);
   if(error)return msgP(error.message);msgP('Private notes saved.');
 };
 window.platformPageRefresh=()=>render();
 const platformRoutes={platform:platformPage,'platform-enquiries':platformEnquiriesPage};
 const oldGo=window.go;
 window.go=function(p){
   if(platformRoutes[p]){page=p;closeSide();document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===p));$('pageTitle').textContent=p==='platform-enquiries'?'Enquiries & feedback':'Platform control centre';$('dateLabel').textContent=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});render();return}
   return oldGo(p);
 };
 const oldRender=window.render;
 window.render=async function(){
   if(platformRoutes[page]){
     if(!await checkPlatformAdmin()){$('content').innerHTML='<div class="notice error">Platform owner access required.</div>';return}
     try{$('content').innerHTML=await platformPage()}catch(e){$('content').innerHTML='<div class="notice error">Platform controls failed: '+escp(e.message)+'</div>'}
     return;
   }
   return oldRender();
 };
 const oldApply=window.applyRoleNavigation;
 window.applyRoleNavigation=function(){if(oldApply)oldApply();checkPlatformAdmin()};
 window.addEventListener('load',()=>{addPlatformNav();checkPlatformAdmin();refreshPlatformEnquiryBadge();});
})();
