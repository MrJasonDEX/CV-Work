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

 // Quick navigation palette (Ctrl/Cmd + K)
 const destinations=[
  {title:'Home',detail:'Return to the AllJason homepage',url:'./',icon:'⌂',keys:'home start'},
  {title:'Portfolio & CV',detail:'Experience, skills and career history',url:'portfolio.html',icon:'✳',keys:'portfolio cv experience skills'},
  {title:'Selected work',detail:'Projects, experiments and digital products',url:'work.html',icon:'↗',keys:'work projects products'},
  {title:'Development log',detail:'Updates and things being built',url:'updates.html',icon:'◷',keys:'updates changelog progress'},
  {title:'Privacy & cookies',detail:'How this website handles information',url:'privacy.html',icon:'◇',keys:'privacy cookies policy'}
 ];
 const trigger=document.createElement('button');trigger.type='button';trigger.className='site-command-trigger';trigger.innerHTML='<span aria-hidden="true">⌕</span><span>Quick find</span><kbd>Ctrl K</kbd>';trigger.setAttribute('aria-label','Open quick navigation');
 const backdrop=document.createElement('div');backdrop.className='site-command-backdrop';backdrop.innerHTML='<section class="site-command-dialog" role="dialog" aria-modal="true" aria-label="Quick navigation"><div class="site-command-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="Where would you like to go?" aria-label="Search pages" autocomplete="off"></div><div class="site-command-list" role="listbox" aria-label="Pages"></div><div class="site-command-footer"><span>↑ ↓ to navigate · Enter to open</span><span><kbd>Esc</kbd> to close</span></div></section>';
 document.body.append(trigger,backdrop);
 const search=backdrop.querySelector('input'),list=backdrop.querySelector('.site-command-list');
 let active=0,visible=destinations.slice(),returnFocus=null;
 const render=()=>{list.replaceChildren();if(!visible.length){const empty=document.createElement('div');empty.className='site-command-empty';empty.textContent='No matching pages. Try another search.';list.append(empty);return;}
  visible.forEach((item,i)=>{const button=document.createElement('button');button.type='button';button.className='site-command-item';button.setAttribute('role','option');button.setAttribute('aria-selected',String(i===active));button.innerHTML='<span class="site-command-icon" aria-hidden="true"></span><span class="site-command-copy"><strong></strong><small></small></span><span class="site-command-enter">↵</span>';button.querySelector('.site-command-icon').textContent=item.icon;button.querySelector('strong').textContent=item.title;button.querySelector('small').textContent=item.detail;button.addEventListener('click',()=>{window.location.href=item.url;});list.append(button);});
 };
 const filter=()=>{const q=search.value.trim().toLowerCase();visible=destinations.filter(x=>(x.title+' '+x.detail+' '+x.keys).toLowerCase().includes(q));active=0;render();};
 const close=()=>{backdrop.classList.remove('is-open');trigger.setAttribute('aria-expanded','false');if(returnFocus)returnFocus.focus();};
 const open=()=>{returnFocus=document.activeElement;backdrop.classList.add('is-open');trigger.setAttribute('aria-expanded','true');search.value='';filter();search.focus();};
 trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded','false');trigger.addEventListener('click',open);
 search.addEventListener('input',filter);
 search.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();active=Math.min(active+1,visible.length-1);render();}else if(e.key==='ArrowUp'){e.preventDefault();active=Math.max(0,active-1);render();}else if(e.key==='Enter'&&visible[active]){window.location.href=visible[active].url;}});
 backdrop.addEventListener('click',e=>{if(e.target===backdrop)close();});
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();backdrop.classList.contains('is-open')?close():open();}else if(e.key==='Escape'&&backdrop.classList.contains('is-open'))close();});
 render();

})();