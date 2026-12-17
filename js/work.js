(() => {
  'use strict';
  const URL='https://jtuujmfivkmwezwsckxm.supabase.co';
  const KEY='sb_publishable_Wixr7BFnUBXISywf1kuElQ_a9UbXtoy';
  const db=window.supabase?.createClient?.(URL,KEY);
  const $=id=>document.getElementById(id);
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  $('workYear').textContent=new Date().getFullYear();

  function projectCard(project,index){
    const points=String(project.description||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    const tech=String(project.technologies||'').split(',').map(x=>x.trim()).filter(Boolean);
    const links=['<a href="case-study.html?slug='+encodeURIComponent(project.slug)+'">READ CASE STUDY ↗</a>'];
    const live=project.live_url && /^https:\/\//i.test(project.live_url) ? project.live_url : '';
    const repo=project.repository_url && /^https:\/\//i.test(project.repository_url) ? project.repository_url : '';
    if(live) links.push('<a href="'+esc(live)+'" target="_blank" rel="noopener noreferrer">EXPLORE PROJECT ↗</a>');
    if(repo) links.push('<a href="'+esc(repo)+'" target="_blank" rel="noopener noreferrer">SOURCE REPOSITORY ↗</a>');
    const featured=project.is_featured?' featured':'';
    return '<article class="work-project'+featured+'"><div class="work-project-top"><span class="work-project-category">'+esc(String(project.category||'Project').replace(/[-_]/g,' '))+' / '+String(index+1).padStart(2,'0')+'</span><span class="work-project-status">'+esc(project.status_label||'Project')+'</span></div><h3>'+esc(project.title)+'</h3><p>'+esc(project.summary)+'</p>'+(points.length?'<ul>'+points.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+(tech.length?'<div class="work-project-tech">'+tech.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>':'')+'<div class="work-project-actions">'+(links.join('')||'<span class="work-project-status">Further details available on request</span>')+'</div></article>';
  }

  async function loadProjects(){
    if(!db){$('dataStatus').textContent='OFFLINE';$('workProjects').innerHTML='<p class="work-loading">PROJECT DATABASE COULD NOT BE INITIALISED. Please try again later.</p>';return;}
    try{
      const {data,error}=await db.from('cv_projects').select('title,slug,category,summary,description,status_label,live_url,repository_url,technologies,is_featured,sort_order').eq('is_published',true).order('sort_order',{ascending:true});
      if(error) throw error;
      $('projectCount').textContent=String(data?.length||0).padStart(2,'0');
      $('dataStatus').textContent='LIVE';
      $('workProjects').innerHTML=data?.length?data.map(projectCard).join(''):'<p class="work-loading">NO PUBLISHED PROJECTS ARE AVAILABLE YET.</p>';
      $('workDbNote').textContent='Showing '+(data?.length||0)+' published project records from the live portfolio database.';
      db.from('cv_analytics_events').insert({event_name:'page_view',page_path:'/work.html',referrer_domain:(()=>{try{return document.referrer?new URL(document.referrer).hostname:null}catch(_){return null}})()}).then(({error:trackError})=>{if(trackError)console.debug('Portfolio analytics unavailable:',trackError.message);});
    }catch(error){
      $('dataStatus').textContent='UNAVAILABLE';
      $('workProjects').innerHTML='<p class="work-loading">THE PROJECT DATABASE IS TEMPORARILY UNAVAILABLE. The rest of this page and its interactive demonstration remain available.</p>';
      $('workDbNote').textContent='Database connection error: '+esc(error.message);
    }
  }

  $('stockDemo').addEventListener('submit',event=>{
    event.preventDefault();
    const name=$('demoProduct').value.trim()||'Selected product';
    const onHand=Number($('demoOnHand').value);
    const target=Number($('demoTarget').value);
    const pack=Number($('demoPack').value);
    if(![onHand,target,pack].every(Number.isFinite)||onHand<0||target<0||pack<1){$('demoOrder').textContent='Check inputs';$('demoDetail').textContent='Use non-negative quantities and a pack size above zero.';return;}
    const shortfall=Math.max(0,target-onHand);
    const packs=Math.ceil(shortfall/pack);
    const units=packs*pack;
    $('demoOrder').textContent=units.toLocaleString()+' units';
    $('demoDetail').textContent=shortfall===0?name+' is already at or above target. No order suggested.':name+' · '+packs+' pack'+(packs===1?'':'s')+' × '+pack+' units · '+shortfall+' units needed before pack rounding.';
  });
  loadProjects();
})();