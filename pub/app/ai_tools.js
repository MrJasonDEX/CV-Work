/* TavernStack specialist AI task tools. No chatbot. */
let tsAiTask=null,tsAiResult=null,tsAiAttachment=null;
const TS_AI_TASKS=[
["stock_import","Smart Stock Import","Stock & purchasing","Organise complete stock notes, locations, quantities and catalogue matches."],
["order_import","Smart Order Builder","Stock & purchasing","Organise rough supplier order notes."],
["catalogue_import","Product Catalogue Import","Stock & purchasing","Map pasted product catalogues and CSV rows."],
["invoice_reader","Invoice & Delivery Reader","Stock & purchasing","Extract supplier invoice and delivery details."],
["rota_import","Smart Rota Import","People","Turn copied rota notes into structured shifts."],
["document_reader","Compliance Document Reader","Compliance","Extract document dates, actions and renewal details."],
["incident_structuring","Incident Report Structuring","Operations","Structure factual incident notes."],
["maintenance_classification","Maintenance Request Organiser","Operations","Classify staff fault descriptions."],
["announcement_writer","Staff Announcement Writer","People","Turn rough notes into staff announcements."],
["event_copy","Event & Promotion Writer","Marketing","Prepare event descriptions and promotional copy."],
["feedback_classifier","Customer Feedback Classifier","Marketing","Group customer feedback into themes."],
["report_summary","Management Report Writer","Business","Explain supplied business figures."],
["checklist_generator","Checklist Generator","Operations","Turn a process into an editable checklist."]
];
function tsAiPage(){const visibleTasks=manager()?TS_AI_TASKS:TS_AI_TASKS.filter(t=>["incident_structuring","maintenance_classification"].includes(t[0]));let h='<div class="card" style="margin-bottom:16px;background:linear-gradient(120deg,#fff,#f5f1ff)"><div class="eyebrow">TAVERNSTACK INTELLIGENCE</div><h2 style="font-size:22px;margin:8px 0">AI that gets jobs done.</h2><p class="muted">No chatbot. Choose a task, provide notes, review the result and approve any operational change. AI never changes stock or sends orders automatically.</p></div>';const groups=[...new Set(visibleTasks.map(t=>t[2]))];groups.forEach(g=>{h+='<div class="section"><h2>'+esc(g)+'</h2></div><div class="grid two">';visibleTasks.filter(t=>t[2]===g).forEach(t=>{h+='<button class="card" style="text-align:left;min-height:100px" onclick="tsAiOpen(\''+t[0]+'\')"><strong>'+esc(t[1])+'</strong><p class="small muted">'+esc(t[3])+'</p><span class="text-action">Open tool →</span></button>'});h+='</div>'});return h+'<div class="notice">Requires a provider API key in Supabase Edge Function secrets. Source text is sent to the provider for the selected task. Usage metadata is recorded; source text is not stored.</div>'}
function tsAiOpen(task){tsAiTask=task;tsAiResult=null;tsAiAttachment=null;const t=TS_AI_TASKS.find(x=>x[0]===task);$("content").innerHTML='<button class="soft" onclick="go(\'ai_tools\')">← All specialist tools</button><div class="section"><div><div class="eyebrow">SPECIALIST AI TASK</div><h2>'+esc(t[1])+'</h2><p class="muted">'+esc(t[3])+'</p></div></div><div class="grid two"><div class="card"><label>Paste your notes or document text</label><textarea id="tsAiInput" rows="16" maxlength="30000" placeholder="Paste the full notes here. Keep your own headings, shorthand and quantities..."></textarea><div class="small muted" id="tsAiChars">0 / 30,000 characters</div><label>Or load a text / CSV file</label><input type="file" accept=".txt,.csv,.md,.log,.pdf,image/png,image/jpeg,image/webp" onchange="tsAiLoadFile(event)"><p class="small muted">TXT and CSV work with either provider. Images work with OpenAI or Gemini; PDF reading requires Gemini. Export spreadsheets as CSV.</p><button class="primary" style="width:100%" id="tsAiRun" onclick="tsAiProcess()">✦ Process with AI</button><p class="small muted" id="tsAiStatus"></p></div><div class="card"><h2>Review result</h2><div id="tsAiOutput" class="empty">Nothing is saved automatically.</div></div></div>';$("tsAiInput").addEventListener("input",()=>$("tsAiChars").textContent=$("tsAiInput").value.length+" / 30,000 characters")}
async function tsAiLoadFile(e){
 const f=e.target.files&&e.target.files[0];if(!f)return;
 if(f.size>4500000)return toast("Please use a file smaller than 4.5 MB");
 const textFile=/\.(txt|csv|md|log)$/i.test(f.name)||f.type==="text/plain"||f.type==="text/csv";
 if(textFile){tsAiAttachment=null;$("tsAiInput").value=await f.text();$("tsAiInput").dispatchEvent(new Event("input"));return}
 if(f.type!=="application/pdf"&&!["image/png","image/jpeg","image/webp"].includes(f.type))return toast("Supported files: TXT, CSV, PDF, PNG, JPG and WEBP");
 const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error("File could not be read"));reader.readAsDataURL(f)});
 tsAiAttachment={mime_type:f.type,data_base64:String(dataUrl).split(",")[1],name:f.name};
 $("tsAiInput").value="Please extract and organise the information in the attached file: "+f.name;
 $("tsAiInput").dispatchEvent(new Event("input"));
}
async function tsAiProcess(){const source=$("tsAiInput").value.trim();if(!source&&!tsAiAttachment)return toast("Paste notes or attach a file first");if(source.length>30000)return toast("Maximum 30,000 characters");const b=$("tsAiRun");b.disabled=true;b.textContent="Processing…";$("tsAiStatus").textContent="Processing securely…";$("tsAiOutput").textContent="Preparing structured result…";try{const r=await db.functions.invoke("tavernstack-ai",{body:{task:tsAiTask,text:source,file:tsAiAttachment,workspace_id:workspace,venue_id:venue&&venue.id||null}});if(r.error)throw new Error(r.error.message);if(r.data&&r.data.error)throw new Error(r.data.error);tsAiResult=r.data.result||r.data;if(tsAiTask==="stock_import")tsAiRenderStock();else tsAiRenderGeneric();$("tsAiStatus").textContent="Ready for review."}catch(e){$("tsAiOutput").innerHTML='<div class="notice error">'+esc(e.message||"Processing failed")+'</div><p class="small muted">Check the provider key in Supabase Edge Function secrets.</p>';$("tsAiStatus").textContent="Could not process."}finally{b.disabled=false;b.textContent="✦ Process with AI"}}
function tsAiRenderStock(){const items=Array.isArray(tsAiResult.items)?tsAiResult.items:[];items.forEach(x=>{if(!products.some(p=>p.id===x.matched_product_id))x.matched_product_id="";if(typeof x.include==="undefined")x.include=x.quantity!==null&&x.quantity!==undefined;if(typeof x.original_matched_product_id==="undefined")x.original_matched_product_id=x.matched_product_id||""});const locs=[...new Set(items.map(x=>x.location||"Unassigned"))];let h='<div class="notice">'+esc(tsAiResult.summary||"Review product matches and quantities. Decimals are preserved.")+'</div><div class="row"><strong>'+items.length+' lines</strong><span class="pill amber">'+items.filter(x=>!x.matched_product_id||x.quantity===null||x.needs_review).length+' need review</span></div>';locs.forEach(loc=>{h+='<h3 style="font-size:13px;margin:16px 0 8px">'+esc(loc)+'</h3><div class="table-wrap"><table style="min-width:550px"><thead><tr><th>Use</th><th>Original note</th><th>Product match</th><th>Qty</th></tr></thead><tbody>';items.forEach((x,i)=>{if((x.location||"Unassigned")!==loc)return;h+='<tr><td><input type="checkbox" style="width:18px" '+(x.include?'checked':'')+' onchange="tsAiSet('+i+',\'include\',this.checked)"></td><td><strong>'+esc(x.raw_text||x.product_name)+'</strong><div class="small muted">'+esc([x.section,x.category,x.review_reason].filter(Boolean).join(" · "))+'</div></td><td><select onchange="tsAiSet('+i+',\'matched_product_id\',this.value)"><option value="">Select product…</option>'+products.map(p=>'<option value="'+p.id+'" '+(x.matched_product_id===p.id?'selected':'')+'>'+esc(p.name)+'</option>').join("")+'</select>'+tsAiAliasCheckbox(i,x,"stock_import")+'</td><td><input type="number" min="0" step="any" style="width:90px" value="'+(x.quantity===null?"":x.quantity)+'" onchange="tsAiSet('+i+',\'quantity\',this.value)"><small class="muted">'+esc(x.unit||"unit")+'</small><input style="width:120px;margin-top:4px" value="'+esc(x.location||"")+'" placeholder="Location" onchange="tsAiSet('+i+',\'location\',this.value)"></td></tr>'});h+='</tbody></table></div>'});h+='<div class="notice">The current ledger stores venue totals. Location quantities are combined by product, with the original location breakdown retained on the stocktake line. Untick rows to exclude them.</div><button onclick="tsAiCopy()">Copy organised list</button> <button class="primary" onclick="tsAiSaveStocktake()">Approve & complete stocktake</button>';$("tsAiOutput").innerHTML=h}
function tsAiSet(i,k,v){const x=tsAiResult.items[i];if(k==="quantity")x.quantity=v===""?null:Number(v);else x[k]=v;if(k==="matched_product_id"&&v){x.needs_review=false;if(v!==x.original_matched_product_id)x.remember_alias=true}tsAiRenderStock()}
function tsAiCopy(){let v=tsAiTask==="stock_import"?(tsAiResult.items||[]).filter(x=>x.include!==false).map(x=>(x.location||"")+" | "+(x.product_name||x.raw_text)+" | "+(x.quantity===null?"":x.quantity)+" "+(x.unit||"")).join("\n"):JSON.stringify(tsAiResult,null,2);if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(v).then(()=>toast("Copied")).catch(()=>toast("Copy unavailable"))}
async function tsAiSaveStocktake(){if(!manager())return toast("Manager access required");const rows=(tsAiResult.items||[]).filter(x=>x.include!==false);if(!rows.length)return toast("Select stock lines");if(rows.some(x=>!x.matched_product_id||!products.some(p=>p.id===x.matched_product_id)||x.quantity===null||!Number.isFinite(Number(x.quantity))||Number(x.quantity)<0))return toast("Match each included product and enter a valid quantity, or untick it");const grouped=new Map();rows.forEach(x=>{const p=products.find(z=>z.id===x.matched_product_id);if(!grouped.has(p.id))grouped.set(p.id,{p,quantities:[],locations:[]});const g=grouped.get(p.id);g.quantities.push(String(x.quantity));g.locations.push({location:x.location||"Unassigned",quantity:Number(x.quantity),unit:x.unit||p.stock_unit||"unit",source:x.raw_text||x.product_name||p.name})});const head=await db.from("stocktakes").insert({workspace_id:workspace,venue_id:venue&&venue.id||null,reference:"AI-ST-"+Date.now(),started_by:user.id,notes:"TavernStack Smart Stock Import. "+rows.length+" source lines."}).select().single();if(head.error)return toast(head.error.message);const lines=[...grouped.values()].map(g=>({workspace_id:workspace,stocktake_id:head.data.id,product_id:g.p.id,expected_quantity:qty(g.p.id),counted_quantity:tsAiDecimalSum(g.quantities),unit_cost:g.p.unit_cost||0,location_breakdown:g.locations}));const ins=await db.from("stocktake_lines").insert(lines);if(ins.error)return toast("Stocktake draft created; lines failed: "+ins.error.message);const done=await db.rpc("complete_stocktake",{p_stocktake_id:head.data.id});if(done.error)return toast("Stocktake saved; completion failed: "+done.error.message);await tsAiSaveAliases(rows);await refresh();toast("Stocktake approved and completed");go("stocktake")}
function tsAiRenderGeneric(){const r=tsAiResult||{},records=Array.isArray(r.records)?r.records:[];let h='<div class="notice">'+esc(r.summary||r.description||"Structured result ready for review.")+'</div>';if(r.warnings&&r.warnings.length)h+='<div class="notice error"><strong>Review</strong><ul>'+r.warnings.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul></div>';if(records.length){const keys=[...new Set(records.flatMap(x=>Object.keys(x||{})))].slice(0,8);h+='<div class="table-wrap"><table><thead><tr>'+keys.map(k=>'<th>'+esc(k.replace(/_/g," "))+'</th>').join("")+'</tr></thead><tbody>'+records.map(row=>'<tr>'+keys.map(k=>'<td>'+esc(typeof row[k]==="object"?JSON.stringify(row[k]):row[k]||"—")+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>'}else h+='<pre style="white-space:pre-wrap;overflow-wrap:anywhere;background:#f8f7fb;padding:12px;border-radius:10px;font-size:12px">'+esc(JSON.stringify(r,null,2))+'</pre>';h+='<button onclick="tsAiCopy()">Copy result</button><p class="small muted">Draft only. No operational records have been changed or messages sent.</p>';$("tsAiOutput").innerHTML=h}
const tsAiOriginalRender=render;render=function(){if(page==="ai_tools"){$("pageTitle").textContent="Smart tools";$("content").innerHTML=tsAiPage();return}tsAiOriginalRender()};
const tsAiOriginalStocktake=stocktake;stocktake=function(){return tsAiOriginalStocktake().replace('<div class="toolbar">','<div class="toolbar"><button class="soft" onclick="go(\'ai_tools\');tsAiOpen(\'stock_import\')">✦ Smart Stock Import</button>')};
const tsAiOriginalInventory=inventory;inventory=function(){return tsAiOriginalInventory().replace('<div class="toolbar">','<div class="toolbar"><button class="soft" onclick="go(\'ai_tools\');tsAiOpen(\'catalogue_import\')">✦ AI Catalogue Import</button>')};

/* Approved downstream workflows for catalogue and order imports. */
const tsAiBaseGeneric=tsAiRenderGeneric;
tsAiRenderGeneric=function(){if(tsAiTask==="catalogue_import"){tsAiRenderCatalogue();return}if(tsAiTask==="order_import"){tsAiRenderOrder();return}tsAiBaseGeneric()};
function tsAiRenderCatalogue(){
 const rows=Array.isArray(tsAiResult.records)?tsAiResult.records:[];
 rows.forEach(x=>{const duplicate=products.some(p=>p.name.trim().toLowerCase()===String(x.name||"").trim().toLowerCase());if(typeof x.include==="undefined")x.include=!!x.name&&!duplicate});
 let h='<div class="notice">'+esc(tsAiResult.summary||"Review proposed products. Existing catalogue matches are excluded by default.")+'</div><div class="row"><strong>'+rows.length+' proposed products</strong><span class="pill amber">'+rows.filter(x=>!x.name||!x.include).length+' excluded or duplicated</span></div><div class="table-wrap"><table style="min-width:650px"><thead><tr><th>Use</th><th>Product</th><th>Category</th><th>Unit / pack</th><th>Cost</th></tr></thead><tbody>';
 rows.forEach((x,i)=>{h+='<tr><td><input type="checkbox" style="width:18px" '+(x.include?'checked':'')+' onchange="tsAiCatalogueSet('+i+',\'include\',this.checked)"></td><td><strong>'+esc(x.name||"Missing name")+'</strong>'+(products.some(p=>p.name.trim().toLowerCase()===String(x.name||"").trim().toLowerCase())?'<div class="pill amber">Already in catalogue</div>':"")+'</td><td>'+esc(x.category||"—")+'</td><td>'+esc(x.stock_unit||"unit")+' · '+esc(x.pack_size||"—")+'</td><td>'+esc(x.unit_cost===null||x.unit_cost===undefined?"Not supplied":String(x.unit_cost))+'</td></tr>'});
 h+='</tbody></table></div><div class="notice">Products will be added to this workspace catalogue only after manager approval. Missing prices remain unset at the product default; review them afterwards.</div><button onclick="tsAiCopy()">Copy result</button> <button class="primary" onclick="tsAiSaveCatalogue()">Approve & add products</button>';$("tsAiOutput").innerHTML=h;
}
function tsAiCatalogueSet(i,k,v){tsAiResult.records[i][k]=v;tsAiRenderCatalogue()}
async function tsAiSaveCatalogue(){
 if(!manager())return toast("Manager access required");
 const rows=(tsAiResult.records||[]).filter(x=>x.include);if(!rows.length)return toast("Select products to add");
 const names=new Set(products.map(p=>p.name.trim().toLowerCase()));
 for(const x of rows){const key=String(x.name||"").trim().toLowerCase();if(!key||names.has(key))return toast("Remove missing or duplicate product names before importing");names.add(key)}
 const payload=rows.map(x=>({workspace_id:workspace,name:String(x.name).trim(),category:x.category||null,stock_unit:x.stock_unit||"unit",pack_size:x.pack_size||null,unit_cost:x.unit_cost===null||x.unit_cost===undefined?0:Number(x.unit_cost)||0,sale_price:x.sale_price===null||x.sale_price===undefined?0:Number(x.sale_price)||0,reorder_level:Number(x.reorder_level)||0,par_level:0,sku:x.sku||null,barcode:x.barcode||null,active:true,supplier_id:(suppliers.find(s=>String(s.name).toLowerCase()===String(x.supplier||"").toLowerCase())||{}).id||null}));
 const ins=await db.from("products").insert(payload);if(ins.error)return toast(ins.error.message);await refresh();toast(rows.length+" products added to catalogue");go("inventory");
}
function tsAiRenderOrder(){
 const rows=Array.isArray(tsAiResult.items)?tsAiResult.items:[];rows.forEach(x=>{if(!products.some(p=>p.id===x.matched_product_id))x.matched_product_id="";x.include=x.quantity!==null&&x.quantity!==undefined});
 let h='<div class="notice">'+esc(tsAiResult.summary||"Review products and quantities before creating a draft order.")+'</div><label>Supplier</label><select id="tsAiSupplier"><option value="">Choose supplier…</option>'+suppliers.map(s=>'<option value="'+s.id+'">'+esc(s.name)+'</option>').join("")+'</select><label>Expected delivery</label><input id="tsAiExpected" type="date"><div class="table-wrap" style="margin-top:12px"><table style="min-width:560px"><thead><tr><th>Use</th><th>Original note</th><th>Product</th><th>Quantity</th></tr></thead><tbody>';
 rows.forEach((x,i)=>{h+='<tr><td><input type="checkbox" style="width:18px" '+(x.include?'checked':'')+' onchange="tsAiOrderSet('+i+',\'include\',this.checked)"></td><td>'+esc(x.raw_text||x.product_name||"Unrecognised")+'</td><td><select onchange="tsAiOrderSet('+i+',\'matched_product_id\',this.value)"><option value="">Choose product…</option>'+products.map(p=>'<option value="'+p.id+'" '+(x.matched_product_id===p.id?'selected':'')+'>'+esc(p.name)+'</option>').join("")+'</select>'+tsAiAliasCheckbox(i,x,"order_import")+'</td><td><input type="number" min="0" step="any" style="width:100px" value="'+(x.quantity===null?"":x.quantity)+'" onchange="tsAiOrderSet('+i+',\'quantity\',this.value)"><small class="muted">'+esc(x.unit||"unit")+'</small></td></tr>'});
 h+='</tbody></table></div><label>Order notes</label><textarea id="tsAiOrderNotes" rows="3"></textarea><div class="notice">This creates a draft in Supplier Orders. It will not be sent to a supplier.</div><button onclick="tsAiCopy()">Copy list</button> <button class="primary" onclick="tsAiSaveOrder()">Approve & save draft order</button>';$("tsAiOutput").innerHTML=h;
}
function tsAiOrderSet(i,k,v){const x=tsAiResult.items[i];if(k==="quantity")x.quantity=v===""?null:Number(v);else x[k]=v;if(k==="matched_product_id"&&v&&v!==x.original_matched_product_id)x.remember_alias=true;tsAiRenderOrder()}
async function tsAiSaveOrder(){
 if(!manager())return toast("Manager access required");const rows=(tsAiResult.items||[]).filter(x=>x.include!==false);if(!rows.length)return toast("Select order lines");
 if(!rows.every(x=>x.matched_product_id&&products.some(p=>p.id===x.matched_product_id)&&x.quantity!==null&&Number.isFinite(Number(x.quantity))&&Number(x.quantity)>0))return toast("Match each included product and enter a quantity, or untick the row");
 const supplierId=$("tsAiSupplier").value;if(!supplierId)return toast("Choose a supplier");
 const estimatedSubtotal=rows.reduce((sum,x)=>{const p=products.find(z=>z.id===x.matched_product_id);return sum+Number(x.quantity)*Number(p.unit_cost||0)},0);const head=await db.from("purchase_orders").insert({workspace_id:workspace,venue_id:venue&&venue.id||null,supplier_id:supplierId,order_cycle:"ad_hoc",status:"draft",order_date:today(),expected_date:$("tsAiExpected").value||null,notes:$("tsAiOrderNotes").value||"Created with TavernStack Smart Order Builder",subtotal:estimatedSubtotal,created_by:user.id}).select().single();
 if(head.error)return toast(head.error.message);
 const items=rows.map(x=>{const p=products.find(z=>z.id===x.matched_product_id);return {workspace_id:workspace,order_id:head.data.id,product_id:p.id,quantity_counted:null,quantity_ordered:Number(x.quantity),unit_cost:Number(p.unit_cost)||0,line_total:Number(x.quantity)*(Number(p.unit_cost)||0)}});
 const ins=await db.from("purchase_order_items").insert(items);if(ins.error)return toast("Draft order created but its lines failed: "+ins.error.message);await tsAiSaveAliases(rows);await refresh();toast("Draft supplier order saved");go("orders");
}

/* Structured operational drafts with explicit save actions. */
const tsAiPriorRender=tsAiRenderGeneric;
tsAiRenderGeneric=function(){
 if(tsAiTask==="incident_structuring"){tsAiRenderIncident();return}
 if(tsAiTask==="maintenance_classification"){tsAiRenderMaintenance();return}
 if(tsAiTask==="announcement_writer"){tsAiRenderAnnouncement();return}
 if(tsAiTask==="event_copy"){tsAiRenderEvent();return}
 if(tsAiTask==="checklist_generator"){tsAiRenderChecklist();return}
 tsAiPriorRender();
};
function tsAiRenderIncident(){
 const r=tsAiResult||{};$("tsAiOutput").innerHTML='<div class="notice">'+esc(r.summary||"Check the facts and complete the required fields before saving.")+'</div><label>Incident type</label><input id="tsIncType" value="'+esc(r.incident_type||"Other")+'"><label>Severity</label><select id="tsIncSeverity"><option value="">Choose severity…</option><option value="normal">Normal</option><option value="low">Low</option><option value="high">High</option><option value="critical">Critical</option></select><label>When did it happen?</label><input id="tsIncTime" type="datetime-local" value="'+(r.occurred_at?esc(String(r.occurred_at).slice(0,16)):"")+'"><label>Description</label><textarea id="tsIncDesc" rows="5">'+esc(r.description||"")+'</textarea><label>Immediate action taken</label><textarea id="tsIncAction" rows="3">'+esc((r.immediate_actions||[]).join("\n"))+'</textarea><div class="notice">AI has only structured the supplied facts. Check the details and add missing information before saving the incident record.</div><button class="primary" onclick="tsAiSaveIncident()">Save incident report</button>';
}
async function tsAiSaveIncident(){
 if(!venue||!venue.id)return toast("Select a venue first");const description=$("tsIncDesc").value.trim();if(!description)return toast("Incident description is required");if(!$("tsIncTime").value)return toast("Enter the incident date and time before saving");if(!$("tsIncSeverity").value)return toast("Choose an incident severity before saving");
 const result=await db.from("incident_reports").insert({workspace_id:workspace,venue_id:venue.id,incident_type:$("tsIncType").value.trim()||"Other",severity:$("tsIncSeverity").value,occurred_at:$("tsIncTime").value?new Date($("tsIncTime").value).toISOString():new Date().toISOString(),description:description,immediate_action:$("tsIncAction").value.trim()||null,reported_by:user.id,status:"open"});
 if(result.error)return toast(result.error.message);toast("Incident report saved");go("hub");
}
function tsAiRenderMaintenance(){
 const r=tsAiResult||{};$("tsAiOutput").innerHTML='<div class="notice">'+esc(r.summary||"Review the maintenance request before saving.")+'</div><label>Request title</label><input id="tsMaintTitle" value="'+esc(r.title||"Maintenance request")+'"><label>Category</label><input id="tsMaintCategory" value="'+esc(r.category||"General")+'"><label>Priority</label><select id="tsMaintPriority"><option value="low">Low</option><option value="normal" selected>Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select><label>Location / asset</label><input id="tsMaintLocation" value="'+esc(r.location||r.asset||"")+'"><label>Description</label><textarea id="tsMaintDesc" rows="5">'+esc(r.description||"")+'</textarea><label>Immediate action</label><textarea id="tsMaintAction" rows="2">'+esc(r.immediate_action||"")+'</textarea><button class="primary" onclick="tsAiSaveMaintenance()">Create maintenance request</button>';
}
async function tsAiSaveMaintenance(){
 const title=$("tsMaintTitle").value.trim(),description=$("tsMaintDesc").value.trim();if(!title)return toast("Request title is required");
 const location=$("tsMaintLocation").value.trim();const fullDescription=(location?"Location / asset: "+location+"\n":"")+description+( $("tsMaintAction").value.trim()?"\nImmediate action: "+$("tsMaintAction").value.trim():"");
 const result=await db.from("maintenance_jobs").insert({workspace_id:workspace,venue_id:venue&&venue.id||null,title:title,description:fullDescription,priority:$("tsMaintPriority").value,status:"open",reported_by:user.id,reported_at:new Date().toISOString(),cost:0});
 if(result.error)return toast(result.error.message);toast("Maintenance request created");go("maintenance");
}
function tsAiRenderAnnouncement(){
 const r=tsAiResult||{};$("tsAiOutput").innerHTML='<div class="notice">'+esc(r.summary||"Review the wording before saving as an unpublished draft.")+'</div><label>Announcement title</label><input id="tsAnnTitle" value="'+esc(r.title||"Staff announcement")+'"><label>Message</label><textarea id="tsAnnBody" rows="8">'+esc(r.message||"")+'</textarea><label>Priority</label><select id="tsAnnPriority"><option value="normal">Normal</option><option value="important">Important</option><option value="urgent">Urgent</option></select><div class="notice">This saves an unpublished draft. It will not appear to staff until a manager publishes it.</div><button class="primary" onclick="tsAiSaveAnnouncement()">Save announcement draft</button>';
}
async function tsAiSaveAnnouncement(){
 if(!manager())return toast("Manager access required");const title=$("tsAnnTitle").value.trim(),body=$("tsAnnBody").value.trim();if(!title||!body)return toast("Title and message are required");
 const result=await db.from("staff_announcements").insert({workspace_id:workspace,venue_id:venue&&venue.id||null,title:title,body:body,priority:$("tsAnnPriority").value,published:false,created_by:user.id});
 if(result.error)return toast(result.error.message);toast("Unpublished announcement draft saved");go("mywork");
}
function tsAiRenderEvent(){
 const r=tsAiResult||{};$("tsAiOutput").innerHTML='<div class="notice">'+esc(r.summary||"Review the event details and fill in the date and time.")+'</div><label>Event title</label><input id="tsEventTitle" value="'+esc(r.title||"")+'"><label>Start date and time</label><input id="tsEventStart" type="datetime-local"><label>End date and time (optional)</label><input id="tsEventEnd" type="datetime-local"><label>Public description</label><textarea id="tsEventDesc" rows="7">'+esc(r.public_description||"")+'</textarea><div class="notice">The event is saved as planned in the selected venue diary. It is not posted to social media.</div><button class="primary" onclick="tsAiSaveEvent()">Save event to pub diary</button>';
}
async function tsAiSaveEvent(){
 if(!manager())return toast("Manager access required");if(!venue||!venue.id)return toast("Select a venue first");const title=$("tsEventTitle").value.trim(),start=$("tsEventStart").value;if(!title||!start)return toast("Event title and start date/time are required");
 const end=$("tsEventEnd").value;const result=await db.from("pub_events").insert({workspace_id:workspace,venue_id:venue.id,title:title,event_type:"general",description:$("tsEventDesc").value.trim()||null,starts_at:new Date(start).toISOString(),ends_at:end?new Date(end).toISOString():null,status:"planned",created_by:user.id});
 if(result.error)return toast(result.error.message);toast("Event saved to pub diary");go("hub");
}
function tsAiRenderChecklist(){
 const r=tsAiResult||{},items=Array.isArray(r.records)?r.records:[];$("tsAiOutput").innerHTML='<div class="notice">'+esc(r.summary||"Review each task before adding it to your venue checklist templates.")+'</div><label>Checklist title / section</label><input id="tsChecklistTitle" value="'+esc(r.title||"AI generated checklist")+'">'+items.map((x,i)=>'<div class="check"><input type="checkbox" id="tsCheck'+i+'" checked><label for="tsCheck'+i+'"><strong>'+esc(x.task||"Unnamed task")+'</strong><small>'+esc(x.instructions||"")+'</small></label></div>').join("")+'<button class="primary" onclick="tsAiSaveChecklist()">Add selected tasks to checklist templates</button>';
}
async function tsAiSaveChecklist(){
 if(!manager())return toast("Manager access required");const items=tsAiResult.records||[],rows=items.filter((x,i)=>$("tsCheck"+i)&&$("tsCheck"+i).checked);if(!rows.length)return toast("Select at least one task");
 const title=$("tsChecklistTitle").value.trim()||"AI generated checklist";const existing=await db.from("task_templates").select("sort_order").eq("workspace_id",workspace).order("sort_order",{ascending:false}).limit(1);const start=existing.data&&existing.data[0]?Number(existing.data[0].sort_order)+1:0;
 const payload=rows.map((x,i)=>({workspace_id:workspace,title:String(x.task||"Task").trim(),instructions:x.instructions||null,section:title,stage:"throughout",required:x.required!==false,active:true,sort_order:start+i}));
 const result=await db.from("task_templates").insert(payload);if(result.error)return toast(result.error.message);toast(rows.length+" checklist tasks added");go("hub");
}

function tsAiDecimalSum(values){
 const strings=values.map(v=>String(v));
 let places=0;
 strings.forEach(v=>{const p=v.split(".")[1]||"";if(p.length>places)places=p.length});
 let total=0n;const scale=10n**BigInt(places);
 strings.forEach(v=>{let negative=false;let value=v;if(value.startsWith("-")){negative=true;value=value.slice(1)}const parts=value.split(".");const whole=BigInt(parts[0]||"0");const fraction=BigInt(((parts[1]||"").padEnd(places,"0"))||"0");const units=whole*scale+fraction;total+=negative?-units:units});
 const negative=total<0n;const abs=negative?-total:total;const whole=abs/scale;let fraction=(abs%scale).toString().padStart(places,"0").replace(/0+$/,"");
 return (negative?"-":"")+whole.toString()+(fraction?"."+fraction:"");
}

const tsAiOperationalRender=tsAiRenderGeneric;
tsAiRenderGeneric=function(){if(tsAiTask==="rota_import"){tsAiRenderRota();return}tsAiOperationalRender()};
function tsAiRenderRota(){
 const rows=Array.isArray(tsAiResult.records)?tsAiResult.records:[];let h='<div class="notice">'+esc(tsAiResult.summary||"Review dates, times and staff names before creating draft rota shifts.")+'</div><div class="table-wrap"><table style="min-width:650px"><thead><tr><th>Staff name</th><th>Date</th><th>Start</th><th>Finish</th><th>Role</th><th>Break</th></tr></thead><tbody>';
 rows.forEach((x,i)=>{h+='<tr><td><input style="min-width:130px" value="'+esc(x.employee_name||"")+'" onchange="tsAiRotaSet('+i+',\'employee_name\',this.value)"></td><td><input type="date" value="'+esc(x.date||"")+'" onchange="tsAiRotaSet('+i+',\'date\',this.value)"></td><td><input type="time" value="'+esc(x.start_time||"")+'" onchange="tsAiRotaSet('+i+',\'start_time\',this.value)"></td><td><input type="time" value="'+esc(x.end_time||"")+'" onchange="tsAiRotaSet('+i+',\'end_time\',this.value)"></td><td><input style="min-width:100px" value="'+esc(x.role||"Bar staff")+'" onchange="tsAiRotaSet('+i+',\'role\',this.value)"></td><td><input type="number" min="0" step="1" style="width:65px" value="'+(x.break_minutes||0)+'" onchange="tsAiRotaSet('+i+',\'break_minutes\',this.value)"></td></tr>'});
 h+='</tbody></table></div><div class="notice">Shifts are saved as drafts. Existing employee profiles are matched by name where possible; unmatched names remain visible as unassigned draft names for a manager to resolve.</div><button class="primary" onclick="tsAiSaveRota()">Approve & add draft shifts</button>';$("tsAiOutput").innerHTML=h;
}
function tsAiRotaSet(i,k,v){const x=tsAiResult.records[i];x[k]=k==="break_minutes"?Number(v):v}
async function tsAiSaveRota(){
 if(!manager())return toast("Manager access required");if(!venue||!venue.id)return toast("Select a venue first");
 const rows=(tsAiResult.records||[]).filter(x=>x.employee_name||x.date||x.start_time||x.end_time);if(!rows.length)return toast("No rota shifts to save");
 const invalid=rows.find(x=>!/^\d{4}-\d{2}-\d{2}$/.test(String(x.date||""))||!/^\d{2}:\d{2}$/.test(String(x.start_time||""))||!/^\d{2}:\d{2}$/.test(String(x.end_time||""))||x.end_time<=x.start_time);if(invalid)return toast("Complete valid dates and times for every included shift");
 const profiles=await db.from("employee_profiles").select("user_id,full_name").eq("workspace_id",workspace).eq("active",true);if(profiles.error)return toast(profiles.error.message);
 const payload=rows.map(x=>{const p=(profiles.data||[]).find(y=>y.full_name.trim().toLowerCase()===String(x.employee_name||"").trim().toLowerCase());return {workspace_id:workspace,venue_id:venue.id,member_user_id:p&&p.user_id||null,member_email:p?null:(x.employee_name||null),shift_date:x.date,starts_at:x.start_time,ends_at:x.end_time,role_title:x.role||"Bar staff",unpaid_break_minutes:Number(x.break_minutes)||0,status:"draft",created_by:user.id,notes:"Imported with TavernStack Smart Rota Import"+(p?"":" · employee match required")}});
 const ins=await db.from("rota_shifts").insert(payload);if(ins.error)return toast(ins.error.message);toast(payload.length+" draft shifts added to rota");go("rota");
}

const tsAiDocRender=tsAiRenderGeneric;
tsAiRenderGeneric=function(){if(tsAiTask==="document_reader"){tsAiRenderDocument();return}if(tsAiTask==="invoice_reader"){tsAiRenderInvoice();return}tsAiDocRender()};
function tsAiRenderDocument(){
 const r=tsAiResult||{};
 $("tsAiOutput").innerHTML='<div class="notice">'+esc(r.summary||"Review the document details and expiry date.")+'</div><label>Document title</label><input id="tsDocTitle" value="'+esc((r.document_type||"Document")+(r.subject?" · "+r.subject:""))+'"><label>Category</label><select id="tsDocCategory"><option value="licence">Licence / certificate</option><option value="insurance">Insurance</option><option value="inspection">Inspection</option><option value="policy">Policy / procedure</option><option value="training">Training</option><option value="general">General</option></select><label>Expiry / renewal date</label><input id="tsDocExpiry" type="date" value="'+esc(r.expiry_date||"")+'"><label>Visibility</label><select id="tsDocVisibility"><option value="management">Management only</option><option value="staff">Visible to staff</option></select><label>Extracted details</label><textarea id="tsDocNotes" rows="8">'+esc(JSON.stringify(r,null,2))+'</textarea><div class="notice">This creates a document-register entry and reminder date. The uploaded file itself is not stored by this action.</div><button class="primary" onclick="tsAiSaveDocument()">Save to document register</button>';
}
async function tsAiSaveDocument(){
 const title=$("tsDocTitle").value.trim();if(!title)return toast("Document title is required");
 const result=await db.from("venue_documents").insert({workspace_id:workspace,venue_id:venue&&venue.id||null,title:title,category:$("tsDocCategory").value,storage_path:null,expires_on:$("tsDocExpiry").value||null,visibility:$("tsDocVisibility").value,notes:$("tsDocNotes").value,uploaded_by:user.id});
 if(result.error)return toast(result.error.message);toast("Document register entry saved");go("hub");
}
function tsAiRenderInvoice(){
 const r=tsAiResult||{};const title="Supplier invoice"+(r.supplier?" · "+r.supplier:"")+(r.invoice_number?" · "+r.invoice_number:"");
 $("tsAiOutput").innerHTML='<div class="notice">'+esc(r.summary||"Review extracted invoice values before adding a document record.")+'</div><div class="card" style="background:#faf9fc;margin-bottom:12px"><strong>'+esc(r.supplier||"Supplier not identified")+'</strong><div class="small muted">Invoice '+esc(r.invoice_number||"—")+' · '+esc(r.invoice_date||"Date not identified")+'</div><div class="stat">'+(r.total===null||r.total===undefined?"Not identified":"£"+Number(r.total).toFixed(2))+'</div><div class="small muted">Due: '+esc(r.due_date||"Not identified")+'</div></div><label>Document title</label><input id="tsInvoiceTitle" value="'+esc(title)+'"><label>Due date</label><input id="tsInvoiceDue" type="date" value="'+esc(r.due_date||"")+'"><label>Extracted invoice details</label><textarea id="tsInvoiceNotes" rows="10">'+esc(JSON.stringify(r,null,2))+'</textarea><div class="notice">This stores extracted invoice details in the venue document register. It does not reconcile or pay the invoice.</div><button class="primary" onclick="tsAiSaveInvoice()">Save invoice record</button>';
}
async function tsAiSaveInvoice(){
 const title=$("tsInvoiceTitle").value.trim();if(!title)return toast("Invoice title is required");
 const result=await db.from("venue_documents").insert({workspace_id:workspace,venue_id:venue&&venue.id||null,title:title,category:"supplier_invoice",storage_path:null,expires_on:null,visibility:"management",notes:$("tsInvoiceNotes").value,uploaded_by:user.id});
 if(result.error)return toast(result.error.message);toast("Invoice record saved to document register");go("hub");
}

function tsAiAliasCheckbox(i,x,task){
 const fn=task==="stock_import"?"tsAiSet":"tsAiOrderSet";
 return '<div class="small"><label><input type="checkbox" '+(x.remember_alias?'checked':'')+' onchange="'+fn+'('+i+',&#39;remember_alias&#39;,this.checked)"> Remember this name</label></div>';
}
async function tsAiSaveAliases(rows){
 const map=new Map();
 rows.filter(x=>x.remember_alias&&x.matched_product_id).forEach(x=>{const p=products.find(z=>z.id===x.matched_product_id);const alias=String(x.product_name||"").trim();if(!p||!alias||alias.toLowerCase()===p.name.trim().toLowerCase())return;map.set(alias.toLowerCase(),{workspace_id:workspace,product_id:p.id,alias:alias,created_by:user.id})});
 if(!map.size)return;
 const result=await db.from("product_aliases").upsert([...map.values()],{onConflict:"workspace_id,normalized_alias",ignoreDuplicates:true});
 if(result.error)toast("Saved successfully, but product aliases could not be remembered: "+result.error.message);
}
