(() => {
'use strict';
const URL='https://jtuujmfivkmwezwsckxm.supabase.co';
const KEY='sb_publishable_Wixr7BFnUBXISywf1kuElQ_a9UbXtoy';
const db=window.supabase?.createClient?.(URL,KEY);
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sections=[['case_study_problem','The problem','PROBLEM'],['case_study_approach','The approach','APPROACH'],['case_study_architecture','How it works','ARCHITECTURE'],['case_study_contribution','My contribution','MY CONTRIBUTION'],['case_study_outcomes','Progress & outcomes','OUTCOMES'],['case_study_learnings','What I learned','LEARNINGS']];
$('caseYear').textContent=new Date().getFullYear();
function safeUrl(value){return /^https:\/\//i.test(value||'')?value:''}
function render(p){
document.title=p.title+' — Project case study | Jason Gillan';
const description=document.querySelector('meta[name="description"]');
if(description) description.content=p.summary||'A technical project case study by Jason Gillan.';
const ogTitle=document.querySelector('meta[property="og:title"]');
if(ogTitle) ogTitle.content=p.title+' — Jason Gillan';
const ogDescription=document.querySelector('meta[property="og:description"]');
if(ogDescription) ogDescription.content=p.summary||'A technical project case study by Jason Gillan.';
let structured=document.getElementById('caseStructuredData');
if(!structured){structured=document.createElement('script');structured.id='caseStructuredData';structured.type='application/ld+json';document.head.appendChild(structured);}
structured.textContent=JSON.stringify({'@context':'https://schema.org','@type':'CreativeWork','name':p.title,'description':p.summary,'url':'https://alljason.co.uk/case-study.html?slug='+encodeURIComponent(p.slug),'author':{'@type':'Person','name':'Jason Gillan'},'keywords':p.technologies||''}).replace(/</g,'\\u003c');
const canonical='https://alljason.co.uk/case-study.html?slug='+encodeURIComponent(p.slug);
document.querySelector('link[rel="canonical"]').href=canonical;
const ogUrl=document.querySelector('meta[property="og:url"]');
if(ogUrl) ogUrl.content=canonical;
const tags=String(p.technologies||'').split(',').map(x=>x.trim()).filter(Boolean);
const links=[['live_url','OPEN PROJECT'],['demo_url','TRY THE DEMO'],['repository_url','VIEW SOURCE']].map(([key,label])=>safeUrl(p[key])?'<a '+(key==='live_url'?'class="primary" ':'')+'href="'+esc(p[key])+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>':'').join('');
const available=sections.filter(([key])=>p[key]);
const toc=available.map(([key,label])=>'<a href="#'+key+'">'+esc(label)+'</a>').join('');
const body=available.map(([key,label,kicker])=>'<section id="'+key+'"><span class="case-section-kicker">'+kicker+'</span><h2>'+esc(label)+'</h2><p>'+esc(p[key])+'</p></section>').join('');
$('caseMain').innerHTML='<section class="case-hero"><div class="case-container"><a class="case-back" href="work.html">← ALL PROJECTS</a><div class="case-kicker">'+esc(String(p.category||'Project').replace(/[-_]/g,' '))+' / '+esc(p.status_label||'Case study')+'</div><h1>'+esc(p.title)+'</h1><p class="case-summary">'+esc(p.summary)+'</p><div class="case-meta"><div><span>Project status</span><strong>'+esc(p.status_label||'In development')+'</strong></div><div><span>Project type</span><strong>'+esc(p.category||'Independent project')+'</strong></div><div><span>Case study</span><strong>Project breakdown</strong></div></div>'+(links?'<div class="case-actions">'+links+'</div>':'')+'</div></section><section class="case-body"><div class="case-container case-layout"><aside class="case-toc"><span>ON THIS PAGE</span>'+toc+'</aside><div class="case-content">'+(body||'<div class="case-empty">This project has been published, but its detailed case study is still being written. Check back for the full breakdown.</div>')+(tags.length?'<section><span class="case-section-kicker">TOOLS & TECHNOLOGY</span><h2>What it is built with</h2><div class="case-tech">'+tags.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div></section>':'')+'</div></div></section>';
}
async function init(){
const slug=new URLSearchParams(location.search).get('slug');
if(!slug){$('caseMain').innerHTML='<section class="case-container case-error"><h1>Choose a project to explore.</h1><p>Open a case study from the selected work page.</p><a class="case-back" href="work.html">← ALL PROJECTS</a></section>';return;}
if(!db){$('caseMain').innerHTML='<div class="case-container case-error">The project database is currently unavailable.</div>';return;}
const {data,error}=await db.from('cv_projects').select('title,slug,category,summary,status_label,live_url,repository_url,demo_url,technologies,case_study_problem,case_study_approach,case_study_architecture,case_study_contribution,case_study_outcomes,case_study_learnings').eq('slug',slug).eq('is_published',true).maybeSingle();
if(error||!data){$('caseMain').innerHTML='<div class="case-container case-error"><h1>Project not found.</h1><p>This project may have been unpublished or the link may be incorrect.</p><a class="case-back" href="work.html">← RETURN TO SELECTED WORK</a></div>';return;}
render(data);
db.from('cv_analytics_events').insert({event_name:'project_view',page_path:'/work.html#project:'+slug,referrer_domain:(()=>{try{return document.referrer?new URL(document.referrer).hostname:null}catch(_){return null}})()}).then(({error:err})=>{if(err)console.debug('Analytics unavailable:',err.message);});
}
init();
})();