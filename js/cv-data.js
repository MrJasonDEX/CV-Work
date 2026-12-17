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

  async function loadProfile(){
    if(!client)return;
    try{
      const {data,error}=await client.from('cv_profile').select('*').eq('is_published',true).limit(1).maybeSingle();
      if(error)throw error;
      if(!data)return;
      const hero=document.querySelector('.hero-description');
      if(hero)hero.innerHTML='I\'m <strong>'+esc(data.full_name)+'</strong>. '+esc(data.summary);
      const title=document.querySelector('meta[name="description"]');
      if(title)title.content=esc(data.full_name)+' — '+esc(data.headline)+'. '+esc(data.location)+'.';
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

  function downloadCv(){
    if(!window.jspdf?.jsPDF){window.print();return;}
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
    add('HOSPITALITY · OPERATIONS · DIGITAL TECHNOLOGY',9,'bold',[100,125,50]);
    add('Glasgow, Scotland  |  jasongillam6@gmail.com  |  alljason.co.uk',9);
    y+=3;add('PROFILE',11,'bold',[100,125,50]);
    add(document.querySelector('.hero-description')?.innerText||'Hospitality professional with a digital mindset.',10);
    y+=2;add('EXPERIENCE',11,'bold',[100,125,50]);
    document.querySelectorAll('#cvExperienceList .career-row').forEach(row=>{
      add(row.querySelector('h3')?.innerText+' — '+row.querySelector('.career-company')?.innerText,10,'bold');
      add(row.querySelector('.career-date')?.innerText+' | '+(row.querySelector('p')?.innerText||''),9);
    });
    y+=2;add('CAPABILITIES',11,'bold',[100,125,50]);
    document.querySelectorAll('#cvSkillsList .skill-line').forEach(row=>add(row.innerText.replace(/\s+/g,' · '),9));
    y+=2;add('EDUCATION & TRAINING',11,'bold',[100,125,50]);
    document.querySelectorAll('#cvEducationList .edu').forEach(row=>add(row.innerText.replace(/\n+/g,' · '),9));
    doc.save('Jason-Gillan-CV.pdf');
  }

  document.addEventListener('DOMContentLoaded',()=>{
    loadProfile();
    loadCollection('cv_experience','#cvExperienceList',experienceHTML);
    loadCollection('cv_skills','#cvSkillsList',skillHTML);
    loadCollection('cv_education','#cvEducationList',educationHTML);
    document.getElementById('cvEnquiryForm')?.addEventListener('submit',submitEnquiry);
    document.getElementById('downloadCv')?.addEventListener('click',downloadCv);
  });
})();