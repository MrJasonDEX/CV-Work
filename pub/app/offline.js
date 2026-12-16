/* TavernStack Phase 10 — offline-first stocktake queue */
(()=> {
'use strict';
let localDb=null, syncing=false;
const escO=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function dbLocal(){
 if(localDb)return localDb;
 if(!window.Dexie)throw new Error('Offline storage library is unavailable. Reconnect and reload before starting an offline stocktake.');
 localDb=new Dexie('TavernStackOffline');
 localDb.version(1).stores({stocktakes:'++id,workspace_id,venue_id,status,created_at,reference'});
 localDb.version(2).stores({stocktakes:'++id,workspace_id,venue_id,status,created_at,reference',catalogue:'key,workspace_id,venue_id,cached_at'});
 return localDb;
}
async function cacheCurrentWorkspace(){
 if(!workspace||!venue?.id||!user?.id)return;
 try{await dbLocal().catalogue.put({key:workspace+'|'+venue.id,workspace_id:workspace,venue_id:venue.id,user_id:user.id,cached_at:new Date().toISOString(),role,venues,venueName:venue.name,workspaceName:$('venueLabel')?.textContent||'',products,levels,categories,suppliers,orders,movements,shifts,accessState:window.tsWorkspaceAccessState||null,features:window.tsWorkspaceFeatures||null})}catch(e){console.warn('Offline cache update failed',e)}
}
async function restoreCachedWorkspace(row){
 if(!row||!user?.id||row.user_id!==user.id)return false;
 workspace=row.workspace_id;role=row.role;venues=row.venues||[];venue=venues.find(x=>x.id===row.venue_id)||venues[0]||null;
 products=row.products||[];levels=row.levels||[];categories=row.categories||[];suppliers=row.suppliers||[];orders=row.orders||[];movements=row.movements||[];shifts=row.shifts||[];
 window.tsWorkspaceAccessState=row.accessState||null;window.tsWorkspaceFeatures=row.features||null;
 const picker=$('venuePicker');if(picker){picker.innerHTML=venues.map(x=>'<option value="'+x.id+'">'+escO(x.name)+'</option>').join('');picker.value=venue?.id||'';picker.classList.toggle('hidden',venues.length<2)}
 $('venueLabel').textContent=(venue?.name||row.workspaceName||'YOUR VENUE').toUpperCase();if($('sideVenue'))$('sideVenue').textContent=(venue?.name||row.workspaceName||'VENUE WORKSPACE').toUpperCase();
 $('userLabel').textContent=(user?.email||'')+' · '+role.toUpperCase();$('auth').classList.add('hidden');$('app').classList.remove('hidden');
 window.tsApplyWorkspaceAccessState?.();if(typeof applyRoleNavigation==='function')applyRoleNavigation();
 return true;
}
async function queueCounts(){try{return await dbLocal().stocktakes.toArray()}catch(e){return []}}
async function renderOfflineStatus(){
 let bar=document.getElementById('tsOfflineBar');
 if(!bar){const content=document.getElementById('content');if(!content)return;bar=document.createElement('div');bar.id='tsOfflineBar';bar.className='card';bar.style.marginBottom='14px';content.parentNode.insertBefore(bar,content)}
 const rows=await queueCounts(),pending=rows.filter(x=>x.status!=='synced'),conflicts=pending.filter(x=>x.status==='conflict');
 const state=syncing?'Syncing…':navigator.onLine?'Online':'Offline';
 bar.innerHTML='<div class="row"><div><strong>Connection: '+state+'</strong><div class="small muted">'+pending.length+' stocktake(s) waiting to sync · '+conflicts.length+' conflict(s) need review</div></div><button class="soft" onclick="tsSyncOfflineStocktakes()" '+(!navigator.onLine||syncing||!pending.length?'disabled':'')+'>Sync now</button></div>'+
 (conflicts.length?'<div class="small muted" style="margin-top:8px">Stock changed since these counts were captured. Review the variance before forcing a sync.</div>'+conflicts.map(x=>'<div class="row"><span>'+escO(x.reference)+' · '+x.items.length+' lines</span><button class="danger" onclick="tsForceOfflineStocktake('+x.id+')">Sync captured counts anyway</button></div>').join(''):'')+
 (pending.filter(x=>x.status==='error').length?'<button class="soft" onclick="tsSyncOfflineStocktakes()">Retry failed sync</button>':'');
}
function collectStocktake(){
 const inputs=[...document.querySelectorAll('[data-count-id]')].filter(x=>x.value!=='');
 if(!inputs.length)throw new Error('Enter at least one physical count');
 if(inputs.some(x=>!Number.isFinite(Number(x.value))||Number(x.value)<0))throw new Error('Counts must be zero or more');
 const items=inputs.map(x=>{const p=products.find(p=>p.id===x.dataset.countId);return {product_id:p.id,product_name:p.name,expected_quantity:Number(x.dataset.expected||0),counted_quantity:Number(x.value),unit_cost:Number(p.unit_cost||0)}});
 return {workspace_id:workspace,venue_id:venue?.id,user_id:user.id,created_at:new Date().toISOString(),reference:'OFFLINE-ST-'+crypto.randomUUID(),items,status:'pending',error:null};
}
window.saveStocktake=async function(){
 if(!user?.id||!workspace||!venue?.id)return toast('Sign in and select a venue before saving a stocktake.');
 if(window.tsWorkspaceAccessState?.read_only)return toast('This workspace is read-only. Contact TavernStack to continue.');
 let row;try{row=collectStocktake()}catch(e){return toast(e.message)}
 try{await dbLocal().stocktakes.add(row)}catch(e){return toast(e.message)}
 toast(navigator.onLine?'Stocktake queued. Syncing safely…':'Stocktake saved on this device. It will sync when you reconnect.');
 await renderOfflineStatus();
 if(navigator.onLine)await window.tsSyncOfflineStocktakes();
};
async function syncOne(row,force=false){
 if(!navigator.onLine)throw new Error('You are offline.');
 if(!user?.id||row.user_id!==user.id||row.workspace_id!==workspace||row.venue_id!==venue?.id)throw new Error('Sign in to the same workspace and venue to sync this stocktake.');
 if(!force){
  const ids=row.items.map(x=>x.product_id);
  const {data,error}=await db.from('stock_levels').select('product_id,quantity').eq('workspace_id',row.workspace_id).eq('venue_id',row.venue_id).in('product_id',ids);
  if(error)throw error;
  const current=new Map((data||[]).map(x=>[x.product_id,Number(x.quantity||0)]));
  const changed=row.items.filter(x=>Math.abs((current.get(x.product_id)||0)-Number(x.expected_quantity||0))>0.0001);
  if(changed.length){await dbLocal().stocktakes.update(row.id,{status:'conflict',error:'Current stock changed for: '+changed.map(x=>x.product_name).join(', ')});return 'conflict'}
 }
 const {data:existing,error:findError}=await db.from('stocktakes').select('id,status,completed_at').eq('workspace_id',row.workspace_id).eq('reference',row.reference).maybeSingle();
 if(findError)throw findError;
 let stocktakeId=existing?.id;
 if(existing?.completed_at){await dbLocal().stocktakes.update(row.id,{status:'synced',error:null,synced_at:new Date().toISOString()});return 'synced'}
 if(!stocktakeId){
  const {data:created,error}=await db.from('stocktakes').insert({workspace_id:row.workspace_id,venue_id:row.venue_id,reference:row.reference,started_by:row.user_id,notes:'Captured offline on '+row.created_at}).select().single();
  if(error)throw error;stocktakeId=created.id;
 }
 const {data:existingLines,error:linesError}=await db.from('stocktake_lines').select('product_id').eq('workspace_id',row.workspace_id).eq('stocktake_id',stocktakeId);
 if(linesError)throw linesError;
 const present=new Set((existingLines||[]).map(x=>x.product_id));
 const missing=row.items.filter(x=>!present.has(x.product_id));
 if(missing.length){
  const ins=await db.from('stocktake_lines').insert(missing.map(x=>({workspace_id:row.workspace_id,stocktake_id:stocktakeId,product_id:x.product_id,expected_quantity:x.expected_quantity,counted_quantity:x.counted_quantity,unit_cost:x.unit_cost})));
  if(ins.error)throw ins.error;
 }
 const done=await db.rpc('complete_stocktake',{p_stocktake_id:stocktakeId});
 if(done.error)throw done.error;
 await dbLocal().stocktakes.update(row.id,{status:'synced',error:null,synced_at:new Date().toISOString(),server_stocktake_id:stocktakeId});
 return 'synced';
}
window.tsSyncOfflineStocktakes=async function(){
 if(syncing||!navigator.onLine)return;
 syncing=true;await renderOfflineStatus();
 let syncedAny=false;
 try{
  const rows=(await queueCounts()).filter(x=>['pending','error','syncing'].includes(x.status));
  for(const row of rows){
   if(row.workspace_id!==workspace||row.venue_id!==venue?.id)continue;
   await dbLocal().stocktakes.update(row.id,{status:'syncing',error:null});
   try{const result=await syncOne(row,false);if(result==='synced')syncedAny=true}catch(e){await dbLocal().stocktakes.update(row.id,{status:'error',error:e.message||String(e)})}
  }
  if(syncedAny){await load();render()}
 }finally{syncing=false;await renderOfflineStatus()}
};
window.tsForceOfflineStocktake=async function(id){
 if(!confirm('Stock has changed since this offline count. Sync the captured quantities anyway and apply the recorded variance?'))return;
 const row=await dbLocal().stocktakes.get(Number(id));if(!row)return;
 syncing=true;await renderOfflineStatus();
 try{await syncOne(row,true);toast('Offline stocktake synced using its captured expected quantities.');await load();render()}
 catch(e){await dbLocal().stocktakes.update(row.id,{status:'error',error:e.message||String(e)});toast(e.message||String(e))}
 finally{syncing=false;await renderOfflineStatus()}
};
window.addEventListener('online',()=>window.tsSyncOfflineStocktakes());
window.addEventListener('offline',renderOfflineStatus);
const oldLoad=window.load;
if(typeof oldLoad==='function'&&!oldLoad.__offlineWrapped){
 const wrappedLoad=async function(...args){
  if(!navigator.onLine){const cached=await dbLocal().catalogue.get(workspace+'|'+venue?.id);if(!await restoreCachedWorkspace(cached)){const previous=await dbLocal().catalogue.orderBy('cached_at').last();await restoreCachedWorkspace(previous);toast('This venue has not been cached for offline use. Reconnect once to prepare it.')}return}
  const result=await oldLoad.apply(this,args);await cacheCurrentWorkspace();return result;
 };
 wrappedLoad.__offlineWrapped=true;window.load=wrappedLoad;
}
const oldStart=window.start;
if(typeof oldStart==='function'&&!oldStart.__offlineWrapped){
 const wrappedStart=async function(...args){
  if(!navigator.onLine){
   const cached=await dbLocal().catalogue.orderBy('cached_at').last();
   user=args[0]||user;
   if(!await restoreCachedWorkspace(cached)){$('authMsg').textContent='This venue has not been saved for offline use on this device. Reconnect once to prepare offline stocktake.';showLogin();return}
   await renderOfflineStatus();go('stocktake');return;
  }
  const result=await oldStart.apply(this,args);await cacheCurrentWorkspace();await renderOfflineStatus();if(navigator.onLine)window.tsSyncOfflineStocktakes();return result;
 };
 wrappedStart.__offlineWrapped=true;window.start=wrappedStart;
}
window.addEventListener('load',async()=>{try{await dbLocal();await renderOfflineStatus();if(workspace&&venue?.id&&navigator.onLine)await cacheCurrentWorkspace()}catch(e){console.warn(e)}db.auth.onAuthStateChange(()=>{renderOfflineStatus()})});
})();
