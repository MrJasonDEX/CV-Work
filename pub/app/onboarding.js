window.tsRenderSetupChecklist=async function(){
 if(!['owner','manager','admin'].includes(role))return;
 const [membersRes,takesRes]=await Promise.all([
  db.from('workspace_members').select('user_id,role').eq('workspace_id',workspace),
  db.from('stocktakes').select('id,status,completed_at').eq('workspace_id',workspace)
 ]);
 if(membersRes.error||takesRes.error)return '<div class="card setup-checklist"><strong>Getting started</strong><p class="small muted">We could not load your setup progress. Refresh the workspace to try again.</p></div>';
 const steps=[
  {label:'Add your venue',detail:'Your first pub or bar is ready.',done:(venues||[]).length>0,page:'venues',action:'Manage venues'},
  {label:'Add your stock',detail:'Build the product list for your bar and cellar.',done:(products||[]).length>0,page:'inventory',action:'Add stock'},
  {label:'Invite your team',detail:'Give managers and staff their own access.',done:(membersRes.data||[]).some(x=>x.role!=='owner'),page:'team',action:'Invite staff'},
  {label:'Complete your first stocktake',detail:'Record the stock you actually have on hand.',done:(takesRes.data||[]).some(x=>x.completed_at||['completed','complete','closed'].includes(String(x.status).toLowerCase())),page:'stocktake',action:'Start stocktake'}
 ];
 const done=steps.filter(x=>x.done).length,complete=done===steps.length;
 const html='<section class="card setup-checklist"><div class="setup-checklist-head"><div><div class="eyebrow">YOUR FIRST FOUR STEPS</div><h2>Get your venue up and running</h2><p class="small muted">A quick setup guide. You can come back to these steps at any time.</p></div><div class="setup-progress-count">'+done+' / 4</div></div><div class="progress"><span style="width:'+(done/4*100)+'%"></span></div><div class="setup-steps">'+steps.map(x=>'<div class="setup-step '+(x.done?'is-done':'')+'"><span class="setup-step-icon">'+(x.done?'✓':'○')+'</span><div class="setup-step-copy"><strong>'+x.label+'</strong><small>'+x.detail+'</small></div><div class="setup-step-action">'+(x.done?'<span class="pill green">✓ Complete</span>':'<button class="soft" onclick="go(\''+x.page+'\')">'+x.action+'</button>')+'</div></div>').join('')+'</div>'+(complete?'<div class="setup-complete-note">✓ Setup complete — your venue is ready to run on TavernStack.</div>':'')+'</section>';
 const welcome=document.querySelector('#content .welcome-panel');
 if(welcome){const host=document.createElement('div');host.innerHTML=html;welcome.after(host.firstElementChild)}
 if(complete)window.tsMaybeConfetti?.();
};
window.tsMaybeConfetti=function(){
 const key='tavernstack_setup_complete_'+workspace;if(window._tsConfettiShown)return;window._tsConfettiShown=true;try{if(localStorage.getItem(key))return;localStorage.setItem(key,'1')}catch(e){}
 const colours=['var(--ts-purple-400)','var(--ts-purple-500)','var(--ts-purple-600)','var(--ts-purple-700)','var(--ts-purple-300)'];
 for(let i=0;i<34;i++){const piece=document.createElement('span');piece.className='ts-confetti-piece';piece.style.left=(Math.random()*100)+'vw';piece.style.background=colours[i%colours.length];piece.style.animationDelay=(Math.random()*.35)+'s';piece.style.animationDuration=(1.4+Math.random()*.8)+'s';piece.style.transform='rotate('+(Math.random()*360)+'deg)';document.body.appendChild(piece);setTimeout(()=>piece.remove(),2600)}
 toast('Setup complete — you’re ready to go!');
};
