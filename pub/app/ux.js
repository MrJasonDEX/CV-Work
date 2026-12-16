/* TavernStack workspace interaction layer — presentation only */
(()=>{'use strict';
const body=document.body;if(!body||body.dataset.site!=='app')return;
const params=new URLSearchParams(location.search);if(params.get('signup')==='1')window.addEventListener('load',()=>{if(typeof window.showRegister==='function')window.showRegister()},{once:true});
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const navItems=()=>$$('.nav button[data-page]').filter(b=>!b.hidden);
const icon=(name)=>'<i data-lucide="'+name+'" aria-hidden="true"></i>';
const actions=$('.top .actions');if(actions){const tools=document.createElement('div');tools.className='ts-top-tools';tools.innerHTML='<button class="ts-icon-btn" id="ts-command-open" aria-label="Quick search" aria-keyshortcuts="Control+K Meta+K /" title="Quick search (Ctrl+K)">'+icon('search')+'</button><button class="ts-icon-btn" id="ts-collapse" aria-label="Collapse sidebar" title="Collapse sidebar">'+icon('panel-left-close')+'</button>';actions.prepend(tools);const collapse=$('#ts-collapse');function syncCollapse(){const isCollapsed=body.classList.contains('ts-nav-collapsed');collapse.setAttribute('aria-label',isCollapsed?'Expand sidebar':'Collapse sidebar');collapse.title=isCollapsed?'Expand sidebar':'Collapse sidebar';collapse.innerHTML=icon(isCollapsed?'panel-left-open':'panel-left-close');window.lucide?.createIcons?.()}collapse.addEventListener('click',()=>{body.classList.toggle('ts-nav-collapsed');try{localStorage.setItem('ts-nav-collapsed',String(body.classList.contains('ts-nav-collapsed')))}catch{}syncCollapse()});try{if(localStorage.getItem('ts-nav-collapsed')==='true'&&innerWidth>760)body.classList.add('ts-nav-collapsed')}catch{}window.addEventListener('resize',()=>{if(innerWidth<=760&&body.classList.contains('ts-nav-collapsed')){body.classList.remove('ts-nav-collapsed');syncCollapse()}});syncCollapse()}
const names={dashboard:'Dashboard', 'platform-enquiries':'Enquiries & feedback',ai_tools:'AI task centre',inventory:'Inventory',stocktake:'Stocktake',movements:'Stock movements',orders:'Create order',order_history:'Order history',suppliers:'Suppliers',mywork:'My work',rota:'Rota',cashup:'Cash-up',operations:'Operations',handovers:'Handovers',maintenance:'Maintenance',compliance:'Compliance',reports:'Reports',venues:'Venues',people:'People',team:'Team',settings:'Settings',customer_centre:'Customer centre',hub:'Operations hub',finance:'Finance',import:'Import data'};
let palette=null,lastPaletteTrigger=null;
function openPalette(){
 if(!palette){
  palette=document.createElement('div');palette.className='ts-command-backdrop';palette.hidden=true;
  palette.innerHTML='<div class="ts-command" role="dialog" aria-modal="true" aria-label="Quick navigation"><div class="ts-command-heading"><span>QUICK NAVIGATION</span><kbd>ESC</kbd></div><input id="ts-command-input" type="search" placeholder="Search pages and common actions…" autocomplete="off" aria-label="Search pages and actions"><div class="ts-command-list" id="ts-command-list" role="listbox"></div><div class="ts-command-foot"><span>↑ ↓ Navigate</span><span>↵ Open</span><span>ESC Close</span></div></div>';
  document.body.append(palette);
  palette.addEventListener('click',e=>{if(e.target===palette)closePalette()});
  $('#ts-command-input').addEventListener('input',renderCommands);
  $('#ts-command-input').addEventListener('keydown',e=>{if(e.key==='Enter'&&$('.ts-command-item').length===1){e.preventDefault();$('.ts-command-item')[0].click()}});
  palette.addEventListener('keydown',e=>{
   const items=$('.ts-command-item');const index=items.indexOf(document.activeElement);
   if(e.key==='ArrowDown'&&items.length){e.preventDefault();items[index<0?0:Math.min(index+1,items.length-1)].focus()}
   if(e.key==='ArrowUp'&&items.length){e.preventDefault();items[index<0?items.length-1:Math.max(index-1,0)].focus()}
   if(e.key==='Tab'&&e.shiftKey&&document.activeElement===$('#ts-command-input')){e.preventDefault();(items[items.length-1]||$('#ts-command-input')).focus()}
   if(e.key==='Tab'&&!e.shiftKey&&document.activeElement===items[items.length-1]){e.preventDefault();$('#ts-command-input').focus()}
  });
 }
 lastPaletteTrigger=document.activeElement;palette.hidden=false;$('#ts-command-input').value='';renderCommands();requestAnimationFrame(()=>$('#ts-command-input').focus());
}
function closePalette(){if(palette&&!palette.hidden){palette.hidden=true;if(lastPaletteTrigger?.isConnected)lastPaletteTrigger.focus()}}
const quickActions=[['stocktake','Start a stocktake','clipboard-check'],['orders','Create a supplier order','shopping-cart'],['operations','Open shift tasks','list-checks'],['maintenance','Report a maintenance issue','wrench'],['handovers','Write a handover','notebook-pen'],['reports','Review takings and reports','chart-no-axes-combined']];
function renderCommands(){
 const q=$('#ts-command-input').value.trim().toLowerCase();
 const pages=navItems().map(b=>({page:b.dataset.page,label:b.innerText.trim()||names[b.dataset.page]||b.dataset.page,kind:'Page'}));
 const actions=quickActions.filter(([page])=>navItems().some(n=>n.dataset.page===page)).map(([page,label,ico])=>({page,label,kind:'Quick action',ico}));
 const matches=[...actions,...pages].filter(x=>(x.label+' '+x.page+' '+x.kind).toLowerCase().includes(q));
 $('#ts-command-list').innerHTML=matches.length?matches.map((x,i)=>'<button type="button" role="option" aria-selected="false" class="ts-command-item" data-jump="'+x.page+'"><span class="ts-command-label">'+icon(x.ico||'arrow-up-right')+x.label+'</span><small>'+x.kind+'</small></button>').join(''):'<div class="ts-command-empty">No matching pages or actions. Try a different word.</div>';
 $$('.ts-command-item').forEach(b=>b.addEventListener('click',()=>{const target=navItems().find(n=>n.dataset.page===b.dataset.jump);if(target){target.click();closePalette();if(innerWidth<=760)$('#side')?.classList.remove('open')}}));
 window.lucide?.createIcons?.();
}const appShell=$('#app');if(!appShell)return;const mobile=document.createElement('nav');mobile.className='ts-bottom-nav';mobile.setAttribute('aria-label','Primary mobile navigation');
const mobilePages=[['dashboard','Home','house'],['inventory','Stock','package'],['stocktake','Count','clipboard-check'],['operations','Tasks','list-checks'],['orders','Orders','shopping-cart']];
mobile.innerHTML=mobilePages.map(([page,label,ico])=>'<button type="button" data-mobile-page="'+page+'">'+icon(ico)+'<span>'+label+'</span></button>').join('');appShell.append(mobile);
function syncBottom(){const active=$('.nav button.active')?.dataset.page;$$('[data-mobile-page]').forEach(b=>b.classList.toggle('active',b.dataset.mobilePage===active))}
mobile.addEventListener('click',e=>{const b=e.target.closest('[data-mobile-page]');if(!b)return;const target=navItems().find(n=>n.dataset.page===b.dataset.mobilePage);target?.click();syncBottom()});
const side=$('#side');if(side&&!$('.side-backdrop')){const backdrop=document.createElement('button');backdrop.className='side-backdrop';backdrop.type='button';backdrop.setAttribute('aria-label','Close navigation');side.after(backdrop);backdrop.addEventListener('click',()=>side.classList.remove('open'))}
document.addEventListener('click',e=>{if(e.target.closest('.nav button[data-page]'))setTimeout(syncBottom,0)});new MutationObserver(syncBottom).observe($('.nav')||document.body,{subtree:true,attributes:true,attributeFilter:['class']});syncBottom();

/* Contextual page guidance and keyboard-first navigation */
const pageDescriptions={
 'platform-enquiries':'Review homepage enquiries, contact prospective customers and record private follow-up notes.',dashboard:'Your venue at a glance — priorities, stock, shifts and trading.',ai_tools:'Turn repetitive venue admin into guided, reviewable workflows.',inventory:'Find products quickly, understand stock health and make adjustments.',stocktake:'Count accurately with a focused, touch-friendly workflow.',movements:'Review stock received, usage, transfers and adjustments.',orders:'Build, review and send supplier orders with fewer mistakes.',order_history:'Track previous orders, delivery progress and order details.',suppliers:'Keep supplier contacts and buying information organised.',import:'Bring existing stock and supplier data into TavernStack.',mywork:'See the work assigned to you, what is due and what needs attention.',rota:'Plan shifts, manage availability and keep the team informed.',cashup:'Record shift cash-up clearly and reconcile the figures.',operations:'Keep opening, service and closing tasks on track.',handovers:'Give the next shift a clear, useful operational handover.',maintenance:'Log faults, assign work and track repairs through to completion.',compliance:'Keep essential checks, evidence and reminders together.',reports:'Understand trading performance and review recorded takings.',venues:'Manage venue details and workspace locations.',people:'Review team records, timesheets and workforce information.',team:'Manage invitations, access and team roles.',settings:'Control workspace preferences and operating defaults.',customer_centre:'Review customer activity and service information.',hub:'See operational priorities and cross-workspace activity.',finance:'Review costs, margins and financial performance.'
};
const header=$('.top');const title=$('#pageTitle');
if(header&&title&&!$('#ts-page-context')){
 const context=document.createElement('div');context.id='ts-page-context';context.className='ts-page-context';context.setAttribute('aria-live','polite');title.insertAdjacentElement('afterend',context);
}
function updatePageContext(){
 const active=$('.nav button.active');const key=active?.dataset.page||'dashboard';
 const context=$('#ts-page-context');if(context)context.textContent=pageDescriptions[key]||'Manage this part of your venue workspace.';
 const heading=title?.textContent?.trim()||'TavernStack';if(header)header.setAttribute('aria-label',heading+' page controls');
 navItems().forEach(b=>{if(b===active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
}
const nav=$('.nav');if(nav){nav.addEventListener('click',e=>{if(e.target.closest('button[data-page]'))requestAnimationFrame(updatePageContext)});new MutationObserver(updatePageContext).observe(nav,{subtree:true,attributes:true,attributeFilter:['class']});}
updatePageContext();
/* Five clear destinations: keep every underlying page and permission intact. */
function organiseNavigation(){
 if(!nav||nav.dataset.organised==='true')return;
 const groups=[
  {id:'home',label:'Home',hint:'Your venue at a glance',icon:'house',pages:['dashboard','hub']},
  {id:'stock',label:'Stock',hint:'Products, counts and buying',icon:'package',pages:['ai_tools','inventory','stocktake','movements','orders','order_history','suppliers','import']},
  {id:'team',label:'Team',hint:'People, shifts and access',icon:'users',pages:['mywork','rota','people','team']},
  {id:'operations',label:'Operations',hint:'Run today’s service',icon:'clipboard-check',pages:['cashup','operations','handovers','maintenance','compliance']},
  {id:'business',label:'Business',hint:'Performance and workspace',icon:'chart-no-axes-combined',pages:['reports','venues','customer_centre','finance','settings','platform-enquiries']}
 ];
 const buttons=[...nav.querySelectorAll('button[data-page]')];
 buttons.filter(b=>b.dataset.page==='suppliers').forEach(b=>b.hidden=true);
 const labels=new Map(groups.map(g=>[g.id,[]]));
 const assigned=new Set();
 groups.forEach(g=>buttons.forEach(b=>{if(g.pages.includes(b.dataset.page)){labels.get(g.id).push(b);assigned.add(b)}}));
 buttons.filter(b=>!assigned.has(b)).forEach(b=>labels.get('business').push(b));
 nav.replaceChildren();
 groups.forEach((g,index)=>{
  const items=labels.get(g.id);if(!items.length)return;
  const section=document.createElement('section');section.className='ts-nav-group';section.dataset.group=g.id;
  const head=document.createElement('button');head.type='button';head.className='ts-nav-group-toggle';head.setAttribute('aria-expanded',index===0?'true':'false');
  head.innerHTML='<span class="ts-nav-bubble">'+icon(g.icon)+'</span><span class="ts-nav-group-copy"><strong>'+g.label+'</strong><small>'+g.hint+'</small></span><span class="ts-nav-chevron" aria-hidden="true">'+icon('chevron-down')+'</span>';
  const list=document.createElement('div');list.className='ts-nav-group-items';list.id='ts-nav-'+g.id;head.setAttribute('aria-controls',list.id);
  items.forEach(b=>{const oldLabel=b.innerText.trim();b.classList.add('ts-nav-link');b.setAttribute('data-nav-label',oldLabel);list.append(b)});
  const hasActive=items.some(b=>b.classList.contains('active'));
  if(index===0||hasActive){section.classList.add('is-open');head.setAttribute('aria-expanded','true')}
  head.addEventListener('click',()=>{
   const willOpen=!section.classList.contains('is-open');
   nav.querySelectorAll('.ts-nav-group').forEach(s=>{s.classList.remove('is-open');s.querySelector('.ts-nav-group-toggle')?.setAttribute('aria-expanded','false')});
   if(willOpen){section.classList.add('is-open');head.setAttribute('aria-expanded','true')}
  });
  section.append(head,list);nav.append(section);
 });
 nav.dataset.organised='true';
 nav.querySelectorAll('.ts-nav-group-toggle').forEach(b=>b.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();b.closest('.ts-nav-group')?.querySelector('.ts-nav-link')?.focus()}}));
}
organiseNavigation();
/* Platform-owner links are injected after authentication; fold them into Business. */
const navObserver=new MutationObserver(()=>{
 const business=nav.querySelector('[data-group="business"] .ts-nav-group-items');
 if(!business)return;
 const loose=[...nav.querySelectorAll('button[data-page]:not(.ts-nav-link)')];
 loose.forEach(b=>{b.classList.add('ts-nav-link');b.setAttribute('data-nav-label',b.textContent.trim());business.append(b)});
 nav.querySelectorAll(':scope > div.nav-label').forEach(x=>x.remove());
 nav.querySelectorAll(':scope > section').forEach(section=>{if(!section.querySelector('button[data-page]'))section.remove()});
});
navObserver.observe(nav,{childList:true,subtree:true});
const navSearch=$('#navSearch');
if(navSearch)navSearch.addEventListener('input',()=>{
 const q=navSearch.value.trim();
 nav.querySelectorAll('.ts-nav-group').forEach(group=>{
  const has=[...group.querySelectorAll('.ts-nav-link')].some(b=>!b.hidden);
  group.hidden=!!q&&!has;
  if(q&&has){group.classList.add('is-open');group.querySelector('.ts-nav-group-toggle')?.setAttribute('aria-expanded','true')}
  if(!q){group.hidden=false;const active=group.querySelector('.ts-nav-link.active');group.classList.toggle('is-open',!!active||group.dataset.group==='home');group.querySelector('.ts-nav-group-toggle')?.setAttribute('aria-expanded',String(!!active||group.dataset.group==='home'))}
 });
});

document.addEventListener('keydown',e=>{
 if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||'')){
  e.preventDefault();openPalette();
 }
});

if('serviceWorker'in navigator&&location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('../service-worker.js').catch(()=>{}),{once:true});
window.addEventListener('load',()=>{window.lucide?.createIcons?.();syncBottom()},{once:true});
})();