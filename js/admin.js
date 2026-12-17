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
projects:{title:'Project showcase & case studies',desc:'Manage project cards and the full technical case study. Only published projects appear publicly. Use HTTPS links and keep claims factual.',table:'cv_projects',fields:[['title','Project title'],['slug','URL slug'],['category','Category','select',false,['software','digital','technology','web']],['summary','Short summary','textarea'],['description','Card highlights (one per line)','textarea',false],['status_label','Status label','text',false],['live_url','Live project URL','text',false],['repository_url','Repository URL','text',false],['demo_url','Demo URL (HTTPS)','text',false],['technologies','Technologies (comma separated)','textarea',false],['case_study_problem','Case study — problem','textarea',false],['case_study_approach','Case study — approach & decisions','textarea',false],['case_study_architecture','Case study — architecture','textarea',false],['case_study_contribution','Case study — my contribution','textarea',false],['case_study_outcomes','Case study — outcomes / current status','textarea',false],['case_study_learnings','Case study — lessons & next steps','textarea',false],['sort_order','Display order','number'],['is_featured','Featured project','checkbox',false]]},
updates:{title:'Development log',desc:'Publish meaningful project milestones, improvements and lessons. Keep entries specific and factual.',table:'cv_updates',fields:[['title','Update title'],['slug','URL slug'],['category','Category','select',false,['build','release','project','learning']],['summary','Short update','textarea'],['details','Full details','textarea',false],['happened_at','Date','date'],['sort_order','Display order','number']]}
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
const query=db.from(cfg.table).select('*');const {data,error}=active==='updates'?await query.order('happened_at',{ascending:false}).order('sort_order',{ascending:true}):await query.order('sort_order',{ascending:true});if(error){notice(error.message,'error');return;}rows=data||[];
$('#editorForm').innerHTML='<div class="admin-grid">'+cfg.fields.map(f=>field(f,'')).join('')+'</div><label class="admin-field"><span><input id="is_published" type="checkbox" checked> Publish this item</span></label><button class="admin-primary" id="addItem">ADD '+active.toUpperCase()+'</button>';
$('#addItem').onclick=addItem;
$('#editorList').innerHTML=rows.map(row=>'<div class="admin-row"><div><strong>'+esc(row.role||row.name||row.qualification||row.title)+'</strong><small>'+esc(row.organisation||row.happened_at||row.category||row.period||row.slug||'')+(row.is_published===false?' · Hidden from public':'')+'</small></div><div class="admin-actions"><button data-edit="'+row.id+'">EDIT</button><button data-toggle="'+row.id+'">'+(row.is_published===false?'PUBLISH':'HIDE')+'</button><button class="danger" data-delete="'+row.id+'">DELETE</button></div></div>').join('');
$('#editorList').querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editItem(b.dataset.edit));
$('#editorList').querySelectorAll('[data-toggle]').forEach(b=>b.onclick=()=>toggleItem(b.dataset.toggle));
$('#editorList').querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>deleteItem(b.dataset.delete));
}
function field(f,value){const [key,label,type,optional,options]=f;const required=optional===false?'':' required';if(type==='checkbox')return '<label class="admin-field"><span><input name="'+key+'" type="checkbox" '+(value?'checked':'')+'> '+esc(label)+'</span></label>';if(type==='select')return '<label class="admin-field">'+esc(label)+'<select name="'+key+'"'+required+'>'+options.map(option=>'<option value="'+esc(option)+'" '+(value===option?'selected':'')+'>'+esc(option)+'</option>').join('')+'</select></label>';return '<label class="admin-field">'+esc(label)+(type==='textarea'?'<textarea name="'+key+'"'+required+'>'+esc(value)+'</textarea>':'<input name="'+key+'" type="'+(type==='number'?'number':type==='date'?'date':'text')+'" value="'+esc(value) +'" '+(type==='number'?'step="1"':'')+required+'>')+'</label>';}
function formValues(){const cfg=configs[active],data={};cfg.fields.forEach(f=>{const el=$('[name="'+f[0]+'"]');data[f[0]]=f[2]==='number'?Number(el.value||0):f[2]==='checkbox'?el.checked:el.value.trim()||null;});data.is_published=$('#is_published').checked;if(active==='projects'||active==='updates')data.updated_at=new Date().toISOString();return data;}
function editItem(id){const row=rows.find(r=>r.id===id);if(!row)return;const cfg=configs[active];$('#editorForm').innerHTML='<div class="admin-grid">'+cfg.fields.map(f=>field(f,row[f[0]]??'')).join('')+'</div><label class="admin-field"><span><input id="is_published" type="checkbox" '+(row.is_published!==false?'checked':'')+'> Publish this item</span></label><button class="admin-primary" id="updateItem">SAVE CHANGES</button> <button class="admin-button" id="cancelEdit">CANCEL</button>';$('#updateItem').onclick=async()=>{const result=await db.from(cfg.table).update(formValues()).eq('id',id);if(result.error)notice(result.error.message,'error');else{notice('Changes saved.','success');await renderTab();}};$('#cancelEdit').onclick=renderTab;window.scrollTo({top:document.querySelector('#editorPanel').offsetTop-20,behavior:'smooth'});}
async function saveProfile(){const data=formValues();const result=profileId?await db.from('cv_profile').update(data).eq('id',profileId):await db.from('cv_profile').insert(data);if(result.error)notice(result.error.message,'error');else{notice('Profile saved. Your public CV will show the update on its next refresh.','success');await renderTab();}}
async function addItem(){const result=await db.from(configs[active].table).insert(formValues());if(result.error)notice(result.error.message,'error');else{notice('Added successfully.','success');await renderTab();}}
async function toggleItem(id){const row=rows.find(r=>r.id===id);const result=await db.from(configs[active].table).update({is_published:!row.is_published}).eq('id',id);if(result.error)notice(result.error.message,'error');else await renderTab();}
async function deleteItem(id){if(!confirm('Delete this item from your CV?'))return;const result=await db.from(configs[active].table).delete().eq('id',id);if(result.error)notice(result.error.message,'error');else await renderTab();}

function csvDownload(filename, rows){
  const csv=rows.map(row=>row.map(value=>'"'+String(value??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
  const blob=new Blob(['\\ufeff'+csv],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
}
async function renderAnalytics(){
  $('#editorTitle').textContent='Website analytics';
  $('#editorDescription').textContent='Privacy-conscious event totals. No names, email addresses, full referrer URLs, IP addresses or cross-site tracking are stored.';
  $('#editorForm').innerHTML='';
  const [events,enquiries]=await Promise.all([
    db.from('cv_analytics_events').select('event_name,page_path,referrer_domain,created_at').order('created_at',{ascending:false}).limit(5000),
    db.from('cv_enquiries').select('id',{count:'exact',head:true})
  ]);
  if(events.error){$('#editorList').innerHTML='';notice(events.error.message,'error');return;}
  const all=events.data||[];
  const draw=range=>{
    const cutoff=range==='all'?0:Date.now()-Number(range)*86400000;
    const data=all.filter(e=>!cutoff||new Date(e.created_at).getTime()>=cutoff);
    const count=name=>data.filter(e=>e.event_name===name).length;
    const cards=[['Page views',count('page_view')],['Section views',count('section_view')],['Project views',count('project_view')],['CV downloads',count('cv_download')],['Project clicks',count('project_click')],['Contact clicks',count('contact_click')],['Enquiries',enquiries.count??0]];
    const topCounts=key=>{const map=new Map();data.forEach(row=>{const value=row[key];if(value)map.set(value,(map.get(value)||0)+1);});return [...map.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8);};
    const sections=topCounts('page_path').filter(([path])=>path.includes('#')&&!path.includes('#project:'));
    const projects=topCounts('page_path').filter(([path])=>path.includes('#project:'));
    const referrers=topCounts('referrer_domain');
    const list=(items,empty)=>items.length?items.map(([label,total])=>'<div class="admin-row"><div><strong>'+esc(label.split('#').pop().replace('project:','').replaceAll('-',' '))+'</strong></div><strong>'+total+'</strong></div>').join(''):'<div class="admin-notice">'+empty+'</div>';
    $('#editorList').innerHTML='<div class="analytics-toolbar"><div class="analytics-range" role="group" aria-label="Analytics date range">'+[['7','7 DAYS'],['30','30 DAYS'],['90','90 DAYS'],['all','ALL TIME']].map(([value,label])=>'<button type="button" class="admin-tab '+(range===value?'active':'')+'" data-range="'+value+'">'+label+'</button>').join('')+'</div><button type="button" class="admin-button" id="exportAnalytics">EXPORT CSV ↓</button></div><p class="admin-status">Showing '+data.length.toLocaleString()+' events'+(range==='all'?'':' from the last '+range+' days')+'. Event history is capped at the latest 5,000 records.</p><div class="analytics-cards">'+cards.map(([label,value])=>'<div class="analytics-card"><small>'+esc(label)+'</small><strong>'+value.toLocaleString()+'</strong></div>').join('')+'</div><div class="admin-grid"><div class="admin-panel"><h3>Most viewed sections</h3><div class="admin-list">'+list(sections,'Section view data will appear as visitors explore the site.')+'</div></div><div class="admin-panel"><h3>Most viewed projects</h3><div class="admin-list">'+list(projects,'Project view data will appear as visitors explore the work.')+'</div></div><div class="admin-panel"><h3>Referring domains</h3><div class="admin-list">'+(referrers.map(([domain,total])=>'<div class="admin-row"><strong>'+esc(domain)+'</strong><strong>'+total+'</strong></div>').join('')||'<div class="admin-notice">No referrer domains recorded yet.</div>')+'</div></div></div><div class="admin-panel"><h3>Recent activity</h3><div class="admin-list">'+(data.slice(0,35).map(e=>'<div class="admin-row"><div><strong>'+esc(e.event_name.replaceAll('_',' '))+'</strong><small>'+esc(e.page_path)+' · '+new Date(e.created_at).toLocaleString()+'</small></div></div>').join('')||'<div class="admin-notice">No website events recorded yet. Visit the public website to start collecting anonymous totals.</div>')+'</div></div>';
    $('#editorList').querySelectorAll('[data-range]').forEach(button=>button.addEventListener('click',()=>draw(button.dataset.range)));
    $('#exportAnalytics').onclick=()=>csvDownload('jason-gillan-portfolio-analytics.csv',[['Event','Page path','Referrer domain','Date'],...data.map(e=>[e.event_name,e.page_path,e.referrer_domain,e.created_at])]);
  };
  draw('30');
  notice('Analytics loaded. Event history is limited to the latest 5,000 records.','success');
}
async function renderEnquiries(){
  const {data,error}=await db.from('cv_enquiries').select('*').order('created_at',{ascending:false});
  $('#editorTitle').textContent='Employer enquiries';
  $('#editorDescription').textContent='Private messages submitted through your public portfolio contact form. Search, triage and reply without leaving the control centre.';
  $('#editorForm').innerHTML='';
  if(error){$('#editorList').innerHTML='';notice(error.message,'error');return;}
  const all=data||[];
  const totals=['new','reviewing','replied','closed'].map(status=>[status,all.filter(row=>(row.status||'new')===status).length]);
  $('#editorList').innerHTML='<div class="analytics-cards">'+totals.map(([status,total])=>'<div class="analytics-card"><small>'+status.toUpperCase()+'</small><strong>'+total+'</strong></div>').join('')+'</div><div class="enquiry-toolbar"><input id="enquirySearch" type="search" placeholder="Search name, company, email or message…" aria-label="Search enquiries"><select id="enquiryFilter" aria-label="Filter enquiries"><option value="all">All statuses</option><option value="new">New</option><option value="reviewing">Reviewing</option><option value="replied">Replied</option><option value="closed">Closed</option></select><button type="button" class="admin-button" id="exportEnquiries">EXPORT CSV ↓</button></div><div class="admin-list" id="enquiryResults"></div>';
  const results=$('#enquiryResults'),search=$('#enquirySearch'),filter=$('#enquiryFilter');
  const draw=()=>{
    const term=search.value.trim().toLowerCase(),status=filter.value;
    const visible=all.filter(row=>{
      const matchesStatus=status==='all'||(row.status||'new')===status;
      const haystack=[row.name,row.organisation,row.email,row.opportunity_type,row.message].join(' ').toLowerCase();
      return matchesStatus&&(!term||haystack.includes(term));
    });
    results.innerHTML=visible.map(row=>'<article class="admin-panel"><div class="admin-row"><div><strong>'+esc(row.name)+' · '+esc(row.organisation||'Individual')+'</strong><small>'+esc(row.email)+' · '+new Date(row.created_at).toLocaleString()+'</small></div><select data-status="'+row.id+'" aria-label="Enquiry status for '+esc(row.name)+'"><option value="new">New</option><option value="reviewing">Reviewing</option><option value="replied">Replied</option><option value="closed">Closed</option></select></div><p>'+esc(row.opportunity_type||'Enquiry')+'</p><p>'+esc(row.message)+'</p><div class="admin-actions"><a class="admin-button" href="mailto:'+encodeURIComponent(row.email)+'?subject='+encodeURIComponent('Re: Your enquiry')+'">REPLY BY EMAIL ↗</a><button type="button" data-copy-email="'+esc(row.email)+'">COPY EMAIL</button></div></article>').join('')||'<div class="admin-notice">No enquiries match this search.</div>';
    results.querySelectorAll('[data-status]').forEach(select=>{select.value=(all.find(r=>r.id===select.dataset.status)||{}).status||'new';select.onchange=async()=>{select.disabled=true;const {error}=await db.from('cv_enquiries').update({status:select.value}).eq('id',select.dataset.status);if(error){notice(error.message,'error');select.disabled=false;}else{const row=all.find(r=>r.id===select.dataset.status);if(row)row.status=select.value;notice('Enquiry status updated.','success');}};});
    results.querySelectorAll('[data-copy-email]').forEach(button=>button.onclick=async()=>{try{await navigator.clipboard.writeText(button.dataset.copyEmail);notice('Email address copied.','success');}catch(_){notice('Clipboard access is unavailable in this browser.','error');}});
    $('#exportEnquiries').onclick=()=>csvDownload('jason-gillan-enquiries.csv',[['Name','Email','Organisation','Type','Message','Status','Received'],...visible.map(row=>[row.name,row.email,row.organisation,row.opportunity_type,row.message,row.status||'new',row.created_at])]);
  };
  search.addEventListener('input',draw);filter.addEventListener('change',draw);draw();
}
$('#sendLink').addEventListener('click',sendLink);
$('#signOut').addEventListener('click',async()=>{await db.auth.signOut();location.reload();});
document.querySelectorAll('.admin-tab').forEach(b=>b.addEventListener('click',()=>{active=b.dataset.tab;renderTab();}));
db.auth.onAuthStateChange((_event,session)=>{if(session?.user?.email==='jasongillam6@gmail.com')showDashboard(session.user.email);});
sessionCheck();
})();