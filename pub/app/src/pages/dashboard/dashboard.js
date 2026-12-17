import { renderPageHeading } from "../../shared/page-heading.js";

const steps = [
  {key:"venue",icon:"bi-buildings",title:"Add your venue",body:"Complete your venue details and opening setup.",href:"#/workspace",tour:"Add and manage your venue details."},
  {key:"stock",icon:"bi-box-seam",title:"Add your stock",body:"Import a list or choose from the UK pub catalogue.",href:"#/stock",tour:"Import products, use the starter catalogue or scan barcodes."},
  {key:"team",icon:"bi-people",title:"Invite your team",body:"Give each person the correct access for their role.",href:"#/team",tour:"Invite managers and staff to the right venues."},
  {key:"stocktake",icon:"bi-clipboard-check",title:"Complete your first stocktake",body:"Count what is physically in the venue.",href:"#/stock",tour:"Start a stocktake and record your physical quantities."}
];

export function renderDashboard(container,client,companyId,venue,company,role="staff",user=null) {
  container.innerHTML=renderPageHeading(role==="staff"?"Your shift today":role==="owner"||role==="admin"?"Your business at a glance":"Needs attention today","A calm, practical workspace for running the pub.")+
    '<section class="welcome-panel"><span class="welcome-tag">WELCOME TO TAVERNSTACK</span><h2>Your pub. One organised place.</h2><p>Bring stock, people and daily operations together. Start with the essentials and build your workspace around the way your venue actually runs.</p><button class="welcome-tour-button" type="button" id="start-guided-tour"><i class="bi bi-compass"></i> Take the quick tour</button></section>'+
    '<section class="content-section" aria-labelledby="attention-title"><div class="content-section__heading"><h2 id="attention-title">What needs attention today</h2><span>Live venue checks</span></div><div class="attention-grid" id="dashboard-attention"><article class="attention-card attention-card--skeleton"><span></span><strong></strong><small></small></article><article class="attention-card attention-card--skeleton"><span></span><strong></strong><small></small></article><article class="attention-card attention-card--skeleton"><span></span><strong></strong><small></small></article></div><div id="dashboard-attention-error" class="dashboard-query-error" role="status" aria-live="polite"></div></section>'+
    '<section class="content-section"><div class="content-section__heading"><h2>Quick actions</h2><span>One tap to get moving</span></div><div class="dashboard-quick-actions"><a href="#/stock"><i class="bi bi-clipboard2-check"></i><span>Start stocktake</span></a><a href="#/stock"><i class="bi bi-cart-plus"></i><span>Create order</span></a><a href="#/invoices-waste"><i class="bi bi-trash3"></i><span>Log waste</span></a><a href="#/operations"><i class="bi bi-journal-plus"></i><span>Add handover note</span></a></div></section>'+
    '<section class="content-section" aria-labelledby="setup-title"><div class="content-section__heading"><h2 id="setup-title">Your getting-started checklist</h2><span id="setup-progress-label">Checking your setup…</span></div><div class="setup-progress"><div><span id="setup-progress-text">0 of 4 complete</span><strong id="setup-progress-percent">0%</strong></div><progress id="setup-progress-bar" max="4" value="0"></progress></div><div class="row g-3" id="setup-checklist">'+steps.map((step,index)=>'<div class="col-12 col-sm-6 col-xl-3"><article class="setup-card" data-tour="setup-'+step.key+'"><div class="setup-card__icon"><i class="bi '+step.icon+'"></i></div><h3><span class="text-secondary me-1">0'+(index+1)+'</span> '+step.title+'</h3><p>'+step.body+'</p><a href="'+step.href+'">Get started <i class="bi bi-arrow-right"></i></a><span class="setup-step-status" data-setup-status="'+step.key+'">Checking…</span></article></div>').join("")+'</div></section>'+
    (company?.lifecycle_status==="trial"&&venue?'<section class="content-section"><div class="demo-data-panel"><div><strong>Explore with sample pub data</strong><p>Load clearly marked sample products and stock levels, then remove them in one click when you are ready.</p></div><div id="demo-data-actions"><button type="button" class="stock-button stock-button--light" id="demo-data-load">Load demo data</button></div></div></section>':'')+
    '<section class="content-section"><div class="content-section__heading"><h2>Menu margin alerts</h2><span>Live costing</span></div><a class="dashboard-margin-card" href="#/recipes"><span><i class="bi bi-graph-up-arrow"></i> Recipes with new ingredient price alerts</span><strong id="dashboard-margin-alerts">Checking…</strong><small>Open Menu & costing to review affected menu items <i class="bi bi-arrow-right"></i></small></a></section>'+
    '<section class="content-section"><div class="content-section__heading"><h2>Cellar & line cleaning</h2><span>Live venue checks</span></div><a class="dashboard-cellar-card" href="#/cellar"><span><i class="bi bi-thermometer-half"></i> Active kegs</span><strong id="dashboard-active-kegs">Checking…</strong><span><i class="bi bi-droplet-half"></i> Overdue line cleans</span><strong id="dashboard-overdue-cleaning">Checking…</strong><small>Open the cellar tracker <i class="bi bi-arrow-right"></i></small></a></section>'+
    '<section class="content-section"><div class="content-section__heading"><h2>Designed around the shift</h2><span>Core areas</span></div><div class="row g-3"><div class="col-12 col-md-4"><article class="module-card"><h3><i class="bi bi-box-seam me-2"></i>Stock & purchasing</h3><p>Know what you have, what is moving and what needs ordered.</p></article></div><div class="col-12 col-md-4"><article class="module-card"><h3><i class="bi bi-people me-2"></i>People & shifts</h3><p>Keep your team, availability, rotas and approvals connected.</p></article></div><div class="col-12 col-md-4"><article class="module-card"><h3><i class="bi bi-clipboard-check me-2"></i>Operations & standards</h3><p>Make handovers, checks and maintenance part of the daily rhythm.</p></article></div></div></section>';
  async function loadChecklist(){
    const now=new Date(),today=now.toISOString().slice(0,10);
    const [products,members,stocktakes,marginAlerts,activeKegs,overdueCleaning,stockLevels,deliveries,overdueTasks,dueKegs]=await Promise.all([
      client.from("stock_products").select("id",{count:"exact",head:true}).eq("company_id",companyId).eq("is_active",true),
      client.from("company_memberships").select("user_id",{count:"exact",head:true}).eq("company_id",companyId).eq("status","active"),
      venue?client.from("stocktakes").select("id",{count:"exact",head:true}).eq("company_id",companyId).eq("venue_id",venue.id).eq("status","completed"):Promise.resolve({count:0,error:null}),
      venue?client.from("recipe_cost_alerts").select("id",{count:"exact",head:true}).eq("company_id",companyId).eq("venue_id",venue.id).eq("status","new"):Promise.resolve({count:0,error:null}),
      venue?client.from("keg_sessions").select("id",{count:"exact",head:true}).eq("company_id",companyId).eq("venue_id",venue.id).eq("status","active"):Promise.resolve({count:0,error:null}),
      venue?client.from("line_cleaning_schedules").select("id",{count:"exact",head:true}).eq("company_id",companyId).eq("venue_id",venue.id).eq("is_active",true).lt("next_due_at",now.toISOString()):Promise.resolve({count:0,error:null}),
      venue?client.from("venue_stock").select("quantity,reorder_level,stock_products(name,unit)").eq("company_id",companyId).eq("venue_id",venue.id).limit(500):Promise.resolve({data:[],error:null}),
      venue?client.from("purchase_orders").select("id,reference,status,expected_delivery_date,suppliers(name)").eq("company_id",companyId).eq("venue_id",venue.id).lte("expected_delivery_date",today).order("expected_delivery_date").limit(30):Promise.resolve({data:[],error:null}),
      venue?client.from("operational_tasks").select("id,title,due_at,status,priority").eq("company_id",companyId).eq("venue_id",venue.id).neq("status","completed").lte("due_at",now.toISOString()).order("due_at").limit(30):Promise.resolve({data:[],error:null}),
      venue?client.from("keg_sessions").select("id,expected_change_at,status").eq("company_id",companyId).eq("venue_id",venue.id).eq("status","active").lte("expected_change_at",now.toISOString()).limit(20):Promise.resolve({data:[],error:null})
    ]);
    const checks=[products,members,stocktakes,marginAlerts,activeKegs,overdueCleaning,stockLevels,deliveries,overdueTasks,dueKegs];
    const hasQueryErrors=checks.some(result=>result?.error);
    const marginNode=container.querySelector("#dashboard-margin-alerts");if(marginNode)marginNode.textContent=marginAlerts.error?"—":(marginAlerts.count||0);
    const kegNode=container.querySelector("#dashboard-active-kegs");if(kegNode)kegNode.textContent=activeKegs.error?"—":(activeKegs.count||0);
    const cleanNode=container.querySelector("#dashboard-overdue-cleaning");if(cleanNode)cleanNode.textContent=overdueCleaning.error?"—":(overdueCleaning.count||0);
    const attentionHost=container.querySelector("#dashboard-attention"),attentionError=container.querySelector("#dashboard-attention-error");
    const failed=[stockLevels,deliveries,overdueTasks,dueKegs,marginAlerts,overdueCleaning].filter(x=>x?.error);
    if(attentionHost){
      if(failed.length){
        attentionHost.innerHTML='<article class="attention-card"><i class="bi bi-cloud-exclamation"></i><strong>Some live checks are unavailable</strong><small>We will not show an unchecked area as clear.</small></article>';
        if(attentionError)attentionError.innerHTML='<span>Could not refresh all attention items.</span> <button type="button" id="dashboard-retry">Try again</button>';
        attentionError?.querySelector("#dashboard-retry")?.addEventListener("click",()=>{attentionHost.innerHTML='<article class="attention-card attention-card--skeleton"><span></span><strong></strong><small></small></article>';attentionError.textContent="Refreshing…";loadChecklist().catch(error=>{attentionError.textContent="Refresh failed: "+error.message;});});
      } else {
        const low=(stockLevels.data||[]).filter(x=>Number(x.quantity)<=Number(x.reorder_level));
        const due=(deliveries.data||[]).filter(x=>!["received","cancelled","draft"].includes(String(x.status).toLowerCase()));
        const tasks=overdueTasks.data||[],kegs=dueKegs.data||[];
        const items=[
          {icon:"bi-box-seam",label:"Low stock",count:low.length,detail:low.slice(0,2).map(x=>x.stock_products?.name).filter(Boolean).join(", "),href:"#/stock"},
          {icon:"bi-truck",label:"Deliveries due",count:due.length,detail:due.slice(0,2).map(x=>x.reference||x.suppliers?.name||"Purchase order").join(", "),href:"#/stock"},
          {icon:"bi-check2-square",label:"Overdue tasks",count:tasks.length,detail:tasks.slice(0,2).map(x=>x.title).join(", "),href:"#/operations"},
          {icon:"bi-graph-up-arrow",label:"Margin alerts",count:marginAlerts.count||0,detail:"Ingredient cost changes to review",href:"#/recipes"},
          {icon:"bi-droplet-half",label:"Line cleans overdue",count:overdueCleaning.count||0,detail:"Cleaning schedules past their due time",href:"#/cellar"},
          {icon:"bi-beer",label:"Kegs due to change",count:kegs.length,detail:"Kegs past their expected change time",href:"#/cellar"}
        ];
        attentionHost.innerHTML=items.map(item=>'<a class="attention-card" href="'+item.href+'"><span class="attention-card__icon"><i class="bi '+item.icon+'"></i></span><span class="attention-card__body"><small>'+item.label+'</small><strong>'+item.count+'</strong><em>'+(item.count?item.detail||"Open to review":"All clear")+'</em></span><i class="bi bi-arrow-up-right attention-card__arrow"></i></a>').join("");
        if(attentionError)attentionError.textContent="";
      }
    }
    const status={venue:!!venue,stock:!products.error&&(products.count||0)>0,team:!members.error&&(members.count||0)>1,stocktake:!stocktakes.error&&(stocktakes.count||0)>0};
    let done=0;
    for(const step of steps){const complete=status[step.key];if(complete)done++;const node=container.querySelector('[data-setup-status="'+step.key+'"]');if(node){node.textContent=complete?"Complete":(hasQueryErrors?"Could not verify":"Not started");node.classList.toggle("is-complete",complete);node.closest(".setup-card").classList.toggle("is-complete",complete);}}
    const label=container.querySelector("#setup-progress-label"),text=container.querySelector("#setup-progress-text"),percent=container.querySelector("#setup-progress-percent"),bar=container.querySelector("#setup-progress-bar");
    if(label)label.textContent=hasQueryErrors?"Some setup details couldn't be checked":(done===4?"Workspace ready":done+" of 4 complete");if(text)text.textContent=done+" of 4 complete";if(percent)percent.textContent=Math.round(done/4*100)+"%";if(bar)bar.value=done;
  }
  loadChecklist().catch(error=>{const label=container.querySelector("#setup-progress-label");if(label)label.textContent="Checklist temporarily unavailable";console.error(error);});
  container.querySelector("#start-guided-tour")?.addEventListener("click",()=>{
    if(!window.driver?.js?.driver){const label=container.querySelector("#setup-progress-label");if(label)label.textContent="Guided tour unavailable. Use the checklist below.";return;}
    const tour=window.driver.js.driver({showProgress:true,allowClose:true,steps:[{element:".welcome-panel",popover:{title:"Welcome to TavernStack",description:"Your pub management workspace starts here."}},...steps.map(step=>({element:'[data-tour="setup-'+step.key+'"]',popover:{title:step.title,description:step.tour,side:"bottom"}}))]});
    tour.drive();
  });
  const demoActions=container.querySelector("#demo-data-actions");
  container.querySelector("#demo-data-load")?.addEventListener("click",async()=>{
    const button=container.querySelector("#demo-data-load");button.disabled=true;button.textContent="Loading sample data…";
    const {data:existing,error:existingError}=await client.from("stock_products").select("id").eq("company_id",companyId).like("sku","TS-DEMO-%").eq("is_active",true).limit(1);
    if(existingError){button.disabled=false;button.textContent="Load demo data";button.title=existingError.message;return;}
    if(existing?.length){demoActions.innerHTML='<button type="button" class="stock-button stock-button--light" id="demo-data-remove">Remove demo data</button>';wireRemoveDemo();return;}
    const {data:supplier,error:supplierError}=await client.from("suppliers").insert({company_id:companyId,name:"TavernStack Sample Supplier",account_number:"TS-DEMO",ordering_method:"email",delivery_days:["Monday","Thursday"],minimum_order_value:100}).select("id").single();
    if(supplierError){button.disabled=false;button.textContent="Load demo data";button.title=supplierError.message;return;}
    const samples=[["Tennents Lager 50L","Lager","keg",3,2,92.5],["Belhaven Best 50L","Ale","keg",1,2,88],["Guinness Draught 50L","Stout","keg",2,1,104],["Smirnoff Red Label 70cl","Vodka","bottle",7,4,15.25],["Gordons London Dry Gin 70cl","Gin","bottle",2,3,13.8],["Coca-Cola 24 x 330ml","Soft drinks","case",4,3,12.5],["Schweppes Slimline Tonic 24 x 200ml","Mixers","case",1,2,10.2],["Ready Salted Crisps 32 x 25g","Snacks","case",2,2,14.4]];
    const {data:products,error:productError}=await client.from("stock_products").insert(samples.map((p,i)=>({company_id:companyId,name:p[0],category:p[1],unit:p[2],sku:"TS-DEMO-"+(i+1),supplier_name:"TavernStack Sample Supplier",cost_price_ex_vat:p[5]}))).select("id");
    if(productError){await client.from("suppliers").delete().eq("id",supplier.id);button.disabled=false;button.textContent="Load demo data";button.title=productError.message;return;}
    const stockRows=products.map((p,i)=>({company_id:companyId,venue_id:venue.id,product_id:p.id,quantity:samples[i][3],reorder_level:samples[i][4]}));
    const {error:stockError}=await client.from("venue_stock").insert(stockRows);
    if(stockError){button.disabled=false;button.textContent="Load demo data";button.title="Products added but sample stock could not be set: "+stockError.message;return;}
    demoActions.innerHTML='<button type="button" class="stock-button stock-button--light" id="demo-data-remove">Remove demo data</button>';wireRemoveDemo();
  });
  function wireRemoveDemo(){
    container.querySelector("#demo-data-remove")?.addEventListener("click",async()=>{
      if(!confirm("Remove the TavernStack sample products, stock levels and sample supplier?"))return;
      const button=container.querySelector("#demo-data-remove");button.disabled=true;button.textContent="Removing…";
      const {data:demoProducts,error}=await client.from("stock_products").select("id").eq("company_id",companyId).like("sku","TS-DEMO-%");
      if(error){button.disabled=false;button.textContent="Remove demo data";button.title=error.message;return;}
      const ids=(demoProducts||[]).map(p=>p.id);
      if(ids.length){const levels=await client.from("venue_stock").delete().eq("company_id",companyId).eq("venue_id",venue.id).in("product_id",ids);if(levels.error){button.disabled=false;button.textContent="Remove demo data";button.title=levels.error.message;return;}
        const archived=await client.from("stock_products").update({is_active:false}).eq("company_id",companyId).in("id",ids);if(archived.error){button.disabled=false;button.textContent="Remove demo data";button.title=archived.error.message;return;}}
      const supplier=await client.from("suppliers").update({is_active:false}).eq("company_id",companyId).eq("account_number","TS-DEMO");if(supplier.error){button.disabled=false;button.textContent="Remove demo data";button.title=supplier.error.message;return;}
      demoActions.innerHTML='<button type="button" class="stock-button stock-button--light" id="demo-data-load">Load demo data</button>';
      container.querySelector("#demo-data-load")?.addEventListener("click",()=>location.reload());
      await loadChecklist();
    });
  }
}
