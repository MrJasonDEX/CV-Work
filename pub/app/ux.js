/* TavernStack workspace interaction layer — presentation only */
(()=>{'use strict';
const body=document.body;if(!body||body.dataset.site!=='app')return;
const params=new URLSearchParams(location.search);if(params.get('signup')==='1')window.addEventListener('load',()=>{if(typeof window.showRegister==='function')window.showRegister()},{once:true});
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const navItems=()=>$$('.nav button[data-page]').filter(b=>!b.hidden);
const icon=(name)=>'<i data-lucide="'+name+'" aria-hidden="true"></i>';
const actions=$('.top .actions');if(actions){const tools=document.createElement('div');tools.className='ts-top-tools';tools.innerHTML='<button class="ts-icon-btn" id="ts-command-open" aria-label="Quick search" title="Quick search (Ctrl+K)">'+icon('search')+'</button><button class="ts-icon-btn" id="ts-collapse" aria-label="Collapse sidebar" title="Collapse sidebar">'+icon('panel-left-close')+'</button>';actions.prepend(tools);$('#ts-collapse').addEventListener('click',()=>{body.classList.toggle('ts-nav-collapsed');try{localStorage.setItem('ts-nav-collapsed',String(body.classList.contains('ts-nav-collapsed')))}catch{}});try{if(localStorage.getItem('ts-nav-collapsed')==='true'&&innerWidth>760)body.classList.add('ts-nav-collapsed')}catch{}}
const names={dashboard:'Dashboard',ai_tools:'AI task centre',inventory:'Inventory',stocktake:'Stocktake',movements:'Stock movements',orders:'Create order',order_history:'Order history',suppliers:'Suppliers',mywork:'My work',rota:'Rota',cashup:'Cash-up',operations:'Operations',handovers:'Handovers',maintenance:'Maintenance',compliance:'Compliance',reports:'Reports',venues:'Venues',people:'People',team:'Team',settings:'Settings',customer_centre:'Customer centre',hub:'Operations hub',finance:'Finance',import:'Import data'};
let palette=null;
function openPalette(){if(!palette){palette=document.createElement('div');palette.className='ts-command-backdrop';palette.hidden=true;palette.innerHTML='<div class="ts-command" role="dialog" aria-modal="true" aria-label="Quick navigation"><input id="ts-command-input" type="search" placeholder="Jump to a page or action…" autocomplete="off"><div class="ts-command-list" id="ts-command-list"></div><div style="padding:10px 16px;border-top:1px solid var(--line);font-size:11px;color:var(--muted)">↑ ↓ to navigate · Enter to open · Esc to close</div></div>';document.body.append(palette);palette.addEventListener('click',e=>{if(e.target===palette)closePalette()});$('#ts-command-input').addEventListener('input',renderCommands);$('#ts-command-input').addEventListener('keydown',e=>{const items=$$('.ts-command-item');let i=items.indexOf(document.activeElement);if(e.key==='ArrowDown'){e.preventDefault();items[Math.min(i+1,items.length-1)]?.focus()}if(e.key==='ArrowUp'){e.preventDefault();items[Math.max(i-1,0)]?.focus()}if(e.key==='Enter'&&items.length===1)items[0].click()})}palette.hidden=false;$('#ts-command-input').value='';renderCommands();setTimeout(()=>$('#ts-command-input').focus(),20)}
function closePalette(){if(palette)palette.hidden=true}
const quickActions=[['stocktake','Start a stocktake','clipboard-check'],['orders','Create a supplier order','shopping-cart'],['operations','Open shift tasks','list-checks'],['maintenance','Report a maintenance issue','wrench'],['handovers','Write a handover','notebook-pen'],['reports','Record or review takings','calculator']];
function renderCommands(){const q=$('#ts-command-input').value.trim().toLowerCase();const pages=navItems().map(b=>({page:b.dataset.page,label:b.innerText.trim()||names[b.dataset.page]||b.dataset.page,kind:'Page'}));const actions=quickActions.map(([page,label,ico])=>({page,label,kind:'Quick action',ico}));const matches=[...actions,...pages].filter(x=>(x.label+' '+x.page).toLowerCase().includes(q));$('#ts-command-list').innerHTML=matches.length?matches.map(x=>'<button class="ts-command-item" data-jump="'+x.page+'"><span>'+icon(x.ico||'arrow-up-right')+' '+x.label+'</span><small>'+x.kind+'</small></button>').join(''):'<div class="ts-command-empty">No matching pages or actions. Try another search.</div>';$('[data-jump]').forEach(b=>b.addEventListener('click',()=>{const target=navItems().find(n=>n.dataset.page===b.dataset.jump);if(target)target.click();closePalette()}));window.lucide?.createIcons?.()}
$('#ts-command-open')?.addEventListener('click',openPalette);
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openPalette()}if(e.key==='Escape')closePalette()});
const appShell=$('#app');if(!appShell)return;const mobile=document.createElement('nav');mobile.className='ts-bottom-nav';mobile.setAttribute('aria-label','Primary mobile navigation');
const mobilePages=[['dashboard','Home','house'],['inventory','Stock','package'],['stocktake','Count','clipboard-check'],['operations','Tasks','list-checks'],['orders','Orders','shopping-cart']];
mobile.innerHTML=mobilePages.map(([page,label,ico])=>'<button type="button" data-mobile-page="'+page+'">'+icon(ico)+'<span>'+label+'</span></button>').join('');appShell.append(mobile);
function syncBottom(){const active=$('.nav button.active')?.dataset.page;$$('[data-mobile-page]').forEach(b=>b.classList.toggle('active',b.dataset.mobilePage===active))}
mobile.addEventListener('click',e=>{const b=e.target.closest('[data-mobile-page]');if(!b)return;const target=navItems().find(n=>n.dataset.page===b.dataset.mobilePage);target?.click();syncBottom()});
const side=$('#side');if(side&&!$('.side-backdrop')){const backdrop=document.createElement('button');backdrop.className='side-backdrop';backdrop.type='button';backdrop.setAttribute('aria-label','Close navigation');side.after(backdrop);backdrop.addEventListener('click',()=>side.classList.remove('open'))}
document.addEventListener('click',e=>{if(e.target.closest('.nav button[data-page]'))setTimeout(syncBottom,0)});new MutationObserver(syncBottom).observe($('.nav')||document.body,{subtree:true,attributes:true,attributeFilter:['class']});syncBottom();

/* Contextual page guidance and keyboard-first navigation */
const pageDescriptions={
 dashboard:'Your venue at a glance — priorities, stock, shifts and trading.',
 ai_tools:'Turn repetitive venue admin into guided, reviewable workflows.',
 inventory:'Find products quickly, understand stock health and make adjustments.',
 stocktake:'Count accurately with a focused, touch-friendly workflow.',
 movements:'Review the history of stock received, used and adjusted.',
 orders:'Build, review and manage supplier orders.',
 suppliers:'Keep supplier details and buying information in one place.',
 import:'Bring existing stock and supplier data into TavernStack.',
 rota:'Plan shifts, manage availability and keep the team informed.',
 operations:'Keep opening, service and closing tasks on track.',
 handovers:'Give the next shift the information they need.',
 maintenance:'Log faults, assign work and track repairs.',
 compliance:'Keep essential checks, evidence and reminders together.',
 reports:'Understand trading performance and review recorded takings.',
 venues:'Manage the venues in your workspace.',
 people:'Review team records, timesheets and workforce information.',
 team:'Manage invitations, access and team roles.'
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
document.addEventListener('keydown',e=>{
 if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||'')){
  e.preventDefault();openPalette();
 }
});

if('serviceWorker'in navigator&&location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('../service-worker.js').catch(()=>{}),{once:true});
window.addEventListener('load',()=>{window.lucide?.createIcons?.();syncBottom()},{once:true});
})();