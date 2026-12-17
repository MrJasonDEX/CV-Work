(() => {
'use strict';
const URL='https://jtuujmfivkmwezwsckxm.supabase.co';
const KEY='sb_publishable_Wixr7BFnUBXISywf1kuElQ_a9UbXtoy';
const db=window.supabase?.createClient?.(URL,KEY);
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
$('updatesYear').textContent=new Date().getFullYear();
async function init(){
if(!db){$('updatesCount').textContent='OFFLINE';$('updatesList').innerHTML='<div class="updates-empty">The development log is temporarily unavailable.</div>';return;}
const {data,error}=await db.from('cv_updates').select('title,slug,category,summary,details,happened_at').eq('is_published',true).order('happened_at',{ascending:false}).order('sort_order',{ascending:true});
if(error){$('updatesCount').textContent='UNAVAILABLE';$('updatesList').innerHTML='<div class="updates-empty">Could not load the development log right now.</div>';return;}
$('updatesCount').textContent=String(data?.length||0).padStart(2,'0')+' ENTRIES';
$('updatesList').innerHTML=data?.length?data.map(item=>{
const date=new Date(item.happened_at+'T12:00:00');
const formatted=new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'long',year:'numeric'}).format(date);
return '<article class="updates-entry"><div class="updates-date">'+esc(formatted)+'</div><div><div class="updates-entry-top"><span class="updates-category">'+esc(item.category)+'</span></div><h3>'+esc(item.title)+'</h3><p>'+esc(item.summary)+'</p>'+(item.details?'<details><summary>READ THE UPDATE</summary><p>'+esc(item.details)+'</p></details>':'')+'</div></article>';
}).join(''):'<div class="updates-empty">No development updates have been published yet.</div>';
db.from('cv_analytics_events').insert({event_name:'page_view',page_path:'/updates.html',referrer_domain:(()=>{try{return document.referrer?new URL(document.referrer).hostname:null}catch(_){return null}})()}).then(({error:trackError})=>{if(trackError)console.debug('Analytics unavailable:',trackError.message);});
}
init();
})();