/* TavernStack workforce: training, sign-off, tips and tronc */
(()=> {
'use strict';
const $w=id=>document.getElementById(id),v=id=>$w(id)?.value??'';
const escW=x=>typeof esc==='function'?esc(x??''):String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const msgW=s=>typeof toast==='function'?toast(s):alert(s);
const isManager=()=>typeof manager==='function'&&manager();
const dateW=d=>d?new Date(d).toLocaleDateString('en-GB'):'—';
window.trainingPage=async function(){
 const [modsR,doneR,membersR]=await Promise.all([
  db.from('staff_training_modules').select('*').eq('workspace_id',workspace).eq('active',true).or('venue_id.is.null,venue_id.eq.'+venue.id).order('category').order('title'),
  db.from('staff_training_completions').select('*').eq('workspace_id',workspace).order('created_at',{ascending:false}),
  isManager()?db.from('workspace_members').select('user_id,email,role').eq('workspace_id',workspace):Promise.resolve({data:[],error:null})
 ]);
 const err=[modsR,doneR,membersR].find(x=>x.error);if(err)return '<div class="notice error">'+escW(err.error.message)+'</div>';
 const modules=modsR.data||[],records=doneR.data||[],members=membersR.data||[];
 const memberMap=new Map(members.map(x=>[x.user_id,x.email||x.user_id]));
 const own=records.filter(x=>x.user_id===user.id),due=own.filter(x=>x.status!=='signed_off'||(x.expires_at&&new Date(x.expires_at)<new Date())).length;
 const managerForm=isManager()?'<div class="card"><h3>Add training / onboarding module</h3><div class="form-grid"><div><label>Training title</label><input id="trainTitle" placeholder="e.g. Food safety induction"></div><div><label>Category</label><select id="trainCategory"><option>Onboarding</option><option>Food safety</option><option>Licensing</option><option>Health & safety</option><option>Customer service</option><option>Equipment</option><option>Other</option></select></div><div><label>Renewal interval</label><select id="trainValidity"><option value="">No expiry</option><option value="365">Annual</option><option value="730">Every 2 years</option><option value="1095">Every 3 years</option></select></div><div><label>Instructions / evidence expected</label><textarea id="trainInstructions"></textarea></div></div><button class="primary" onclick="trainingAddModule()">Add module</button></div>':'';
 const moduleCards=modules.map(m=>{
  const r=records.find(x=>x.module_id===m.id&&x.user_id===user.id);
  const expired=r?.expires_at&&new Date(r.expires_at)<new Date();
  const status=!r?'Not started':expired?'Renewal due':r.status==='signed_off'?'Signed off':r.status==='submitted'?'Awaiting manager sign-off':'In progress';
  const cls=expired?'red':r?.status==='signed_off'?'green':r?.status==='submitted'?'amber':'';
  return '<div class="card"><div class="row"><div><div class="eyebrow">'+escW(m.category)+'</div><h3>'+escW(m.title)+'</h3></div><span class="pill '+cls+'">'+status+'</span></div><p class="small muted">'+escW(m.instructions||'Complete this training with your manager.')+'</p><p class="small muted">'+(m.validity_days?'Renewal every '+m.validity_days+' days':'No expiry configured')+'</p>'+(!r||r.status==='pending'||expired?'<button class="primary" onclick="trainingSubmit(\''+m.id+'\')">Submit as completed</button>':r.status==='submitted'?'<p class="small muted">Submitted '+dateW(r.submitted_at)+'. Waiting for manager sign-off.</p>':'<p class="small muted">Signed off '+dateW(r.completed_at)+' · Expires '+dateW(r.expires_at)+'</p>')+'</div>';
 }).join('')||'<div class="empty">No training modules have been added yet.</div>';
 const managerRows=isManager()?records.map(r=>'<tr><td>'+escW(memberMap.get(r.user_id)||r.user_id)+'</td><td>'+escW(modules.find(m=>m.id===r.module_id)?.title||'Training module')+'</td><td><span class="pill '+(r.status==='signed_off'?'green':r.status==='submitted'?'amber':'')+'">'+escW(r.status)+'</span></td><td>'+dateW(r.submitted_at)+'</td><td>'+dateW(r.expires_at)+'</td><td>'+(r.status==='submitted'?'<button class="soft" onclick="trainingSignOff(\''+r.id+'\')">Sign off</button>':'—')+'</td></tr>').join(''):'';
 return '<div class="welcome-panel"><div><div class="eyebrow">PEOPLE DEVELOPMENT</div><h2>Training & onboarding</h2><p>Role-ready training records, manager sign-off and renewal dates.</p></div><div class="welcome-mark">✓</div></div><div class="grid"><div class="card"><div class="stat-label">AVAILABLE MODULES</div><div class="stat">'+modules.length+'</div></div><div class="card"><div class="stat-label">MY TRAINING TO COMPLETE / RENEW</div><div class="stat">'+due+'</div></div><div class="card"><div class="stat-label">AWAITING SIGN-OFF</div><div class="stat">'+own.filter(x=>x.status==='submitted').length+'</div></div></div>'+managerForm+'<div class="section"><h2>My training</h2></div><div class="grid two">'+moduleCards+'</div>'+(isManager()?'<div class="section"><h2>Team training sign-off</h2></div><div class="card"><div class="table-wrap"><table><thead><tr><th>Team member</th><th>Module</th><th>Status</th><th>Submitted</th><th>Expires</th><th></th></tr></thead><tbody>'+ (managerRows||'<tr><td colspan="6" class="empty">No training submissions yet.</td></tr>')+'</tbody></table></div></div>':'');
};
window.trainingAddModule=async function(){
 if(!isManager())return msgW('Manager access required.');
 const title=v('trainTitle').trim();if(!title)return msgW('Enter a training title.');
 const validity=v('trainValidity');
 const {error}=await db.from('staff_training_modules').insert({workspace_id:workspace,venue_id:venue.id,title,category:v('trainCategory'),instructions:v('trainInstructions').trim(),validity_days:validity?Number(validity):null,created_by:user.id});
 if(error)return msgW(error.message);msgW('Training module added.');render();
};
window.trainingSubmit=async function(id){
 const {error}=await db.from('staff_training_completions').upsert({workspace_id:workspace,venue_id:venue.id,module_id:id,user_id:user.id,status:'submitted',submitted_at:new Date().toISOString()},{onConflict:'workspace_id,module_id,user_id'});
 if(error)return msgW(error.message);msgW('Training submitted for manager sign-off.');render();
};
window.trainingSignOff=async function(id){
 if(!isManager())return msgW('Manager access required.');
 const {data:r,error}=await db.from('staff_training_completions').select('module_id').eq('id',id).eq('workspace_id',workspace).single();if(error)return msgW(error.message);
 const {data:m,error:me}=await db.from('staff_training_modules').select('validity_days').eq('id',r.module_id).single();if(me)return msgW(me.message);
 const now=new Date(),expires=m.validity_days?new Date(now.getTime()+Number(m.validity_days)*86400000).toISOString():null;
 const {error:up}=await db.from('staff_training_completions').update({status:'signed_off',completed_at:now.toISOString(),expires_at:expires,signed_off_by:user.id,signed_off_at:now.toISOString()}).eq('id',id).eq('workspace_id',workspace);
 if(up)return msgW(up.message);msgW('Training signed off.');render();
};
window.tipsPage=async function(){
 const [membersR,poolsR,allocR,profilesR,rulesR,logsR,productsR,shiftsR]=await Promise.all([
  db.from('workspace_members').select('user_id,email,role').eq('workspace_id',workspace),
  db.from('shift_tip_pools').select('*').eq('workspace_id',workspace).eq('venue_id',venue.id).order('trading_date',{ascending:false}).limit(100),
  db.from('shift_tip_allocations').select('*').eq('workspace_id',workspace).order('created_at',{ascending:false}).limit(500),
  db.from('employee_profiles').select('user_id,full_name').eq('workspace_id',workspace).eq('active',true),
  db.from('staff_drink_allowances').select('*,products(name,stock_unit)').eq('workspace_id',workspace).eq('venue_id',venue.id).eq('active',true).order('created_at',{ascending:false}),
  db.from('staff_drink_logs').select('*,products(name,stock_unit)').eq('workspace_id',workspace).eq('venue_id',venue.id).order('created_at',{ascending:false}).limit(100),
  db.from('products').select('id,name,stock_unit').eq('workspace_id',workspace).eq('active',true).order('name'),
  db.from('shifts').select('id,shift_date,status').eq('workspace_id',workspace).eq('venue_id',venue.id).order('shift_date',{ascending:false}).limit(30)
 ]);
 const err=[membersR,poolsR,allocR,profilesR,rulesR,logsR,productsR,shiftsR].find(x=>x.error);if(err)return '<div class="notice error">'+escW(err.error.message)+'</div>';
 const members=membersR.data||[],pools=poolsR.data||[],alloc=allocR.data||[],profiles=new Map((profilesR.data||[]).map(x=>[x.user_id,x.full_name])),drinkRules=rulesR.data||[],drinkLogs=logsR.data||[],drinkProducts=productsR.data||[],recentShifts=shiftsR.data||[];
 const names=new Map(members.map(x=>[x.user_id,profiles.get(x.user_id)||x.email||x.user_id]));
 const ownAlloc=alloc.filter(x=>x.user_id===user.id),myApproved=ownAlloc.filter(x=>pools.find(p=>p.id===x.pool_id)?.status==='approved');
 const form=isManager()?'<div class="card"><h3>Create shift tip pool</h3><div class="form-grid"><div><label>Trading date</label><input id="tipDate" type="date" value="'+today()+'"></div><div><label>Shift label</label><input id="tipLabel" value="Evening shift"></div><div><label>Total tips (£)</label><input id="tipTotal" type="number" min="0" step=".01"></div><div><label>Link to shift</label><select id="tipShiftId"><option value="">No shift link</option>'+recentShifts.map(x=>'<option value="'+x.id+'">'+escW(x.shift_date)+' · '+escW(x.status)+'</option>').join('')+'</select></div>'+'<div><label>Split method</label><select id="tipMethod"><option value="equal">Equal split</option><option value="hours">Weighted by hours</option><option value="points">Weighted by points</option></select></div></div><p class="small muted">Select staff included in this tronc pool. For hours / points, enter each person’s weighting before creating the draft.</p><div class="table-wrap"><table><thead><tr><th>Include</th><th>Team member</th><th>Weight (hours / points)</th></tr></thead><tbody>'+members.map(m=>'<tr><td><input type="checkbox" checked id="tip-member-'+m.user_id+'"></td><td>'+escW(names.get(m.user_id))+'</td><td><input type="number" min=".01" step=".25" value="1" id="tip-weight-'+m.user_id+'"></td></tr>').join('')+'</tbody></table></div><label>Notes</label><textarea id="tipNotes"></textarea><button class="primary" onclick="tipsCreatePool()">Create draft split</button></div>':'';
 const myRows=myApproved.map(a=>{const p=pools.find(x=>x.id===a.pool_id);return '<tr><td>'+dateW(p?.trading_date)+'</td><td>'+escW(p?.shift_label||'Shift')+'</td><td>'+money(Number(a.amount))+'</td><td>'+escW(p?.distribution_method||'equal')+'</td></tr>'}).join('');
 const poolRows=isManager()?pools.map(p=>{
  const rows=alloc.filter(a=>a.pool_id===p.id);
  return '<tr><td>'+dateW(p.trading_date)+'</td><td>'+escW(p.shift_label)+'</td><td>'+money(Number(p.total_tips))+'</td><td>'+rows.length+'</td><td><span class="pill '+(p.status==='approved'?'green':'amber')+'">'+escW(p.status)+'</span></td><td>'+(p.status==='draft'?'<button class="soft" onclick="tipsApprovePool(\''+p.id+'\')">Approve & publish</button>':'—')+'</td></tr>';
 }).join(''):'';
 const drinkOptions=drinkRules.map(x=>'<option value="'+x.product_id+'">'+escW(x.products?.name||'Product')+' · '+Number(x.quantity_per_day)+' per day</option>').join('');
 const drinkRuleForm=isManager()?'<div class="card"><h3>Configure staff drink allowance</h3><div class="form-grid"><div><label>Product</label><select id="drinkRuleProduct">'+drinkProducts.map(p=>'<option value="'+p.id+'">'+escW(p.name)+'</option>').join('')+'</select></div><div><label>Quantity per staff member per day</label><input id="drinkRuleQty" type="number" min=".01" step=".01" value="1"></div></div><button class="soft" onclick="saveStaffDrinkAllowance()">Save allowance</button><div class="small muted">Only products with an active allowance can be logged. Each recorded drink deducts stock and counts against that person’s daily allowance.</div></div>':'';
 const drinkRows=drinkLogs.map(x=>'<tr><td>'+dateW(x.created_at)+'</td><td>'+escW(names.get(x.user_id)||x.user_id)+'</td><td>'+escW(x.products?.name||'Product')+'</td><td>'+Number(x.quantity)+'</td><td>'+escW(x.notes||'')+'</td></tr>').join('');
 const drinkCard='<div class="section"><h2>Staff drinks allowance</h2></div><div class="card"><div class="form-grid"><div><label>Product</label><select id="staffDrinkProduct">'+drinkOptions+'</select></div><div><label>Quantity</label><input id="staffDrinkQty" type="number" min=".01" step=".01" value="1"></div><div><label>Notes</label><input id="staffDrinkNotes" placeholder="Optional"></div></div><button class="primary" onclick="recordStaffDrink()">Record staff drink & deduct stock</button><div class="small muted">Your allowance is checked before stock is reduced. A failed record does not consume the allowance.</div><div class="table-wrap"><table><thead><tr><th>Date</th><th>Team member</th><th>Product</th><th>Quantity</th><th>Notes</th></tr></thead><tbody>'+(drinkRows||'<tr><td colspan="5" class="empty">No staff drinks recorded.</td></tr>')+'</tbody></table></div></div>';
 return '<div class="welcome-panel"><div><div class="eyebrow">TIPS & TRONC RECORDS</div><h2>Shift tips & allocations</h2><p>Record a shift pool, split by equal share or weighted hours / points, and retain staff allocation history.</p></div><div class="welcome-mark">£</div></div><div class="grid"><div class="card"><div class="stat-label">MY APPROVED TIP TOTAL</div><div class="stat">'+money(myApproved.reduce((n,x)=>n+Number(x.amount),0))+'</div></div><div class="card"><div class="stat-label">MY APPROVED SHIFTS</div><div class="stat">'+myApproved.length+'</div></div></div>'+form+(isManager()?'<div class="section"><h2>Shift tip pools</h2></div><div class="card"><div class="table-wrap"><table><thead><tr><th>Date</th><th>Shift</th><th>Total</th><th>Staff</th><th>Status</th><th></th></tr></thead><tbody>'+(poolRows||'<tr><td colspan="6" class="empty">No tip pools yet.</td></tr>')+'</tbody></table></div></div>':'')+'<div class="section"><h2>My tip history</h2></div><div class="card"><div class="table-wrap"><table><thead><tr><th>Date</th><th>Shift</th><th>Amount</th><th>Split</th></tr></thead><tbody>'+(myRows||'<tr><td colspan="4" class="empty">No approved tip allocations yet.</td></tr>')+'</tbody></table></div></div>'+drinkRuleForm+drinkCard;
};
window.saveStaffDrinkAllowance=async function(){
 if(!isManager())return msgW('Manager access required.');
 const productId=v('drinkRuleProduct'),qty=Number(v('drinkRuleQty'));if(!productId||!Number.isFinite(qty)||qty<=0)return msgW('Choose a product and valid daily allowance.');
 const {error}=await db.from('staff_drink_allowances').upsert({workspace_id:workspace,venue_id:venue.id,product_id:productId,quantity_per_day:qty,active:true,created_by:user.id},{onConflict:'workspace_id,venue_id,product_id'});
 if(error)return msgW(error.message);msgW('Staff drink allowance saved.');render();
};
window.recordStaffDrink=async function(){
 const productId=v('staffDrinkProduct'),qty=Number(v('staffDrinkQty'));if(!productId||!Number.isFinite(qty)||qty<=0)return msgW('Choose a product and valid quantity.');
 const {error}=await db.rpc('record_staff_drink',{p_venue_id:venue.id,p_product_id:productId,p_quantity:qty,p_notes:v('staffDrinkNotes').trim()||null});
 if(error)return msgW(error.message);msgW('Staff drink recorded and stock deducted.');render();
};
window.tipsCreatePool=async function(){
 if(!isManager())return msgW('Manager access required.');
 const total=Number(v('tipTotal')),date=v('tipDate');if(!date||!Number.isFinite(total)||total<=0)return msgW('Enter a date and a tip total above £0.');
 const members=(await db.from('workspace_members').select('user_id').eq('workspace_id',workspace)).data||[];
 const selected=members.filter(m=>$w('tip-member-'+m.user_id)?.checked).map(m=>({id:m.user_id,weight:v('tip-weight-'+m.user_id)===''?1:Number(v('tip-weight-'+m.user_id))}));
 if(!selected.length)return msgW('Select at least one team member.');
 if(selected.some(x=>!Number.isFinite(x.weight)||x.weight<=0))return msgW('Every included team member needs a positive weight.');
 const method=v('tipMethod'),sum=selected.reduce((n,x)=>n+(method==='equal'?1:x.weight),0);
 let allocated=0;
 const rows=selected.map((x,i)=>{const amount=i===selected.length-1?Math.round((total-allocated)*100)/100:Math.round((total*(method==='equal'?1:x.weight)/sum)*100)/100;allocated+=amount;return {user_id:x.id,weight:method==='equal'?1:x.weight,amount,workspace_id:workspace}});
 const {data:pool,error}=await db.from('shift_tip_pools').insert({workspace_id:workspace,venue_id:venue.id,trading_date:date,shift_id:v('tipShiftId')||null,shift_label:v('tipLabel').trim()||'Shift',total_tips:total,distribution_method:method,notes:v('tipNotes').trim(),created_by:user.id}).select().single();
 if(error)return msgW(error.message);
 const ins=await db.from('shift_tip_allocations').insert(rows.map(x=>({...x,pool_id:pool.id})));
 if(ins.error)return msgW(ins.error.message);
 msgW('Draft tip split created. Check allocations before approving.');render();
};
window.tipsApprovePool=async function(id){
 if(!isManager())return msgW('Manager access required.');
 if(!confirm('Approve and publish this tip allocation to the selected team members?'))return;
 const {error}=await db.from('shift_tip_pools').update({status:'approved',approved_by:user.id,approved_at:new Date().toISOString()}).eq('id',id).eq('workspace_id',workspace);
 if(error)return msgW(error.message);msgW('Tip pool approved and published.');render();
};
})();
