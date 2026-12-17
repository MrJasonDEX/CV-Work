/* CV data bridge — public read-only content + private enquiry submission. */
(() => {
  'use strict';
  const SUPABASE_URL = 'https://jtuujmfivkmwezwsckxm.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_Wixr7BFnUBXISywf1kuElQ_a9UbXtoy';
  const client = window.supabase?.createClient?.(SUPABASE_URL, SUPABASE_KEY);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const setStatus = (message, type='') => {
    const node=document.getElementById('cvFormStatus');
    if(!node)return;
    node.textContent=message;
    node.className=type;
  };
  const loading = (selector, message='Loading your CV...') => {
    const node=document.querySelector(selector);
    if(node) node.innerHTML='<p class="cv-loading">'+esc(message)+'</p>';
  };

  async function loadCollection(table, selector, render, order='sort_order.asc'){
    const node=document.querySelector(selector);
    if(!client || !node)return;
    try{
      const {data,error}=await client.from(table).select('*').eq('is_published',true).order('sort_order',{ascending:true});
      if(error)throw error;
      if(data?.length) node.innerHTML=data.map(render).join('');
    }catch(error){
      console.warn('CV content remains available in its built-in version:',table,error.message);
    }
  }

  function trackEvent(eventName,pathOverride){
    if(!client)return;
    const referrer=(()=>{try{return document.referrer?new URL(document.referrer).hostname:null;}catch(_){return null;}})();
    client.from('cv_analytics_events').insert({event_name:eventName,page_path:String(pathOverride||location.pathname||'/').slice(0,240),referrer_domain:referrer}).then(({error})=>{if(error)console.debug('Analytics event was not recorded:',error.message);});
  }

  async function loadProjects(){
    if(!client)return;
    try{
      const {data,error}=await client.from('cv_projects').select('*').eq('is_published',true).order('sort_order',{ascending:true});
      if(error)throw error;
      const grid=document.querySelector('.project-grid');
      if(!grid||!data?.length)return;
      const cards=data.map(row=>{
        const points=(row.description||'').split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
        const visualClass=row.is_featured?'green':row.category==='technology'?'purple':'';
        return '<article class="project-card reveal show cv-db-project" data-category="'+esc(row.category||'software')+'" data-project-slug="'+esc(row.slug)+'"><div class="project-visual '+visualClass+'"><span class="visual-number">'+(row.is_featured?'FEATURED PROJECT':'INDEPENDENT PROJECT')+'</span><span class="visual-word">'+esc(row.title.toUpperCase())+'<span class="lime">.</span></span><span class="visual-small">'+esc((row.category||'PROJECT').toUpperCase())+'</span></div><div class="project-body"><div class="project-topline"><span>Independent project</span><span>'+esc(row.status_label||'PROJECT')+'</span></div><h3>'+esc(row.title)+'</h3><p>'+esc(row.summary)+'</p>'+(points.length?'<ul class="project-points">'+points.map(point=>'<li>'+esc(point)+'</li>').join('')+'</ul>':'')+'<div class="cv-project-links">'+(row.live_url?'<a class="project-link" data-project-link href="'+esc(row.live_url)+'" target="_blank" rel="noopener noreferrer">VIEW PROJECT <span>↗</span></a>':'')+(row.repository_url?'<a class="project-link" data-project-link href="'+esc(row.repository_url)+'" target="_blank" rel="noopener noreferrer">VIEW SOURCE <span>↗</span></a>':'')+(row.slug?'<a class="project-link" data-project-link href="case-study.html?slug='+encodeURIComponent(row.slug)+'">READ CASE STUDY <span>↗</span></a>':'')+'</div></div></article>';
      }).join('');
      grid.innerHTML=cards;
      observeProjectViews();
    }catch(error){console.warn('Using the built-in project showcase:',error.message);}
  }

  function observeSections(){
    if(!('IntersectionObserver' in window))return;
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting){const section=entry.target;observer.unobserve(section);trackEvent('section_view',location.pathname+'#'+section.id);}
    }),{threshold:0.35});
    document.querySelectorAll('main section[id]').forEach(section=>observer.observe(section));
  }
  function observeProjectViews(){
    if(!('IntersectionObserver' in window))return;
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting){const card=entry.target;observer.unobserve(card);trackEvent('project_view',location.pathname+'#project:'+card.dataset.projectSlug);}
    }),{threshold:0.45});
    document.querySelectorAll('.project-card[data-project-slug]').forEach(card=>observer.observe(card));
  }

  async function loadProfile(){
    if(!client)return;
    try{
      const {data,error}=await client.from('cv_profile').select('*').eq('is_published',true).limit(1).maybeSingle();
      if(error)throw error;
      if(!data)return;
      const hero=document.querySelector('.hero-description');
      if(hero)hero.innerHTML='I\'m <strong>'+esc(data.full_name)+'</strong>. '+esc(data.summary);
      const description=data.full_name+' — '+data.headline+'. '+data.location+'.';
      const title=document.querySelector('meta[name="description"]');
      if(title)title.content=description;
      const ogTitle=document.querySelector('meta[property="og:title"]');
      if(ogTitle)ogTitle.content=data.full_name+' — Beyond the Job Title';
      const ogDescription=document.querySelector('meta[property="og:description"]');
      if(ogDescription)ogDescription.content=description;
      const twitterTitle=document.querySelector('meta[name="twitter:title"]');
      if(twitterTitle)twitterTitle.content=data.full_name+' — Beyond the Job Title';
      const twitterDescription=document.querySelector('meta[name="twitter:description"]');
      if(twitterDescription)twitterDescription.content=description;
      document.title=data.full_name+'® — Beyond the Job Title';
    }catch(error){console.warn('Using the built-in profile while the database is unavailable:',error.message);}
  }

  const experienceHTML = row => '<article class="career-row reveal show"><div class="career-date">'+esc(row.period)+'</div><div class="career-content"><h3>'+esc(row.role)+'</h3><div class="career-company">'+esc(row.organisation)+(row.location?' · '+esc(row.location):'')+'</div><p>'+esc(row.description)+'</p></div><div class="career-arrow">↗</div></article>';
  const skillHTML = row => '<div class="skill-line"><span>'+esc(row.name)+'</span><span>'+esc(row.level_label)+'</span></div>';
  const educationHTML = row => '<article class="edu reveal show"><small>'+esc(row.category)+'</small><h3>'+esc(row.qualification)+'</h3><p>'+[row.institution,row.year_label].filter(Boolean).map(esc).join(' · ')+'</p>'+(row.detail?'<p>'+esc(row.detail)+'</p>':'')+'</article>';

  async function submitEnquiry(event){
    event.preventDefault();
    const form=event.currentTarget;
    const values=Object.fromEntries(new FormData(form).entries());
    if(values.website){form.reset();setStatus('Thank you. Your message has been received.','is-success');return;}
    if(!client){setStatus('The enquiry service is temporarily unavailable. Please email jasongillam6@gmail.com.','is-error');return;}
    const last=Number(sessionStorage.getItem('cv_enquiry_last')||0);
    if(Date.now()-last<30000){setStatus('Please wait a moment before sending another enquiry.','is-error');return;}
    const button=form.querySelector('button[type="submit"]');
    button.disabled=true;setStatus('Sending your enquiry…');
    try{
      const payload={name:values.name.trim(),email:values.email.trim(),organisation:values.organisation.trim()||null,opportunity_type:values.opportunity_type,message:values.message.trim()};
      const {error}=await client.from('cv_enquiries').insert(payload);
      if(error)throw error;
      sessionStorage.setItem('cv_enquiry_last',String(Date.now()));
      form.reset();setStatus('Message sent. Thank you for getting in touch — I’ll be in touch as soon as I can.','is-success');
    }catch(error){console.error(error);setStatus('Your message could not be sent just now. Please email jasongillam6@gmail.com instead.','is-error');}
    finally{button.disabled=false;}
  }

  function downloadCv(mode='general'){
    if(!window.jspdf?.jsPDF){trackEvent('cv_download');window.print();return;}
    const doc=new window.jspdf.jsPDF({unit:'mm',format:'a4'});
    const margin=18,width=174;
    let y=22;
    const add=(text,size=10,weight='normal',colour=[45,48,52])=>{
      doc.setFont('helvetica',weight);doc.setFontSize(size);doc.setTextColor(...colour);
      const lines=doc.splitTextToSize(String(text),width);
      if(y+lines.length*(size*.48)+4>280){doc.addPage();y=20;}
      doc.text(lines,margin,y);y+=lines.length*(size*.48)+4;
    };
    add('JASON GILLAN',22,'bold',[25,28,32]);
    add(mode==='hospitality'?'HOSPITALITY · SERVICE · PUB OPERATIONS':mode==='digital'?'DIGITAL · TECHNOLOGY · IT SUPPORT':'HOSPITALITY · OPERATIONS · DIGITAL TECHNOLOGY',9,'bold',[100,125,50]);
    add('Glasgow, Scotland  |  jasongillam6@gmail.com  |  alljason.co.uk',9);
    y+=3;add('PROFILE',11,'bold',[100,125,50]);
    const tailoredSummary=mode==='hospitality'?'Hospitality professional with experience across pubs, stadium events, bar service, kitchens and team support. Confident in customer service, stock routines and fast-paced operations.':mode==='digital'?'Digital-minded professional with experience in digital learning support, IT and platform assistance, independent web development and practical technology projects.':(document.querySelector('.hero-description')?.innerText||'Hospitality professional with a digital mindset.');
    add(tailoredSummary,10);
    y+=2;add('EXPERIENCE',11,'bold',[100,125,50]);
    document.querySelectorAll('#cvExperienceList .career-row').forEach(row=>{
      const roleText=(row.innerText||'').toLowerCase();
      const relevant=mode==='general'||(mode==='hospitality'?/hospitality|bar|cook|chef|kitchen|team leader|cashier|chapmans|centreplate|sodexo|stack & still|arc hospitality|dug & duck/.test(roleText):/digital|creative|articulate|computing|technology|web|it support|founder|cleaning ninja/.test(roleText));
      if(!relevant)return;
      add(row.querySelector('h3')?.innerText+' — '+row.querySelector('.career-company')?.innerText,10,'bold');
      add(row.querySelector('.career-date')?.innerText+' | '+(row.querySelector('p')?.innerText||''),9);
    });
    y+=2;add('CAPABILITIES',11,'bold',[100,125,50]);
    document.querySelectorAll('#cvSkillsList .skill-line').forEach(row=>{const skill=(row.innerText||'').toLowerCase();const relevant=mode==='general'||(mode==='hospitality'?/hospitality|customer|service|stock|food|safety|team|leadership|bar|operations/.test(skill):/digital|technology|web|python|network|it|computer|security|software/.test(skill));if(relevant)add(row.innerText.replace(/\s+/g,' · '),9);});
    y+=2;add('EDUCATION & TRAINING',11,'bold',[100,125,50]);
    document.querySelectorAll('#cvEducationList .edu').forEach(row=>add(row.innerText.replace(/\n+/g,' · '),9));
    doc.save(mode==='hospitality'?'Jason-Gillan-Hospitality-CV.pdf':mode==='digital'?'Jason-Gillan-Digital-Technology-CV.pdf':'Jason-Gillan-CV.pdf');
    trackEvent('cv_download');
  }

  document.addEventListener('DOMContentLoaded',()=>{
    loadProfile();
    loadProjects();
    observeSections();
    if(!sessionStorage.getItem('cv_page_view_recorded')){trackEvent('page_view');sessionStorage.setItem('cv_page_view_recorded','1');}
    document.addEventListener('click',event=>{const link=event.target.closest('a');if(!link)return;if(link.matches('[data-project-link],.project-link')){const card=link.closest('.project-card');trackEvent('project_click',card?.dataset.projectSlug?location.pathname+'#project:'+card.dataset.projectSlug:location.pathname);}else if(link.href?.startsWith('mailto:'))trackEvent('contact_click');});
    loadCollection('cv_experience','#cvExperienceList',experienceHTML);
    loadCollection('cv_skills','#cvSkillsList',skillHTML);
    loadCollection('cv_education','#cvEducationList',educationHTML);
    document.getElementById('cvEnquiryForm')?.addEventListener('submit',submitEnquiry);
    document.getElementById('downloadCv')?.addEventListener('click',()=>downloadCv('general'));
    document.getElementById('downloadHospitalityCv')?.addEventListener('click',()=>downloadCv('hospitality'));
    document.getElementById('downloadDigitalCv')?.addEventListener('click',()=>downloadCv('digital'));
  });
})();