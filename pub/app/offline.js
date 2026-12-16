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
 return localDb;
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
 let row;try{row=collectStocktake()}catch(e){return toast(e.message)}
 try{await dbLocal().stocktakes.add(row)}catch(e){return toast(e.message)}
 toast(navigator.onLine?'Stocktake queued. Syncing safely…':'Stocktake saved on this device. It will sync when you reconnect.');
 await renderOfflineStatus();
 if(navigator.onLine)await window.tsSyncOfflineStocktakes();
};
async function syncOne(row,force=false){
 if(!navigator.onLine)throw new Error('You are offline.');
 if(!user?.id||row.workspace_id!==workspace||row.venue_id!==venue?.id)throw new Error('Sign in to the same workspace and venue to sync this stocktake.');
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
 try{
  const rows=(await queueCounts()).filter(x=>['pending','error'].includes(x.status));
  for(const row of rows){
   if(row.workspace_id!==workspace||row.venue_id!==venue?.id)continue;
   await dbLocal().stocktakes.update(row.id,{status:'syncing',error:null});
   try{await syncOne(row,false)}catch(e){await dbLocal().stocktakes.update(row.id,{status:'error',error:e.message||String(e)})}
  }
 }finally{syncing=false;await renderOfflineStatus()}
};
window.tsForceOfflineStocktake=async function(id){
 if(!confirm('Stock has changed since this offline count. Sync the captured quantities anyway and apply the recorded variance?'))return;
 const row=await dbLocal().stocktakes.get(Number(id));if(!row)return;
 syncing=true;await renderOfflineStatus();
 try{await syncOne(row,true);toast('Offline stocktake synced using its captured expected quantities.');await refresh?.()}
 catch(e){await dbLocal().stocktakes.update(row.id,{status:'error',error:e.message||String(e)});toast(e.message||String(e))}
 finally{syncing=false;await renderOfflineStatus()}
};
window.addEventListener('online',()=>window.tsSyncOfflineStocktakes());
window.addEventListener('offline',renderOfflineStatus);
window.addEventListener('load',async()=>{
 try{await dbLocal();await renderOfflineStatus()}catch(e){console.warn(e)}
 const oldStart=window.start;
 if(typeof oldStart==='function'&&!oldStart.__offlineWrapped){
  const wrapped=async function(...args){const result=await oldStart.apply(this,args);await renderOfflineStatus();if(navigator.onLine)window.tsSyncOfflineStocktakes();return result};
  wrapped.__offlineWrapped=true;window.start=wrapped;
 }
 db.auth.onAuthStateChange(()=>{renderOfflineStatus()});
});
})();
