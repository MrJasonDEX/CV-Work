/* TavernStack Phase 6 — cellar and keg operations */
(()=> {
'use strict';
const $c=id=>document.getElementById(id);
const val=id=>$c(id)?.value??'';
const escC=v=>typeof esc==='function'?esc(v??''):String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const moneyC=n=>'£'+Number(n||0).toFixed(2);
const canManage=()=>typeof manager==='function'&&manager();
const noticeC=(msg)=>typeof toast==='function'?toast(msg):alert(msg);
const localDate=d=>d?new Date(d).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'}):'—';
const productsForSelect=(items,selected='')=>'<option value="">Choose product</option>'+items.map(p=>'<option value="'+p.id+'" '+(p.id===selected?'selected':'')+'>'+escC(p.name)+'</option>').join('');
let cellarProducts=[];
window.cellarPage=async function(){
 const [tapsR,cleanR,tempR,changesR,productsR,sensorsR]=await Promise.all([
  db.from('cellar_keg_taps').select('*,products(name)').eq('workspace_id',workspace).eq('venue_id',venue.id).eq('active',true).order('tap_name'),
  db.from('cellar_cleaning_schedules').select('*').eq('workspace_id',workspace).eq('venue_id',venue.id).eq('active',true).order('next_due_at'),
  db.from('cellar_temperature_logs').select('*').eq('workspace_id',workspace).eq('venue_id',venue.id).order('recorded_at',{ascending:false}).limit(20),
  db.from('cellar_keg_changes').select('*,cellar_keg_taps(tap_name),products(name)').eq('workspace_id',workspace).eq('venue_id',venue.id).order('created_at',{ascending:false}).limit(20),
  db.from('products').select('id,name,stock_unit').eq('workspace_id',workspace).eq('active',true).order('name'),
  canManage()?db.from('cellar_sensor_tokens').select('id,sensor_name,area,min_temp_c,max_temp_c,active,last_used_at').eq('workspace_id',workspace).eq('venue_id',venue.id).order('created_at',{ascending:false}):Promise.resolve({data:[],error:null})
 ]);
 const failed=[tapsR,cleanR,tempR,changesR,productsR,sensorsR].find(x=>x.error);
 if(failed)return '<div class="notice error">'+escC(failed.error.message)+'</div>';
 cellarProducts=productsR.data||[];window._cellarTapCache=tapsR.data||[];
 const taps=tapsR.data||[],clean=cleanR.data||[],temps=tempR.data||[],changes=changesR.data||[],sensors=sensorsR.data||[];
 const overdue=clean.filter(x=>x.next_due_at&&new Date(x.next_due_at)<new Date()).length;
 const alerts=temps.filter(x=>!x.in_range).length;
 const tapCards=taps.map(t=>{
  const days=t.installed_at?Math.max(0,Math.floor((Date.now()-new Date(t.installed_at))/86400000)):null;
  return '<div class="card"><div class="row"><div><div class="eyebrow">'+escC(t.tap_name)+'</div><h3>'+(escC(t.products?.name||'No keg recorded'))+'</h3></div><span class="pill">'+(days===null?'Not installed':days+' day'+(days===1?'':'s')+' on tap')+'</span></div><p class="small muted">Expected yield: '+Number(t.expected_pints||88)+' pints · Installed: '+localDate(t.installed_at)+'</p><button class="primary" onclick="cellarOpenKegChange(\''+t.id+'\')">Record keg change</button></div>';
 }).join('')||'<div class="empty">No active taps set up yet. Add your first tap below.</div>';
 const cleaningRows=clean.map(x=>{
  const due=x.next_due_at?new Date(x.next_due_at):null,late=due&&due<new Date();
  return '<tr><td><strong>'+escC(x.line_name)+'</strong><div class="small muted">'+escC(x.assigned_to||'Unassigned')+'</div></td><td>Every '+x.interval_days+' days</td><td>'+localDate(x.last_cleaned_at)+'</td><td><span class="pill '+(late?'red':'')+'">'+(late?'⚠ Overdue · ':'Due · ')+localDate(x.next_due_at)+'</span></td><td><button class="soft" onclick="cellarMarkCleaned(\''+x.id+'\','+x.interval_days+')">Mark cleaned</button></td></tr>';
 }).join('')||'<tr><td colspan="5" class="empty">No line-cleaning schedule set up.</td></tr>';
 const tempRows=temps.map(x=>'<tr><td>'+escC(x.area)+'</td><td><strong>'+Number(x.temperature_c).toFixed(1)+'°C</strong></td><td>'+Number(x.min_temp_c).toFixed(1)+'–'+Number(x.max_temp_c).toFixed(1)+'°C</td><td><span class="pill '+(x.in_range?'green':'red')+'">'+(x.in_range?'✓ In range':'⚠ Out of range')+'</span></td><td>'+localDate(x.recorded_at)+'</td></tr>').join('')||'<tr><td colspan="5" class="empty">No temperature readings recorded yet.</td></tr>';
 const changeRows=changes.map(x=>'<tr><td>'+escC(x.cellar_keg_taps?.tap_name||'Tap')+'</td><td>'+escC(x.products?.name||'Unlisted keg')+'</td><td>'+localDate(x.installed_at)+'</td><td>'+Number(x.expected_pints||0).toFixed(1)+'</td><td>'+(x.actual_pints===null?'—':Number(x.actual_pints).toFixed(1))+'</td><td>'+(x.variance_pints===null?'—':Number(x.variance_pints).toFixed(1))+'</td></tr>').join('')||'<tr><td colspan="6" class="empty">Keg changes will appear here.</td></tr>';
 const addTap=canManage()?'<div class="card"><h3>Add a tap</h3><div class="form-grid"><div><label>Tap / line name</label><input id="cellarTapName" placeholder="e.g. Tennent’s Lager"></div><div><label>Expected keg yield (pints)</label><input id="cellarTapYield" type="number" min="1" step=".5" value="88"></div><div><label>Current product (optional)</label><select id="cellarTapProduct">'+productsForSelect(cellarProducts)+'</select></div></div><button class="primary" onclick="cellarAddTap()">Add tap</button></div>':'';
 const sensorRows=sensors.map(x=>'<tr><td>'+escC(x.sensor_name)+'</td><td>'+escC(x.area)+'</td><td>'+Number(x.min_temp_c).toFixed(1)+'–'+Number(x.max_temp_c).toFixed(1)+'°C</td><td>'+localDate(x.last_used_at)+'</td><td>'+(x.active?'<span class="pill green">✓ Active</span>':'<span class="pill">Disabled</span>')+'</td><td>'+(x.active?'<button class="soft" onclick="cellarDisableSensor(\''+x.id+'\')">Disable</button>':'—')+'</td></tr>').join('');
 const sensorSection=canManage()?'<div class="section"><h2>Sensor API connections</h2></div><div class="card"><p class="small muted">Connect a cellar or fridge sensor by sending a JSON POST to the secure endpoint. The API token is shown once when created; only its hash is stored.</p><div class="form-grid"><div><label>Sensor name</label><input id="cellarSensorName" placeholder="Cellar probe 1"></div><div><label>Area</label><input id="cellarSensorArea" placeholder="Main cellar"></div><div><label>Minimum °C</label><input id="cellarSensorMin" type="number" step=".1" value="0"></div><div><label>Maximum °C</label><input id="cellarSensorMax" type="number" step=".1" value="5"></div></div><button class="primary" onclick="cellarCreateSensor()">Create sensor token</button><div class="table-wrap"><table><thead><tr><th>Sensor</th><th>Area</th><th>Range</th><th>Last reading</th><th>Status</th><th></th></tr></thead><tbody>'+(sensorRows||'<tr><td colspan="6" class="empty">No sensor connections configured.</td></tr>')+'</tbody></table></div></div>':'';
 const addClean=canManage()?'<div class="card"><h3>Add cleaning schedule</h3><div class="form-grid"><div><label>Line / equipment</label><input id="cellarCleanName" placeholder="e.g. Lager lines 1–4"></div><div><label>Cleaning interval</label><select id="cellarCleanInterval"><option value="7">Every 7 days</option><option value="14">Every 14 days</option><option value="28">Every 28 days</option></select></div><div><label>Assigned to</label><input id="cellarCleanAssigned" placeholder="Team / role"></div></div><button class="primary" onclick="cellarAddCleaning()">Add schedule</button></div>':'';
 return '<div class="welcome-panel"><div><div class="eyebrow">CELLAR OPERATIONS</div><h2>Kegs, lines & temperatures</h2><p>Track what is on tap, keg yield variance, cleaning due dates and cellar readings.</p></div><div class="welcome-mark">°C</div></div>'+
 '<div class="grid"><div class="card"><div class="stat-label">ACTIVE TAPS</div><div class="stat">'+taps.length+'</div></div><div class="card"><div class="stat-label">CLEANING OVERDUE</div><div class="stat">'+overdue+'</div></div><div class="card"><div class="stat-label">TEMPERATURE ALERTS</div><div class="stat">'+alerts+'</div></div><div class="card"><div class="stat-label">KEG CHANGES LOGGED</div><div class="stat">'+changes.length+'</div></div></div>'+
 '<div class="section"><h2>Current taps</h2></div><div class="grid two">'+tapCards+'</div>'+addTap+
 '<div class="section"><h2>Line-cleaning schedule</h2></div><div class="card"><div class="table-wrap"><table><thead><tr><th>Line</th><th>Frequency</th><th>Last cleaned</th><th>Next due</th><th></th></tr></thead><tbody>'+cleaningRows+'</tbody></table></div></div>'+addClean+
 '<div class="section"><h2>Cellar & fridge temperatures</h2></div><div class="card"><div class="form-grid"><div><label>Area</label><input id="cellarTempArea" placeholder="Cellar / fridge 1"></div><div><label>Temperature (°C)</label><input id="cellarTempValue" type="number" step=".1" min="-40" max="80" placeholder="e.g. 3.5"></div><div><label>Minimum (°C)</label><input id="cellarTempMin" type="number" step=".1" value="0"></div><div><label>Maximum (°C)</label><input id="cellarTempMax" type="number" step=".1" value="5"></div><div class="full"><label>Notes</label><input id="cellarTempNotes" placeholder="Optional reading note"></div></div><button class="primary" onclick="cellarSaveTemperature()">Record temperature</button><p class="small muted">Manual readings are supported now. An authenticated sensor API can be added when hardware is selected; no sensor feed is assumed.</p><div class="table-wrap"><table><thead><tr><th>Area</th><th>Reading</th><th>Expected range</th><th>Status</th><th>Recorded</th></tr></thead><tbody>'+tempRows+'</tbody></table></div></div>'+sensorSection+
 '<div class="section"><h2>Keg change history</h2></div><div class="card"><div class="table-wrap"><table><thead><tr><th>Tap</th><th>Product</th><th>Installed</th><th>Expected pints</th><th>Actual pints</th><th>Variance</th></tr></thead><tbody>'+changeRows+'</tbody></table></div></div>';
};
window.cellarAddTap=async function(){
 if(!canManage())return noticeC('Manager access required.');
 const name=val('cellarTapName').trim(),yieldPints=Number(val('cellarTapYield')||88);
 if(!name||!Number.isFinite(yieldPints)||yieldPints<=0)return noticeC('Enter a tap name and valid keg yield.');
 const product=val('cellarTapProduct')||null;
 const {error}=await db.from('cellar_keg_taps').insert({workspace_id:workspace,venue_id:venue.id,tap_name:name,product_id:product,installed_at:product?new Date().toISOString():null,expected_pints:yieldPints,created_by:user.id});
 if(error)return noticeC(error.message);noticeC('Tap added.');render();
};
window.cellarOpenKegChange=function(id){
 const tapId=String(id),tapName='Tap';
 const tapCache=window._cellarTapCache||[];
 const tap=tapCache.find(x=>x.id===tapId);
 const current=tap||null;
 const modal=$c('modal');if(!modal)return;
 modal.innerHTML='<div class="modal-bg"><div class="modal"><div class="modal-head"><h2>Record keg change</h2><button onclick="platformCloseModal?.()">✕</button></div><p class="small muted">'+escC(current?.tap_name||tapName)+'</p><label>New product</label><select id="cellarNewProduct">'+productsForSelect(cellarProducts)+'</select><label>Actual pints dispensed from removed keg</label><input id="cellarActualPints" type="number" min="0" step=".1" placeholder="Leave blank if first keg"><label>Notes</label><textarea id="cellarKegNotes"></textarea><button class="primary" style="width:100%;margin-top:14px" onclick="cellarSaveKegChange(\''+tapId+'\')">Save keg change</button></div></div>';
};
window.cellarSaveKegChange=async function(id){
 const {data:tap,error:tapError}=await db.from('cellar_keg_taps').select('*').eq('id',id).eq('workspace_id',workspace).eq('venue_id',venue.id).single();
 if(tapError)return noticeC(tapError.message);
 const productId=val('cellarNewProduct');if(!productId)return noticeC('Choose the new keg product.');
 const actualRaw=val('cellarActualPints'),actual=actualRaw===''?null:Number(actualRaw);
 if(actual!==null&&(!Number.isFinite(actual)||actual<0||actual>Number(tap.expected_pints)*1.5))return noticeC('Enter a valid dispensed-pints figure.');
 const now=new Date().toISOString();
 if(tap.product_id&&tap.installed_at){
  const variance=actual===null?null:Number(tap.expected_pints)-actual;
  const {error}=await db.from('cellar_keg_changes').insert({workspace_id:workspace,venue_id:venue.id,tap_id:id,product_id:tap.product_id,installed_at:tap.installed_at,removed_at:now,expected_pints:tap.expected_pints,actual_pints:actual,variance_pints:variance,notes:val('cellarKegNotes').trim()||null,recorded_by:user.id});
  if(error)return noticeC(error.message);
 }else{
  const {error}=await db.from('cellar_keg_changes').insert({workspace_id:workspace,venue_id:venue.id,tap_id:id,product_id:productId,installed_at:now,expected_pints:tap.expected_pints,notes:val('cellarKegNotes').trim()||null,recorded_by:user.id});
  if(error)return noticeC(error.message);
 }
 const {error:updateError}=await db.from('cellar_keg_taps').update({product_id:productId,installed_at:now,updated_at:now}).eq('id',id).eq('workspace_id',workspace);
 if(updateError)return noticeC(updateError.message);
 if($c('modal'))$c('modal').innerHTML='';noticeC('Keg change recorded.');render();
};
window.cellarCreateSensor=async function(){
 if(!canManage())return noticeC('Manager access required.');
 const name=val('cellarSensorName').trim(),area=val('cellarSensorArea').trim(),min=Number(val('cellarSensorMin')),max=Number(val('cellarSensorMax'));
 if(!name||!area||!Number.isFinite(min)||!Number.isFinite(max)||min>=max)return noticeC('Enter a sensor name, area and valid temperature range.');
 const {data,error}=await db.rpc('create_cellar_sensor_token',{p_venue_id:venue.id,p_sensor_name:name,p_area:area,p_min_temp_c:min,p_max_temp_c:max});
 if(error)return noticeC(error.message);
 window._cellarSensorToken=data.token;
 const endpoint='https://nrueqeftisjayvfdnqgo.supabase.co/functions/v1/cellar-sensor';
 $c('modal').innerHTML='<div class="modal-bg"><div class="modal"><div class="modal-head"><h2>Sensor token created</h2><button onclick="closeModal()">✕</button></div><div class="notice">Copy this token now. It cannot be retrieved later.</div><label>One-time sensor token</label><input id="cellarSensorTokenValue" readonly value="'+escC(data.token)+'"><button class="primary" onclick="cellarCopySensorToken()">Copy token</button><label>POST endpoint</label><input readonly value="'+endpoint+'"><label>Request example</label><pre><code>curl -X POST '+endpoint+' \\n -H "x-sensor-token: '+escC(data.token)+'" \\n -H "content-type: application/json" \\n -d \'{"temperature_c":3.5}\'</code></pre><p class="small muted">Send one JSON reading with temperature_c. The server records the venue, area, configured range and timestamp.</p></div></div>';
};
window.cellarCopySensorToken=async function(){try{await navigator.clipboard.writeText(window._cellarSensorToken||'');noticeC('Sensor token copied.')}catch(e){noticeC('Copy failed. Select the token field and copy it manually.')}};
window.cellarDisableSensor=async function(id){if(!canManage()||!confirm('Disable this sensor token? The device will no longer be able to post readings.'))return;const {error}=await db.from('cellar_sensor_tokens').update({active:false}).eq('id',id).eq('workspace_id',workspace);if(error)return noticeC(error.message);noticeC('Sensor disabled.');render()};
window.cellarAddCleaning=async function(){
 if(!canManage())return noticeC('Manager access required.');
 const name=val('cellarCleanName').trim(),days=Number(val('cellarCleanInterval')||7);
 if(!name)return noticeC('Enter the line or equipment name.');
 const next=new Date(Date.now()+days*86400000).toISOString();
 const {error}=await db.from('cellar_cleaning_schedules').insert({workspace_id:workspace,venue_id:venue.id,line_name:name,interval_days:days,next_due_at:next,assigned_to:val('cellarCleanAssigned').trim()||null,created_by:user.id});
 if(error)return noticeC(error.message);noticeC('Cleaning schedule added.');render();
};
window.cellarMarkCleaned=async function(id,days){
 const now=new Date(),next=new Date(now.getTime()+Number(days)*86400000);
 const {error}=await db.from('cellar_cleaning_schedules').update({last_cleaned_at:now.toISOString(),next_due_at:next.toISOString(),updated_at:now.toISOString()}).eq('id',id).eq('workspace_id',workspace);
 if(error)return noticeC(error.message);noticeC('Cleaning recorded. Next due '+next.toLocaleDateString('en-GB')+'.');render();
};
window.cellarSaveTemperature=async function(){
 const area=val('cellarTempArea').trim(),temperature=Number(val('cellarTempValue')),min=Number(val('cellarTempMin')),max=Number(val('cellarTempMax'));
 if(!area||val('cellarTempValue')===''||!Number.isFinite(temperature)||!Number.isFinite(min)||!Number.isFinite(max)||min>=max)return noticeC('Enter an area, reading and a valid temperature range.');
 const {error}=await db.from('cellar_temperature_logs').insert({workspace_id:workspace,venue_id:venue.id,area,temperature_c:temperature,min_temp_c:min,max_temp_c:max,notes:val('cellarTempNotes').trim()||null,recorded_by:user.id});
 if(error)return noticeC(error.message);noticeC(temperature<min||temperature>max?'Temperature alert recorded — outside the set range.':'Temperature reading saved.');render();
};
window.addEventListener('load',()=>{const old=window.applyRoleNavigation;window.applyRoleNavigation=function(){if(old)old();const b=document.querySelector('#expansion-nav [data-page="cellar"]');if(b)b.hidden=false};});
})();
