/* TavernStack Phase 9 — allergens, Challenge 25 and notification centre */
(()=> {
'use strict';
const $s=id=>document.getElementById(id),v=id=>$s(id)?.value??'';
const escS=x=>typeof esc==='function'?esc(x??''):String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const msgS=x=>typeof toast==='function'?toast(x):alert(x);
const fmtS=d=>d?new Date(d).toLocaleString('en-GB'):'—';
const allergens=['Celery','Cereals containing gluten','Crustaceans','Eggs','Fish','Lupin','Milk','Molluscs','Mustard','Tree nuts','Peanuts','Sesame','Soya','Sulphur dioxide / sulphites'];
const normaliseS=a=>(Array.isArray(a)?a:[]).map(x=>String(x).trim()).filter(Boolean);
window.allergensPage=async function(){
 const [p,r,ri,ref,docs]=await Promise.all([
  db.from('products').select('id,name,category,allergens').eq('workspace_id',workspace).eq('active',true).order('name'),
  db.from('recipes').select('id,name,category,allergens,active').eq('workspace_id',workspace).eq('active',true).order('name'),
  db.from('recipe_ingredients').select('recipe_id,product_id,sub_recipe_id').eq('workspace_id',workspace),
  db.from('challenge25_refusals').select('*').eq('workspace_id',workspace).eq('venue_id',venue.id).order('occurred_at',{ascending:false}).limit(50),
  db.from('venue_documents').select('id,title,category,expires_on').eq('workspace_id',workspace).or('venue_id.is.null,venue_id.eq.'+venue.id).not('expires_on','is',null).order('expires_on').limit(100)
 ]);
 const err=[p,r,ri,ref,docs].find(x=>x.error);if(err)return '<div class="notice error">'+escS(err.error.message)+'</div>';
 const products=p.data||[],recipes=r.data||[],ingredients=ri.data||[],refusals=ref.data||[],documents=docs.data||[];
 const productRows=products.map(x=>'<tr><td><strong>'+escS(x.name)+'</strong><div class="small muted">'+escS(x.category||'')+'</div></td><td><input id="allergen-product-'+x.id+'" value="'+escS(normaliseS(x.allergens).join(', '))+'" placeholder="Comma-separated allergens" '+(!manager()?'disabled':'')+'></td><td>'+ (manager()?'<button class="soft" onclick="saveProductAllergens(\''+x.id+'\')">Save</button>':'—')+'</td></tr>').join('');
 const byProduct=new Map(products.map(x=>[x.id,normaliseS(x.allergens)]));
 const recipeRows=recipes.map(x=>{
  const linked=ingredients.filter(i=>i.recipe_id===x.id).flatMap(i=>i.product_id?(byProduct.get(i.product_id)||[]):[]);
  const combined=[...new Set([...normaliseS(x.allergens),...linked])].sort();
  return '<tr><td><strong>'+escS(x.name)+'</strong><div class="small muted">'+escS(x.category||'')+'</div></td><td>'+escS(combined.join(', ')||'No allergens declared')+'</td><td>'+ (manager()?'<input id="allergen-recipe-'+x.id+'" value="'+escS(normaliseS(x.allergens).join(', '))+'" placeholder="Additional allergens"><button class="soft" onclick="saveRecipeAllergens(\''+x.id+'\')">Save</button>':'—')+'</td></tr>';
 }).join('');
 const refusalRows=refusals.map(x=>'<tr><td>'+fmtS(x.occurred_at)+'</td><td>'+escS(x.refusal_reason.replaceAll('_',' '))+'</td><td>'+escS(x.outcome.replaceAll('_',' '))+'</td><td>'+escS(x.notes||'')+'</td></tr>').join('');
 const renewalRows=documents.filter(x=>new Date(x.expires_on+'T23:59:59')<new Date(Date.now()+90*86400000)).map(x=>'<tr><td>'+escS(x.title)+'</td><td>'+escS(x.category)+'</td><td>'+dateS(x.expires_on)+'</td></tr>').join('');
 return '<div class="welcome-panel"><div><div class="eyebrow">FOOD SAFETY & LICENSING</div><h2>Allergens & Challenge 25</h2><p>Keep product and recipe allergen declarations together, record refusals without customer personal data, and monitor renewal dates.</p></div><div class="welcome-mark">✓</div></div><div class="notice">This matrix is an operational aid, not a substitute for checking supplier specifications, packaging and recipes. For prepacked for direct sale food, ensure the full ingredients list and allergens are labelled as required by Natasha’s Law.</div><div class="section"><h2>UK 14 regulated allergen reference</h2></div><div class="card"><div class="grid two">'+allergens.map(x=>'<div class="small">• '+escS(x)+'</div>').join('')+'</div></div><div class="section"><h2>Product allergen declarations</h2></div><div class="card"><div class="table-wrap"><table><thead><tr><th>Product</th><th>Allergens</th><th></th></tr></thead><tbody>'+ (productRows||'<tr><td colspan="3" class="empty">No products found.</td></tr>')+'</tbody></table></div></div><div class="section"><h2>Recipe allergen matrix</h2></div><div class="card"><div class="table-wrap"><table><thead><tr><th>Recipe</th><th>Linked product allergens</th><th>Additional declarations</th></tr></thead><tbody>'+ (recipeRows||'<tr><td colspan="3" class="empty">No recipes created yet.</td></tr>')+'</tbody></table></div></div><div class="section"><h2>Challenge 25 refusal log</h2></div><div class="card"><div class="form-grid"><div><label>Reason</label><select id="refusalReason"><option value="no_id">No acceptable ID produced</option><option value="underage">Customer appeared underage</option><option value="failed_check">Challenge 25 check not satisfied</option><option value="other">Other licensing refusal</option></select></div><div><label>Outcome</label><select id="refusalOutcome"><option value="refused">Sale refused</option><option value="sale_cancelled">Sale cancelled</option><option value="manager_called">Manager called</option></select></div><div class="full"><label>Notes (do not record customer name or unnecessary personal details)</label><textarea id="refusalNotes"></textarea></div></div><button class="primary" onclick="saveChallenge25Refusal()">Record refusal</button><div class="table-wrap"><table><thead><tr><th>Date / time</th><th>Reason</th><th>Outcome</th><th>Notes</th></tr></thead><tbody>'+ (refusalRows||'<tr><td colspan="4" class="empty">No refusals recorded.</td></tr>')+'</tbody></table></div></div><div class="section"><h2>Licensing & certificate renewals</h2></div><div class="card"><div class="table-wrap"><table><thead><tr><th>Document</th><th>Type</th><th>Expiry / renewal</th></tr></thead><tbody>'+ (renewalRows||'<tr><td colspan="3" class="empty">No certificates due within 90 days. Add premises licences and certificates in the Operations hub document register.</td></tr>')+'</tbody></table></div></div>';
};
function dateS(d){return d?new Date(d+'T12:00:00').toLocaleDateString('en-GB'):'—'}
window.saveProductAllergens=async function(id){
 if(!manager())return msgS('Manager access required.');
 const values=v('allergen-product-'+id).split(',').map(x=>allergens.find(a=>a.toLowerCase()===x.trim().toLowerCase())).filter(Boolean);
 const invalid=values.filter(x=>!allergens.some(a=>a.toLowerCase()===x.toLowerCase()));
 if(invalid.length)return msgS('Use the recognised allergen names. Unmatched: '+invalid.join(', '));
 const {error}=await db.from('products').update({allergens:values}).eq('id',id).eq('workspace_id',workspace);
 if(error)return msgS(error.message);msgS('Product allergens saved.');render();
};
window.saveRecipeAllergens=async function(id){
 if(!manager())return msgS('Manager access required.');
 const values=v('allergen-recipe-'+id).split(',').map(x=>allergens.find(a=>a.toLowerCase()===x.trim().toLowerCase())).filter(Boolean);
 const invalid=values.filter(x=>!allergens.some(a=>a.toLowerCase()===x.toLowerCase()));
 if(invalid.length)return msgS('Use the recognised allergen names. Unmatched: '+invalid.join(', '));
 const {error}=await db.from('recipes').update({allergens:values}).eq('id',id).eq('workspace_id',workspace);
 if(error)return msgS(error.message);msgS('Recipe allergen declarations saved.');render();
};
window.saveChallenge25Refusal=async function(){
 const {error}=await db.from('challenge25_refusals').insert({workspace_id:workspace,venue_id:venue.id,refusal_reason:v('refusalReason'),outcome:v('refusalOutcome'),notes:v('refusalNotes').trim()||null,recorded_by:user.id});
 if(error)return msgS(error.message);msgS('Challenge 25 refusal recorded.');render();
};
async function collectAlerts(){
 const now=new Date(),soon=new Date(Date.now()+30*86400000).toISOString();
 const queries=[
  db.from('cellar_cleaning_schedules').select('id,line_name,next_due_at').eq('workspace_id',workspace).eq('venue_id',venue.id).eq('active',true).lt('next_due_at',now.toISOString()),
  db.from('maintenance_jobs').select('id,title,priority,status,reported_at').eq('workspace_id',workspace).eq('venue_id',venue.id).not('status','in','("completed","cancelled")').order('reported_at',{ascending:false}).limit(50),
  db.from('venue_documents').select('id,title,category,expires_on').eq('workspace_id',workspace).or('venue_id.is.null,venue_id.eq.'+venue.id).not('expires_on','is',null).lte('expires_on',soon.slice(0,10)).order('expires_on').limit(50),
  db.from('staff_training_completions').select('id,module_id,expires_at,status,user_id').eq('workspace_id',workspace).lte('expires_at',soon).not('status','eq','pending').limit(100)
 ];
 if(manager())queries.push(db.from('recipe_price_alerts').select('id,recipe_id,new_cost,old_cost,created_at').eq('workspace_id',workspace).eq('status','pending').limit(100));
 const rs=await Promise.all(queries),alerts=[];
 const add=(type,id,title,detail,when)=>alerts.push({key:type+':'+id,type,title,detail,when});
 (rs[0].data||[]).forEach(x=>add('cleaning',x.id,'Cellar cleaning overdue',x.line_name,x.next_due_at));
 (rs[1].data||[]).forEach(x=>add('maintenance',x.id,'Open maintenance: '+(x.title||'Issue'),(x.priority||'normal')+' priority · '+x.status,x.reported_at));
 (rs[2].data||[]).forEach(x=>add('renewal',x.id,'Certificate renewal: '+x.title,x.category+' · expires '+dateS(x.expires_on),x.expires_on));
 (rs[3].data||[]).filter(x=>x.expires_at&&new Date(x.expires_at)<=new Date(soon)).forEach(x=>add('training',x.id,'Training renewal due','A staff training record is due or expired.',x.expires_at));
 if(rs[4]) (rs[4].data||[]).forEach(x=>add('margin',x.id,'Recipe margin alert','Ingredient cost changed from £'+Number(x.old_cost).toFixed(2)+' to £'+Number(x.new_cost).toFixed(2),x.created_at));
 return alerts;
}
window.refreshNotificationBadge=async function(){
 if(!workspace||!user?.id)return;
 try{const [alerts,reads]=await Promise.all([collectAlerts(),db.from('notification_reads').select('alert_key').eq('workspace_id',workspace).eq('user_id',user.id)]);if(reads.error)return;
 const seen=new Set((reads.data||[]).map(x=>x.alert_key)),count=alerts.filter(x=>!seen.has(x.key)).length;
 const b=document.getElementById('notificationBadge');if(b){b.textContent=count>99?'! 99+':'! '+String(count);b.setAttribute('aria-label',count+' unread notifications');b.hidden=count===0}
 }catch(e){}
};
window.notificationsPage=async function(){
 const [alerts,reads]=await Promise.all([collectAlerts(),db.from('notification_reads').select('alert_key').eq('workspace_id',workspace).eq('user_id',user.id)]);
 if(reads.error)return '<div class="notice error">'+escS(reads.error.message)+'</div>';
 const seen=new Set((reads.data||[]).map(x=>x.alert_key)),unread=alerts.filter(x=>!seen.has(x.key));
 return '<div class="welcome-panel"><div><div class="eyebrow">VENUE ALERTS</div><h2>Notifications centre</h2><p>Overdue cellar cleaning, open maintenance, renewals, training and recipe margin alerts.</p></div><div class="welcome-mark">'+unread.length+'</div></div><div class="grid"><div class="card"><div class="stat-label">UNREAD</div><div class="stat">'+unread.length+'</div></div><div class="card"><div class="stat-label">TOTAL ACTIVE ALERTS</div><div class="stat">'+alerts.length+'</div></div></div><div class="section"><h2>Current alerts</h2><button class="soft" onclick="markAllNotificationsRead()">Mark all as read</button></div><div class="card">'+(alerts.map(x=>'<div class="row"><div><strong>'+escS(x.title)+'</strong><div class="small muted">'+escS(x.detail)+'</div><div class="small muted">'+fmtS(x.when)+'</div></div><span class="pill '+(seen.has(x.key)?'':'amber')+'">'+(seen.has(x.key)?'Read':'Unread')+'</span>'+(seen.has(x.key)?'':'<button class="soft" onclick="markNotificationRead(\''+encodeURIComponent(x.key)+'\')">Mark read</button>')+'</div>').join('')||'<div class="empty">No active alerts. You’re up to date.</div>')+'</div>';
};
window.markNotificationRead=async function(key){
 key=decodeURIComponent(key);const {error}=await db.from('notification_reads').upsert({workspace_id:workspace,user_id:user.id,alert_key:key,read_at:new Date().toISOString()},{onConflict:'workspace_id,user_id,alert_key'});
 if(error)return msgS(error.message);await refreshNotificationBadge();render();
};
window.markAllNotificationsRead=async function(){
 const alerts=await collectAlerts();if(!alerts.length)return msgS('No active alerts.');
 const rows=alerts.map(x=>({workspace_id:workspace,user_id:user.id,alert_key:x.key,read_at:new Date().toISOString()}));
 const {error}=await db.from('notification_reads').upsert(rows,{onConflict:'workspace_id,user_id,alert_key'});
 if(error)return msgS(error.message);await refreshNotificationBadge();msgS('All current alerts marked as read.');render();
};
const previousStart=window.start;if(typeof previousStart==='function'&&!previousStart.__notificationWrapped){const wrappedStart=async function(...args){const result=await previousStart.apply(this,args);await window.refreshNotificationBadge();return result};wrappedStart.__notificationWrapped=true;window.start=wrappedStart;}
window.addEventListener('load',()=>{refreshNotificationBadge();const b=document.querySelector('#expansion-nav [data-page="notifications"]');if(b&&!b.querySelector('#notificationBadge')){const badge=document.createElement('span');badge.id='notificationBadge';badge.className='pill amber';badge.hidden=true;badge.style.marginLeft='auto';b.appendChild(badge)}refreshNotificationBadge();});
})();
