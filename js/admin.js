(() => {
'use strict';
const URL='https://jtuujmfivkmwezwsckxm.supabase.co';
const KEY='sb_publishable_Wixr7BFnUBXISywf1kuElQ_a9UbXtoy';
const db=window.supabase.createClient(URL,KEY);
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let active='profile',profileId=null,rows=[];
const configs={
profile:{title:'Professional profile',desc:'This information powers the introduction and professional links on your public CV.',table:'cv_profile',fields:[['full_name','Full name'],['headline','Professional headline'],['location','Location'],['summary','Professional summary','textarea'],['email','Public email'],['linkedin_url','LinkedIn URL'],['github_url','GitHub URL']]},
experience:{title:'Employment history',desc:'Add and maintain roles shown in your career timeline.',table:'cv_experience',fields:[['role','Job title'],['organisation','Employer'],['location','Location'],['period','Dates / period'],['description','Description','textarea'],['sort_order','Display order','number']]},
skills:{title:'Skills & capabilities',desc:'Keep your skills current and grouped by category.',table:'cv_skills',fields:[['name','Skill'],['category','Category'],['level_label','Label'],['sort_order','Display order','number']]},
education:{title:'Education & training',desc:'Manage qualifications and workplace training.',table:'cv_education',fields:[['category','Category'],['qualification','Qualification'],['institution','Institution'],['year_label','Year'],['detail','Additional detail','textarea'],['sort_order','Display order','number']]},
projects:{title:'Project showcase',desc:'Publish projects to the Selected Work section. Keep links secure (HTTPS) and use a short URL-friendly slug.',table:'cv_projects',fields:[['title','Project title'],['slug','URL slug'],['category','Category','select',false,['software','digital','technology','web']],['summary','Short summary','textarea'],['description','Full description','textarea',false],['status_label','Status label', 'text',false],['live_url','Live project URL','text',false],['repository_url','Repository URL','text',false],['sort_order','Display order','number'],['is_featured','Featured project','checkbox',false]]}
};
function notice(msg,type=''){const n=$('#editorNotice');n.textContent=msg;n.className='admin-notice '+type;}
async function sessionCheck(){const {data:{session}}=await db.auth.getSession();if(session&&session.user.email==='jasongillam6@gmail.com'){showDashboard(session.user.email);}else if(session){await db.auth.signOut();} }
function showDashboard(email){$('#loginPanel').classList.add('admin-hidden');$('#dashboard').classList.remove('admin-hidden');$('#signedInAs').textContent=email;renderTab();}
async function sendLink(){const email=$('#loginEmail').value.trim();const n=$('#loginNotice');if(email.toLowerCase()!=='jasongillam6@gmail.com'){n.textContent='This address is not authorised for the portfolio control centre.';n.className='admin-notice error';return;}const {error}=await db.auth.signInWithOtp({email,options:{emailRedirectTo:'https://alljason.co.uk/admin.html'}});n.textContent=error?error.message:'Secure sign-in link sent. Check your email.';n.className='admin-notice '+(error?'error':'success');}
async function renderTab(){
document.querySelectorAll('.admin-tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===active));
if(active==='enquiries'){await renderEnquiries();return;}
if(active==='analytics'){await renderAnalytics();return;}
const cfg=configs[active];$('#editorTitle').textContent=cfg.title;$('#editorDescription').textContent=cfg.desc;$('#editorList').innerHTML='';
if(active==='profile'){const {data,error}=await db.from(cfg.table).select('*').order('updated_at',{ascending:false}).limit(1).maybeSingle();if(error){notice(error.message,'error');return;}profileId=data?.id||null;$('#editorForm').innerHTML=cfg.fields.map(f=>field(f,data?.[f[0]]||'')).join('')+'<label class="admin-field"><span><input id="is_published" type="checkbox" '+(data?.is_published!==false?'checked':'')+'> Publicly visible</span></label><button class="admin-primary" id="saveProfile">SAVE PROFILE</button>';$('#saveProfile').onclick=saveProfile;return;}
const {data,error}=await db.from(cfg.table).select('*').order('sort_order',{ascending:true});if(error){notice(error.message,'error');return;}rows=data||[];
$('#editorForm').innerHTML='<div class="admin-grid">'+cfg.fields.map(f=>field(f,'')).join('')+'</div><label class="admin-field"><span><input id="is_published" type="checkbox" checked> Publish this item</span></label><button class="admin-primary" id="addItem">ADD '+active.toUpperCase()+'</button>';
$('#addItem').onclick=addItem;
$('#editorList').innerHTML=rows.map(row=>'<div class="admin-row"><div><strong>'+esc(row.role||row.name||row.qualification||row.title)+'</strong><small>'+esc(row.organisation||row.category||row.period||row.slug||'')+(row.is_published===false?' · Hidden from public':'')+'</small></div><div class="admin-actions"><button data-edit="'+row.id+'">EDIT</button><button data-toggle="'+row.id+'">'+(row.is_published===false?'PUBLISH':'HIDE')+'</button><button class="danger" data-delete="'+row.id+'">DELETE</button></div></div>').join('');
$('#editorList').querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editItem(b.dataset.edit));
$('#editorList').querySelectorAll('[data-toggle]').forEach(b=>b.onclick=()=>toggleItem(b.dataset.toggle));
$('#editorList').querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>deleteItem(b.dataset.delete));
}
function field(f,value){const [key,label,type,optional,options]=f;const required=optional===false?'':' required';if(type==='checkbox')return '<label class="admin-field"><span><input name="'+key+'" type="checkbox" '+(value?'checked':'')+'> '+esc(label)+'</span></label>';if(type==='select')return '<label class="admin-field">'+esc(label)+'<select name="'+key+'"'+required+'>'+options.map(option=>'<option value="'+esc(option)+'" '+(value===option?'selected':'')+'>'+esc(option)+'</option>').join('')+'</select></label>';return '<label class="admin-field">'+esc(label)+(type==='textarea'?'<textarea name="'+key+'"'+required+'>'+esc(value)+'</textarea>':'<input name="'+key+'" type="'+(type==='number'?'number':'text')+'" value="'+esc(value)+'" '+(type==='number'?'step="1"':'')+required+'>')+'</label>';}
function formValues(){const cfg=configs[active],data={};cfg.fields.forEach(f=>{const el=$('[name="'+f[0]+'"]');data[f[0]]=f[2]==='number'?Number(el.value||0):f[2]==='checkbox'?el.checked:el.value.trim()||null;});data.is_published=$('#is_published').checked;if(active==='projects')data.updated_at=new Date().toISOString();return data;}
function editItem(id){const row=rows.find(r=>r.id===id);if(!row)return;const cfg=configs[active];$('#editorForm').innerHTML='<div class="admin-grid">'+cfg.fields.map(f=>field(f,row[f[0]]??'')).join('')+'</div><label class="admin-field"><span><input id="is_published" type="checkbox" '+(row.is_published!==false?'checked':'')+'> Publish this item</span></label><button class="admin-primary" id="updateItem">SAVE CHANGES</button> <button class="admin-button" id="cancelEdit">CANCEL</button>';$('#updateItem').onclick=async()=>{const result=await db.from(cfg.table).update(formValues()).eq('id',id);if(result.error)notice(result.error.message,'error');else{notice('Changes saved.','success');await renderTab();}};$('#cancelEdit').onclick=renderTab;window.scrollTo({top:document.querySelector('#editorPanel').offsetTop-20,behavior:'smooth'});}
async function saveProfile(){const data=formValues();const result=profileId?await db.from('cv_profile').update(data).eq('id',profileId):await db.from('cv_profile').insert(data);if(result.error)notice(result.error.message,'error');else{notice('Profile saved. Your public CV will show the update on its next refresh.','success');await renderTab();}}
async function addItem(){const result=await db.from(configs[active].table).insert(formValues());if(result.error)notice(result.error.message,'error');else{notice('Added successfully.','success');await renderTab();}}
async function toggleItem(id){const row=rows.find(r=>r.id===id);const result=await db.from(configs[active].table).update({is_published:!row.is_published}).eq('id',id);if(result.error)notice(result.error.message,'error');else await renderTab();}
async function deleteItem(id){if(!confirm('Delete this item from your CV?'))return;const result=await db.from(configs[active].table).delete().eq('id',id);if(result.error)notice(result.error.message,'error');else await renderTab();}

async function renderAnalytics(){
  $('#editorTitle').textContent='Website analytics';
  $('#editorDescription').textContent='Privacy-conscious event totals. No names, email addresses, full referrer URLs, IP addresses or cross-site tracking are stored.';
  $('#editorForm').innerHTML='';
  const [events,enquiries]=await Promise.all([
    db.from('cv_analytics_events').select('event_name,page_path,created_at').order('created_at',{ascending:false}).limit(5000),
    db.from('cv_enquiries').select('id',{count:'exact',head:true})
  ]);
  if(events.error){$('#editorList').innerHTML='';notice(events.error.message,'error');return;}
  const data=events.data||[],count=name=>data.filter(e=>e.event_name===name).length;
  const cards=[['Page views',count('page_view')],['CV downloads',count('cv_download')],['Project clicks',count('project_click')],['Contact clicks',count('contact_click')],['Enquiries',enquiries.count??0]];
  $('#editorList').innerHTML='<div class="analytics-cards">'+cards.map(([label,value])=>'<div class="analytics-card"><small>'+esc(label)+'</small><strong>'+value.toLocaleString()+'</strong></div>').join('')+'</div><div class="admin-panel"><h3>Recent activity</h3><p>Latest recorded events, up to 5,000 entries.</p><div class="admin-list">'+(data.slice(0,35).map(e=>'<div class="admin-row"><div><strong>'+esc(e.event_name.replaceAll('_',' '))+'</strong><small>'+esc(e.page_path)+' · '+new Date(e.created_at).toLocaleString()+'</small></div></div>').join('')||'<div class="admin-notice">No website events recorded yet. Visit the public website to start collecting anonymous totals.</div>')+'</div></div>';
  notice('Analytics loaded. Event history is limited to the latest 5,000 records.','success');
}

async function renderEnquiries(){const {data,error}=await db.from('cv_enquiries').select('*').order('created_at',{ascending:false});$('#editorTitle').textContent='Employer enquiries';$('#editorDescription').textContent='Private messages submitted through your public portfolio contact form.';$('#editorForm').innerHTML='';if(error){$('#editorList').innerHTML='';notice(error.message,'error');return;}$('#editorList').innerHTML=(data||[]).map(row=>'<article class="admin-panel"><div class="admin-row"><div><strong>'+esc(row.name)+' · '+esc(row.organisation||'Individual')+'</strong><small>'+esc(row.email)+' · '+new Date(row.created_at).toLocaleString()+'</small></div><select data-status="'+row.id+'"><option value="new">New</option><option value="reviewing">Reviewing</option><option value="replied">Replied</option><option value="closed">Closed</option></select></div><p>'+esc(row.opportunity_type||'Enquiry')+'</p><p>'+esc(row.message)+'</p><a class="admin-button" href="mailto:'+encodeURIComponent(row.email)+'?subject='+encodeURIComponent('Re: Your enquiry')+'">REPLY BY EMAIL ↗</a></article>').join('')||'<div class="admin-notice">No enquiries yet.</div>';$('#editorList').querySelectorAll('[data-status]').forEach(s=>{s.value=(data.find(r=>r.id===s.dataset.status)||{}).status||'new';s.onchange=async()=>{const {error}=await db.from('cv_enquiries').update({status:s.value}).eq('id',s.dataset.status);if(error)notice(error.message,'error');};});}
$('#sendLink').addEventListener('click',sendLink);
$('#signOut').addEventListener('click',async()=>{await db.auth.signOut();location.reload();});
document.querySelectorAll('.admin-tab').forEach(b=>b.addEventListener('click',()=>{active=b.dataset.tab;renderTab();}));
db.auth.onAuthStateChange((_event,session)=>{if(session?.user?.email==='jasongillam6@gmail.com')showDashboard(session.user.email);});
sessionCheck();
})();