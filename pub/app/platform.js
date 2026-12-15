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
   section.innerHTML='<div class="nav-label">PLATFORM OWNER</div><button data-page="platform" onclick="go(\'platform\')"><span class="nav-icon">⚙</span>Platform control centre</button>';
   nav.appendChild(section);
 }
 async function platformPage(){
   if(!await checkPlatformAdmin())return '<div class="notice error">Platform owner access required.</div>';
   const [settingsRes,plansRes,subsRes,workspacesRes,venuesRes]=await Promise.all([
     db.from('platform_settings').select('*').eq('id',true).maybeSingle(),
     db.from('subscription_plans').select('*').order('sort_order'),
     db.from('subscription_accounts').select('*').order('created_at',{ascending:false}),
     db.from('workspaces').select('id,name,created_at,created_by').order('created_at',{ascending:false}),
     db.from('venues').select('id,workspace_id,name,active')
   ]);
   const error=[settingsRes,plansRes,subsRes,workspacesRes,venuesRes].find(x=>x.error);
   if(error)return '<div class="notice error">Unable to load platform controls: '+escp(error.error.message)+'</div>';
   const s=settingsRes.data||{},plans=plansRes.data||[],subs=subsRes.data||[],ws=workspacesRes.data||[],venues=venuesRes.data||[];
   const subsByWorkspace=new Map(subs.map(x=>[x.workspace_id,x]));
   const venueCounts=new Map();venues.forEach(v=>venueCounts.set(v.workspace_id,(venueCounts.get(v.workspace_id)||0)+1));
   const active=subs.filter(x=>x.status==='active').length,trials=subs.filter(x=>x.status==='trial').length,overdue=subs.filter(x=>['past_due','suspended','cancelled'].includes(x.status)).length;
   const planOptions=plans.filter(p=>p.active).map(p=>'<option value="'+escp(p.code)+'">'+escp(p.name)+' · '+moneyP(p.monthly_price_pence)+'/mo</option>').join('');
   const companyRows=ws.map(w=>{
     const x=subsByWorkspace.get(w.id)||{},status=x.status||'unconfigured';
     const cls=status==='active'?'green':status==='trial'?'amber':['past_due','suspended','cancelled'].includes(status)?'red':'';
     return '<tr><td><strong>'+escp(w.name)+'</strong><div class="small muted">'+escp(w.id)+'</div></td><td>'+escp(x.billing_email||'—')+'</td><td>'+escp(x.plan_code||'—')+'</td><td><span class="pill '+cls+'">'+escp(status)+'</span></td><td>'+dateP(x.trial_ends_at)+'</td><td>'+((venueCounts.get(w.id)||0))+' / '+Number(x.venue_limit||1)+'</td><td><button onclick="platformEditSubscription(\''+w.id+'\')">Manage</button></td></tr>';
   }).join('')||'<tr><td colspan="7" class="empty">No customer companies yet.</td></tr>';
   return '<div class="welcome-panel"><div><div class="eyebrow">TAVERNSTACK · PLATFORM OWNER</div><h2>Platform control centre</h2><p>Manage your payment configuration, customer companies, trials and subscription access.</p></div><div class="welcome-mark">TS</div></div>'+
   '<div class="grid dashboard-stats"><div class="card"><div class="stat-label">CUSTOMER WORKSPACES</div><div class="stat">'+ws.length+'</div></div><div class="card"><div class="stat-label">ACTIVE SUBSCRIPTIONS</div><div class="stat">'+active+'</div></div><div class="card"><div class="stat-label">LIVE TRIALS</div><div class="stat">'+trials+'</div></div><div class="card"><div class="stat-label">PAST DUE / SUSPENDED</div><div class="stat">'+overdue+'</div></div></div>'+
   '<div class="section"><h2>Payment provider settings</h2><span class="pill amber">Payment processing not connected</span></div>'+
   '<div class="card"><div class="notice">You can save your Revolut Merchant Account ID here. Do not paste a Revolut password, private API key, secret key or card details into this screen. This setting records the account reference only; it does not activate recurring charges.</div>'+
   '<div class="form-grid"><div><label>Payment provider</label><select id="pProvider"><option value="manual" '+(s.payment_provider==='manual'?'selected':'')+'>Manual / not connected</option><option value="revolut" '+(s.payment_provider==='revolut'?'selected':'')+'>Revolut</option></select></div><div><label>Revolut environment</label><select id="pEnvironment"><option value="sandbox" '+(s.revolut_environment!=='production'?'selected':'')+'>Sandbox / test</option><option value="production" '+(s.revolut_environment==='production'?'selected':'')+'>Production / live</option></select></div><div class="full"><label>Revolut Merchant Account ID</label><input id="pRevolutId" autocomplete="off" placeholder="Paste your Merchant Account ID" value="'+escp(s.revolut_merchant_account_id||'')+'"></div><div class="full"><label>Hosted checkout URL (optional)</label><input id="pCheckout" type="url" placeholder="https://..." value="'+escp(s.revolut_checkout_url||'')+'"></div><div><label>Billing contact email</label><input id="pBillingEmail" type="email" value="'+escp(s.billing_contact_email||user.email||'')+'"></div></div><button class="primary" style="margin-top:14px" onclick="platformSaveSettings()">Save payment settings</button></div>'+
   '<div class="section"><h2>Register a customer company</h2><span class="small muted">The owner must already have registered a TavernStack login.</span></div>'+
   '<div class="card"><div class="form-grid"><div><label>Company / pub group name</label><input id="pCompany" placeholder="e.g. The Example Pub Company"></div><div><label>First venue name</label><input id="pVenue" placeholder="e.g. The Example Arms"></div><div><label>Owner login email</label><input id="pOwnerEmail" type="email" placeholder="owner@example.co.uk"></div><div><label>Starting plan</label><select id="pPlan">'+planOptions+'</select></div><div><label>Trial length (days)</label><input id="pTrialDays" type="number" min="0" max="90" value="14"></div><div><label>Venue allowance</label><input id="pVenueLimit" type="number" min="1" value="1"></div><div class="full"><label>Internal notes</label><textarea id="pNotes" rows="2" placeholder="Onboarding notes, agreed pricing, contact details…"></textarea></div></div><button class="primary" style="margin-top:14px" onclick="platformCreateCompany()">Create company and grant trial</button><div class="small muted" style="margin-top:9px">Creating a customer requires their email to have a registered TavernStack account. This creates their company workspace, first venue, owner membership and trial record.</div></div>'+
   '<div class="section"><h2>Customer subscriptions</h2><button onclick="platformPageRefresh()">Refresh</button></div>'+
   '<div class="table-wrap"><table><thead><tr><th>Company</th><th>Billing email</th><th>Plan</th><th>Status</th><th>Trial ends</th><th>Venues</th><th></th></tr></thead><tbody>'+companyRows+'</tbody></table></div>'+
   '<div class="section"><h2>Available plans</h2></div><div class="grid">'+plans.map(p=>'<div class="card"><div class="stat-label">'+escp(p.code.toUpperCase())+'</div><h2>'+escp(p.name)+'</h2><div class="stat">'+moneyP(p.monthly_price_pence)+'</div><div class="small muted">per month · '+Number(p.venue_limit)+' venue allowance</div><p class="small">'+escp(p.description||'')+'</p><span class="pill '+(p.active?'green':'red')+'">'+(p.active?'Available':'Disabled')+'</span></div>').join('')+'</div>';
 }
 window.platformSaveSettings=async function(){
   if(!await checkPlatformAdmin())return msgP('Platform owner access required.');
   const id=($p('pRevolutId').value||'').trim(),checkout=($p('pCheckout').value||'').trim();
   if(checkout&&!/^https:\/\//i.test(checkout))return msgP('Checkout URL must start with https://');
   const payload={id:true,payment_provider:$p('pProvider').value,revolut_environment:$p('pEnvironment').value,revolut_merchant_account_id:id||null,revolut_checkout_url:checkout||null,billing_contact_email:$p('pBillingEmail').value.trim()||null,updated_at:new Date().toISOString(),updated_by:user.id};
   const {error}=await db.from('platform_settings').upsert(payload,{onConflict:'id'});
   if(error)return msgP(error.message);msgP('Platform payment settings saved. No payment has been activated.');await render();
 };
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
   const {data:sub,error}=await db.from('subscription_accounts').select('*').eq('workspace_id',workspaceId).maybeSingle();
   const {data:w}=await db.from('workspaces').select('name').eq('id',workspaceId).maybeSingle();
   if(error)return msgP(error.message);
   const plans=await db.from('subscription_plans').select('code,name').order('sort_order');
   const options=(plans.data||[]).map(p=>'<option value="'+escp(p.code)+'" '+(p.code===sub?.plan_code?'selected':'')+'>'+escp(p.name)+'</option>').join('');
   $('modal').innerHTML='<div class="modal-bg"><div class="modal"><div class="modal-head"><h2>Manage '+escp(w?.name||'customer')+'</h2><button onclick="platformCloseModal()">✕</button></div><label>Plan</label><select id="pePlan">'+options+'</select><label>Subscription status</label><select id="peStatus">'+['trial','active','past_due','suspended','cancelled'].map(x=>'<option '+(x===(sub?.status||'trial')?'selected':'')+' value="'+x+'">'+x.replace('_',' ')+'</option>').join('')+'</select><label>Trial end date</label><input id="peTrial" type="date" value="'+(sub?.trial_ends_at?new Date(sub.trial_ends_at).toISOString().slice(0,10):'')+'"><label>Venue allowance</label><input id="peLimit" type="number" min="1" value="'+Number(sub?.venue_limit||1)+'"><label>Billing email</label><input id="peEmail" type="email" value="'+escp(sub?.billing_email||'')+'"><label>Internal notes</label><textarea id="peNotes">'+escp(sub?.admin_notes||'')+'</textarea><button class="primary" style="width:100%;margin-top:15px" onclick="platformSaveSubscription(\''+workspaceId+'\')">Save subscription</button></div></div>';
 };
 window.platformSaveSubscription=async function(workspaceId){
   if(!await checkPlatformAdmin())return msgP('Platform owner access required.');
   const trial=$p('peTrial').value;
   const payload={plan_code:$p('pePlan').value,status:$p('peStatus').value,trial_ends_at:trial?new Date(trial+'T23:59:59Z').toISOString():null,venue_limit:Math.max(1,Number($p('peLimit').value)||1),billing_email:$p('peEmail').value.trim()||null,admin_notes:$p('peNotes').value.trim()||null,updated_at:new Date().toISOString()};
   if(payload.status==='trial'&&!payload.trial_ends_at)return msgP('Set a trial end date for a trial subscription.');
   const {error}=await db.from('subscription_accounts').update(payload).eq('workspace_id',workspaceId);
   if(error)return msgP(error.message);platformCloseModal();msgP('Customer subscription updated.');await render();
 };
 window.platformPageRefresh=()=>render();
 const platformRoutes={platform:platformPage};
 const oldGo=window.go;
 window.go=function(p){
   if(platformRoutes[p]){page=p;closeSide();document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===p));$('pageTitle').textContent='Platform control centre';$('dateLabel').textContent=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});render();return}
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
 window.addEventListener('load',()=>{addPlatformNav();checkPlatformAdmin();});
})();
