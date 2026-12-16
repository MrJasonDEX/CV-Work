import { renderPageHeading } from "../../shared/page-heading.js";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const allergens=["celery","cereals containing gluten","crustaceans","eggs","fish","lupin","milk","molluscs","mustard","nuts","peanuts","sesame","soya","sulphur dioxide"];
const roles=["owner","admin","manager"];
const date=v=>v?new Date(v+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}):"No expiry";
export async function renderCompliancePage(root,client,companyId,venue,role,user){
 const canManage=roles.includes(role);
 if(!venue){root.innerHTML=renderPageHeading("Compliance","Keep essential safety and legal records in one place.")+'<div class="compliance-empty">No active venue is assigned to your account.</div>';return;}
 let tab="overview",docs=[],checks=[],temps=[],products=[],recipes=[],notice="";
 const el=s=>root.querySelector(s);
 const feedback=(m,ok=false)=>{notice=m;const n=el("#compliance-feedback");if(n){n.textContent=m;n.className="compliance-feedback"+(ok?" is-success":"");}};
 const badge=(v)=>'<span class="compliance-badge compliance-badge--'+esc(v)+'">'+esc(String(v||"").replaceAll("_"," "))+'</span>';
 const button=(text,action,id)=>'<button type="button" class="compliance-button" data-action="'+action+'" data-id="'+esc(id||"")+'">'+text+'</button>';
 async function load(){
  const q=await Promise.all([
   client.from("compliance_documents").select("*").eq("company_id",companyId).eq("venue_id",venue.id).order("expires_on",{ascending:true,nullsFirst:false}),
   client.from("compliance_checks").select("*").eq("company_id",companyId).eq("venue_id",venue.id).order("checked_at",{ascending:false}).limit(100),
   client.from("temperature_logs").select("*").eq("company_id",companyId).eq("venue_id",venue.id).order("recorded_at",{ascending:false}).limit(100),
   client.from("stock_products").select("id,name,allergens,allergen_notes").eq("company_id",companyId).eq("is_active",true).order("name"),
   client.from("recipes").select("id,name,allergens,allergen_notes,recipe_ingredients(stock_product_id,sub_recipe_id)").eq("company_id",companyId).eq("venue_id",venue.id).eq("is_active",true).order("name")
  ]);
  for(const x of q)if(x.error)throw x.error;
  [docs,checks,temps,products,recipes]=q.map(x=>x.data||[]);
 }
 const section=(name,desc,action="")=>'<div class="compliance-section-head"><div><h2>'+name+'</h2><p>'+desc+'</p></div>'+action+'</div>';
 function overview(){
  const exp=docs.filter(x=>x.expires_on&&new Date(x.expires_on+"T23:59:59")<new Date()&&x.status!=="archived").length;
  const due=docs.filter(x=>x.expires_on&&new Date(x.expires_on+"T23:59:59")<new Date(Date.now()+30*86400000)&&x.status!=="archived").length;
  const failed=checks.filter(x=>x.result==="issue_found").length, out=temps.filter(x=>!x.within_range).length;
  return '<div class="compliance-metrics"><article><span>Documents</span><strong>'+docs.length+'</strong></article><article><span>Expiry / due soon</span><strong>'+due+'</strong></article><article><span>Open issues</span><strong>'+failed+'</strong></article><article><span>Temperature alerts</span><strong>'+out+'</strong></article></div>'+
   section("Needs attention","Keep certificates current and follow up on safety exceptions.",'<button type="button" class="compliance-button" data-action="print-pack">Print audit pack</button>')+
   '<div class="compliance-attention">'+(exp?'<p>'+badge("expired")+' '+exp+' expired document(s) need attention.</p>':"")+(due&&!exp?'<p>'+badge("due_soon")+' '+due+' document(s) expire within 30 days.</p>':"")+(failed?'<p>'+badge("issue_found")+' '+failed+' checks recorded an issue.</p>':"")+(out?'<p>'+badge("out_of_range")+' '+out+' temperature reading(s) outside their recorded limits.</p>':"")+'<p>'+(exp+failed+out===0?"No outstanding exceptions have been recorded. Keep logs up to date for a reliable audit trail.":"Review the relevant records and document corrective actions.")+'</p></div>'+
   section("Recent records","Latest compliance activity.")+
   '<div class="compliance-record-grid">'+docs.slice(0,3).map(x=>record(x.title,x.document_type,date(x.expires_on),badge(x.status))).join("")+checks.slice(0,3).map(x=>record(x.title,x.check_type,date(x.checked_at?.slice(0,10)),badge(x.result))).join("")+'</div>';
 }
 function record(title,meta,when,status){return '<article class="compliance-record"><div><strong>'+esc(title)+'</strong><small>'+esc(meta)+' · '+esc(when)+'</small></div>'+status+'</article>';}
 function documents(){
  return section("Licences, certificates & training","Track premises and personal licences, insurance, safety certificates and staff training.",canManage?button("+ Add document","show","document"):"")+
   '<form id="compliance-document-form" class="compliance-form" hidden><h3>Add a document</h3><label>Record type<select name="document_type">'+[["premises_licence","Premises licence"],["personal_licence","Personal licence"],["food_hygiene","Food hygiene rating"],["insurance","Insurance"],["fire_safety","Fire safety"],["gas_safety","Gas safety"],["electrical_safety","Electrical safety"],["training","Staff training"],["first_aid","First aid"],["food_safety","Food safety certificate"],["risk_assessment","Risk assessment"],["other","Other"]].map(x=>'<option value="'+x[0]+'">'+x[1]+'</option>').join("")+'</select></label><label>Title<input name="title" required maxlength="180"></label><label>Holder / staff member<input name="holder_name"></label><label>Reference number<input name="reference_number"></label><label>Issue date<input name="issued_on" type="date"></label><label>Expiry / renewal date<input name="expires_on" type="date"></label><label>Document URL (optional)<input name="document_url" type="url" placeholder="https://"></label><label class="wide">Notes<textarea name="notes" rows="3"></textarea></label><button class="compliance-button compliance-button--primary">Save document</button></form>'+
   (docs.length?'<div class="compliance-record-list">'+docs.map(x=>record(x.title,(x.holder_name?x.holder_name+" · ":"")+x.document_type,date(x.expires_on),badge(x.expires_on&&new Date(x.expires_on+"T23:59:59")<new Date()?"expired":x.status))+(x.document_url?'<a href="'+esc(x.document_url)+'" target="_blank" rel="noopener">Open</a>':"")+(canManage?button("Archive","archive-doc",x.id):"")).join("")+'</div>':'<div class="compliance-empty">No licences or certificates recorded yet.</div>');
 }
 function checksView(){
  return section("Food safety, cleaning & safety checks","Record routine checks, Challenge 25 incidents and corrective actions.",button("+ Record check","show","check"))+
   '<form id="compliance-check-form" class="compliance-form" hidden><h3>New compliance check</h3><label>Check type<select name="check_type">'+[["food_safety","Food safety"],["cleaning","Cleaning"],["fire_safety","Fire safety"],["health_safety","Health & safety"],["challenge_25","Challenge 25"],["equipment","Equipment"],["audit","Audit"],["other","Other"]].map(x=>'<option value="'+x[0]+'">'+x[1]+'</option>').join("")+'</select></label><label>Check / record title<input name="title" required maxlength="180" placeholder="e.g. Kitchen closing check"></label><label>Result<select name="result"><option value="pass">Passed</option><option value="issue_found">Issue found</option><option value="not_applicable">Not applicable</option></select></label><label>Next due date<input name="next_due_on" type="date"></label><label class="wide">Details<textarea name="details" rows="3"></textarea></label><label class="wide">Corrective action<textarea name="corrective_action" rows="3" placeholder="What was done to resolve any issue?"></textarea></label><button class="compliance-button compliance-button--primary">Save check</button></form>'+
   (checks.length?'<div class="compliance-record-list">'+checks.map(x=>record(x.title,x.check_type,date(x.checked_at?.slice(0,10)),badge(x.result))+(x.details?'<p>'+esc(x.details)+'</p>':"")+(x.corrective_action?'<p><b>Action:</b> '+esc(x.corrective_action)+'</p>':"")).join("")+'</div>':'<div class="compliance-empty">No compliance checks recorded yet.</div>');
 }
 function temperatureView(){
  return section("Temperature monitoring","Log fridges, freezers, cellar and hot-hold temperatures against your own limits.",button("+ Add reading","show","temperature"))+
   '<form id="compliance-temperature-form" class="compliance-form" hidden><h3>Temperature reading</h3><label>Equipment name<input name="equipment_name" required placeholder="e.g. Back bar fridge"></label><label>Equipment type<select name="equipment_type"><option value="fridge">Fridge</option><option value="freezer">Freezer</option><option value="cellar">Cellar</option><option value="hot_hold">Hot hold</option><option value="delivery">Delivery</option><option value="other">Other</option></select></label><label>Temperature (°C)<input name="temperature_c" type="number" step=".1" required></label><label>Minimum limit (°C)<input name="min_temperature_c" type="number" step=".1" placeholder="Optional"></label><label>Maximum limit (°C)<input name="max_temperature_c" type="number" step=".1" placeholder="Optional"></label><label>Recorded at<input name="recorded_at" type="datetime-local"></label><label class="wide">Corrective action if out of range<textarea name="corrective_action" rows="3"></textarea></label><button class="compliance-button compliance-button--primary">Save reading</button></form>'+
   (temps.length?'<div class="compliance-record-list">'+temps.map(x=>record(x.equipment_name,x.equipment_type, new Date(x.recorded_at).toLocaleString("en-GB"),badge(x.within_range?"pass":"out_of_range"))+'<p><b>'+Number(x.temperature_c).toFixed(1)+'°C</b> · limits '+(x.min_temperature_c??"—")+' to '+(x.max_temperature_c??"—")+'°C</p>'+(x.corrective_action?'<p>Action: '+esc(x.corrective_action)+'</p>':"")).join("")+'</div>':'<div class="compliance-empty">No temperature readings yet.</div>');
 }
 function allergensView(){
  const lookup=new Map(products.map(p=>[p.id,p]));
  const rows=recipes.map(r=>{const linked=(r.recipe_ingredients||[]).map(i=>i.stock_product_id?lookup.get(i.stock_product_id)?.allergens||[]:[]).flat();const set=[...new Set([...(r.allergens||[]),...linked])].sort();return{...r,combined:set};});
  return section("Allergen matrix","Derived from each recipe's ingredients and allergen declarations on stock products.",'<button type="button" class="compliance-button" data-action="export-allergens">Export allergen CSV</button>')+
   '<div class="compliance-info">This is an operational aid, not a substitute for checking supplier specifications, cross-contamination risks and the finished dish. Sub-recipes must be checked separately.</div>'+
   '<div class="compliance-record-list">'+(rows.length?rows.map(r=>'<article class="compliance-record allergen-record"><div><strong>'+esc(r.name)+'</strong><small>'+(r.combined.length? r.combined.map(esc).join(", "):"No allergens declared — verify before service")+'</small></div>'+(canManage?button("Edit declared allergens","edit-allergens",r.id):"")+'</article>').join(""):'<div class="compliance-empty">Add menu recipes to build your allergen matrix.</div>')+'</div>'+
   (canManage?'<form id="compliance-allergen-form" class="compliance-form" hidden><h3>Set recipe allergen declaration</h3><input type="hidden" name="recipe_id"><div class="compliance-allergen-grid">'+allergens.map(a=>'<label><input type="checkbox" name="allergens" value="'+esc(a)+'"> '+esc(a)+'</label>').join("")+'</div><label class="wide">Additional notes<textarea name="allergen_notes" rows="2"></textarea></label><button class="compliance-button compliance-button--primary">Save declaration</button></form><h3 class="compliance-subheading">Stock product allergen sources</h3><div class="compliance-record-list">'+products.map(p=>'<article class="compliance-record"><div><strong>'+esc(p.name)+'</strong><small>'+((p.allergens||[]).map(esc).join(", ")||"No allergens declared")+'</small></div>'+button("Edit","edit-product-allergens",p.id)+'</article>').join("")+'</div><form id="compliance-product-allergen-form" class="compliance-form" hidden><h3>Stock product allergen source</h3><input type="hidden" name="product_id"><div class="compliance-allergen-grid">'+allergens.map(a=>'<label><input type="checkbox" name="allergens" value="'+esc(a)+'"> '+esc(a)+'</label>').join("")+'</div><label class="wide">Supplier / cross-contamination notes<textarea name="allergen_notes" rows="2"></textarea></label><button class="compliance-button compliance-button--primary">Save source</button></form>':"");
 }
 function fsaView(){
  return section("Food Standards Agency rating lookup","Search the official free FHRS / Scottish FHIS data. Ratings are supplied by the Food Standards Agency and may not reflect a recent visit.",'<a class="compliance-button" href="https://ratings.food.gov.uk/" target="_blank" rel="noopener">Open official ratings site</a>')+
   '<form id="compliance-fsa-form" class="compliance-form"><h3>Find a food hygiene record</h3><label>Business name<input name="name" required placeholder="Venue or business name"></label><label>Postcode / town / address<input name="address" placeholder="e.g. Glasgow"></label><button class="compliance-button compliance-button--primary">Search FSA records</button></form><div id="compliance-fsa-results" class="compliance-record-list"></div>';
 }
 function draw(){
  const tabs=[["overview","Overview"],["documents","Licences & training"],["checks","Safety checks"],["temperatures","Temperatures"],["allergens","Allergens"],["fsa","FSA rating lookup"]];
  root.innerHTML=renderPageHeading("Compliance","Keep licences, food safety and essential venue records organised.")+
   '<div class="compliance-feedback" id="compliance-feedback" role="status" aria-live="polite">'+esc(notice)+'</div><nav class="compliance-tabs" aria-label="Compliance sections">'+tabs.map(([k,t])=>'<button type="button" data-tab="'+k+'" class="'+(tab===k?"is-active":"")+'">'+t+'</button>').join("")+'</nav><section class="compliance-panel">'+({overview,documents,checks:checksView,temperatures:temperatureView,allergens:allergensView,fsa:fsaView}[tab]())+'</section>';
 }
 async function insert(table,payload){const {error}=await client.from(table).insert({...payload,company_id:companyId,venue_id:venue.id});if(error)throw error;await load();draw();feedback("Record saved.",true);}
 async function update(table,id,payload){const {error}=await client.from(table).update(payload).eq("id",id).eq("company_id",companyId).eq("venue_id",venue.id);if(error)throw error;await load();draw();feedback("Record updated.",true);}
 root.addEventListener("click",async e=>{
  const t=e.target.closest("[data-tab]");if(t){tab=t.dataset.tab;draw();return;}
  const b=e.target.closest("[data-action]");if(!b)return;
  try{
   if(b.dataset.action==="show"){const form=el("#compliance-"+b.dataset.id+"-form");if(form){form.hidden=!form.hidden;form.scrollIntoView({behavior:"smooth",block:"center"});}return;}
   if(b.dataset.action==="archive-doc"){if(!confirm("Archive this compliance document?"))return;await update("compliance_documents",b.dataset.id,{status:"archived",updated_by:user.id,updated_at:new Date().toISOString()});return;}
   if(b.dataset.action==="edit-allergens"||b.dataset.action==="edit-product-allergens"){
    const isProduct=b.dataset.action==="edit-product-allergens",row=(isProduct?products:recipes).find(x=>x.id===b.dataset.id),form=el(isProduct?"#compliance-product-allergen-form":"#compliance-allergen-form");
    form.hidden=false;form.scrollIntoView({behavior:"smooth",block:"center"});form.elements[isProduct?"product_id":"recipe_id"].value=row.id;form.querySelectorAll('[name="allergens"]').forEach(c=>c.checked=(row.allergens||[]).includes(c.value));form.elements.allergen_notes.value=row.allergen_notes||"";return;
   }
   if(b.dataset.action==="export-allergens"){
    const lines=[["Menu item","Allergens","Notes"],...recipes.map(r=>{const linked=(r.recipe_ingredients||[]).map(i=>products.find(p=>p.id===i.stock_product_id)?.allergens||[]).flat();return[r.name,[...new Set([...(r.allergens||[]),...linked])].join("; "),r.allergen_notes||""];})];
    const csv=lines.map(row=>row.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(",")).join("\r\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="tavernstack-allergen-matrix.csv";a.click();URL.revokeObjectURL(url);return;
   }
  }catch(err){feedback(err.message||"Could not update record.");}
 });
 const bind=(id,handler)=>root.addEventListener("submit",async e=>{if(e.target.id!==id)return;e.preventDefault();const f=e.target,fd=new FormData(f);try{await handler(fd);f.reset();}catch(err){feedback(err.message||"Could not save record.");}});

 root.addEventListener("submit",async e=>{
  if(e.target.id!=="compliance-fsa-form")return;
  e.preventDefault();const fd=new FormData(e.target),name=String(fd.get("name")||"").trim(),address=String(fd.get("address")||"").trim(),box=el("#compliance-fsa-results");
  if(!name){feedback("Enter a business name.");return;}
  box.innerHTML='<div class="compliance-empty">Searching the official FSA service…</div>';
  try{
   const params=new URLSearchParams({name,pageNumber:"1",pageSize:"20"});
   if(address)params.set("address",address);
   const response=await fetch("https://api.ratings.food.gov.uk/Establishments?"+params.toString(),{headers:{"x-api-version":"2","Accept":"application/json"}});
   if(!response.ok)throw new Error("The FSA service returned "+response.status+". Try again shortly.");
   const result=await response.json(),rows=result.establishments||result.Establishments||[];
   box.innerHTML=rows.length?rows.map(x=>{const rating=x.RatingValue||x.Rating||"Not published";const name=x.BusinessName||"Business";const addr=[x.AddressLine1,x.AddressLine2,x.AddressLine3,x.AddressLine4,x.PostCode].filter(Boolean).join(", ");const ratingDate=x.RatingDate||"";return '<article class="compliance-record"><div><strong>'+esc(name)+'</strong><small>'+esc(addr)+'</small><small>Rating / status: '+esc(rating)+' · '+esc(ratingDate)+'</small></div><a href="https://ratings.food.gov.uk/" target="_blank" rel="noopener">FSA source</a></article>';}).join(""):'<div class="compliance-empty">No matching published records found. Check the spelling or address, or use the official ratings site.</div>';
  }catch(err){box.innerHTML='<div class="compliance-empty compliance-error">'+esc(err.message||"Could not contact the FSA service.")+'</div>';}
 });
 root.addEventListener("click",e=>{if(e.target.closest('[data-action="print-pack"]'))window.print();});
 bind("compliance-document-form",async fd=>{const url=String(fd.get("document_url")||"").trim();if(url&&!/^https?:\/\//i.test(url))throw new Error("Enter a valid HTTPS or HTTP document link.");await insert("compliance_documents",{document_type:fd.get("document_type"),title:fd.get("title"),holder_name:fd.get("holder_name")||null,reference_number:fd.get("reference_number")||null,issued_on:fd.get("issued_on")||null,expires_on:fd.get("expires_on")||null,document_url:url||null,notes:fd.get("notes")||null,created_by:user.id});});
 bind("compliance-check-form",async fd=>insert("compliance_checks",{check_type:fd.get("check_type"),title:fd.get("title"),result:fd.get("result"),details:fd.get("details")||null,corrective_action:fd.get("corrective_action")||null,next_due_on:fd.get("next_due_on")||null,completed_by:user.id}));
 bind("compliance-temperature-form",async fd=>{const temp=Number(fd.get("temperature_c")),min=fd.get("min_temperature_c")===""?null:Number(fd.get("min_temperature_c")),max=fd.get("max_temperature_c")===""?null:Number(fd.get("max_temperature_c"));if(min!==null&&max!==null&&min>max)throw new Error("Minimum temperature must be below maximum.");if(((min!==null&&temp<min)||(max!==null&&temp>max))&&!String(fd.get("corrective_action")||"").trim())throw new Error("Record the corrective action for an out-of-range reading.");await insert("temperature_logs",{equipment_name:fd.get("equipment_name"),equipment_type:fd.get("equipment_type"),temperature_c:temp,min_temperature_c:min,max_temperature_c:max,recorded_at:fd.get("recorded_at")?new Date(fd.get("recorded_at")).toISOString():new Date().toISOString(),corrective_action:fd.get("corrective_action")||null,recorded_by:user.id});});
 bind("compliance-allergen-form",async fd=>{const {error}=await client.from("recipes").update({allergens:fd.getAll("allergens"),allergen_notes:fd.get("allergen_notes")||null}).eq("id",fd.get("recipe_id")).eq("company_id",companyId).eq("venue_id",venue.id);if(error)throw error;await load();draw();feedback("Recipe declaration saved.",true);});
 bind("compliance-product-allergen-form",async fd=>{const {error}=await client.from("stock_products").update({allergens:fd.getAll("allergens"),allergen_notes:fd.get("allergen_notes")||null}).eq("id",fd.get("product_id")).eq("company_id",companyId);if(error)throw error;await load();draw();feedback("Stock product source saved.",true);});
 try{await load();draw();}catch(err){root.innerHTML=renderPageHeading("Compliance","Venue safety and legal records.")+'<div class="compliance-empty compliance-error">Could not load compliance records: '+esc(err.message)+'</div>';}
}
