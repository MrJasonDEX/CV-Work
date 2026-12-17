/* Shared site interactions: progress, reveal-on-scroll and back-to-top */
(() => {
 const loader=document.querySelector('.site-loader');
 if(loader){
   const dismiss=()=>{loader.classList.add('is-leaving');window.setTimeout(()=>loader.remove(),750);};
   if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) dismiss();
   else {
     const timer=window.setTimeout(dismiss,1550);
     loader.addEventListener('click',()=>{window.clearTimeout(timer);dismiss();},{once:true});
   }
 }
 const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const progress=document.createElement('div'); progress.className='site-progress'; progress.setAttribute('aria-hidden','true'); document.body.appendChild(progress);
 const top=document.createElement('button'); top.className='site-top'; top.type='button'; top.setAttribute('aria-label','Back to top'); top.title='Back to top'; top.textContent='↑'; document.body.appendChild(top);
 let busy=false;
 const update=()=>{const max=document.documentElement.scrollHeight-window.innerHeight;progress.style.transform='scaleX('+(max>0?window.scrollY/max:0)+')';top.classList.toggle('is-visible',window.scrollY>480);busy=false;};
 window.addEventListener('scroll',()=>{if(!busy){busy=true;requestAnimationFrame(update);}},{passive:true}); update();
 top.addEventListener('click',()=>window.scrollTo({top:0,behavior:reduce?'auto':'smooth'}));
 const candidates=document.querySelectorAll('main section, main article, .project-card, .case-study, .timeline-item, .update-card');
 candidates.forEach((el,i)=>{if(!el.hasAttribute('data-reveal'))el.setAttribute('data-reveal',''); if(i<2)el.classList.add('is-revealed');});
 if(!reduce && 'IntersectionObserver' in window){const io=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-revealed');io.unobserve(entry.target);}}),{threshold:.08,rootMargin:'0px 0px -35px 0px'});document.querySelectorAll('[data-reveal]:not(.is-revealed)').forEach(el=>io.observe(el));}
 else document.querySelectorAll('[data-reveal]').forEach(el=>el.classList.add('is-revealed'));



})();