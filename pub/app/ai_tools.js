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
function tsAiPage(){const visibleTasks=manager()?TS_AI_TASKS:TS_AI_TASKS.filter(t=>["incident_structuring","maintenance_classification"].includes(t[0]));let h='<div class="card" style="margin-bottom:16px;background:linear-gradient(120deg,#fff,#f5f1ff)"><div class="eyebrow">TAVERNSTACK INTELLIGENCE</div><h2 style="font-size:22px;margin:8px 0">AI that gets jobs done.</h2><p class="muted">No chatbot. Choose a task, provide notes, review the result and approve any operational change. AI never changes stock or sends orders automatically.</p></div>';const groups=[...new Set(visibleTasks.map(t=>t[2]))];groups.forEach(g=>{h+='<div class="section"><h2>'+esc(g)+'</h2></div><div class="grid two">';visibleTasks.filter(t=>t[2]===g).forEach(t=>{h+='<button class="card" style="text-align:left;min-height:100px" onclick="tsAiOpen(\''+t[0]+'\')"><strong>'+esc(t[1])+'</strong><p class="small muted">'+esc(t[3])+'</p><span class="text-action">Open tool →</span></button>'});h+='</div>'});return h+'<div class="notice">Connect your workspace AI provider in AI provider settings. Your company pays the provider directly. Source text and uploaded files are sent to that provider for processing. TavernStack records task and token metadata, not raw inputs. Approved document details can be saved to the venue register; this tool does not retain the original uploaded file.</div>'}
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
async function tsAiProcess(){const source=$("tsAiInput").value.trim();if(!source&&!tsAiAttachment)return toast("Paste notes or attach a file first");if(source.length>30000)return toast("Maximum 30,000 characters");const b=$("tsAiRun");b.disabled=true;b.textContent="Processing…";$("tsAiStatus").textContent="Processing securely…";$("tsAiOutput").textContent="Preparing structured result…";try{const r=await db.functions.invoke("tavernstack-ai",{body:{task:tsAiTask,text:source,file:tsAiAttachment,workspace_id:workspace,venue_id:venue&&venue.id||null}});if(r.error||r.data&&r.data.error)throw new Error(await tsAiInvokeError(r));tsAiResult=r.data.result||r.data;if(tsAiTask==="stock_import")tsAiRenderStock();else tsAiRenderGeneric();$("tsAiStatus").textContent="Ready for review."}catch(e){$("tsAiOutput").innerHTML='<div class="notice error">'+esc(e.message||"Processing failed")+'</div><p class="small muted">Check the provider and API key in AI provider settings.</p>';$("tsAiStatus").textContent="Could not process."}finally{b.disabled=false;b.textContent="✦ Process with AI"}}
function tsAiRenderStock(){const items=Array.isArray(tsAiResult.items)?tsAiResult.items:[];items.forEach(x=>{if(!products.some(p=>p.id===x.matched_product_id))x.matched_product_id="";if(typeof x.include==="undefined")x.include=x.quantity!==null&&x.quantity!==undefined;if(typeof x.original_matched_product_id==="undefined")x.original_matched_product_id=x.matched_product_id||""});const locs=[...new Set(items.map(x=>x.location||"Unassigned"))];let h='<div class="notice">'+esc(tsAiResult.summary||"Review product matches and quantities. Decimals are preserved.")+'</div><div class="row"><strong>'+items.length+' lines</strong><span class="pill amber">'+items.filter(x=>!x.matched_product_id||x.quantity===null||x.needs_review).length+' need review</span></div>';locs.forEach(loc=>{h+='<h3 style="font-size:13px;margin:16px 0 8px">'+esc(loc)+'</h3><div class="table-wrap"><table style="min-width:550px"><thead><tr><th>Use</th><th>Original note</th><th>Product match</th><th>Qty</th></tr></thead><tbody>';items.forEach((x,i)=>{if((x.location||"Unassigned")!==loc)return;h+='<tr><td><input type="checkbox" style="width:18px" '+(x.include?'checked':'')+' onchange="tsAiSet('+i+',\'include\',this.checked)"></td><td><strong>'+esc(x.raw_text||x.product_name)+'</strong><div class="small muted">'+esc([x.section,x.category,x.review_reason].filter(Boolean).join(" · "))+'</div></td><td><select onchange="tsAiSet('+i+',\'matched_product_id\',this.value)"><option value="">Select product…</option>'+products.map(p=>'<option value="'+p.id+'" '+(x.matched_product_id===p.id?'selected':'')+'>'+esc(p.name)+'</option>').join("")+'</select>'+tsAiAliasCheckbox(i,x,"stock_import")+'</td><td><input type="number" min="0" step="any" style="width:90px" value="'+(x.quantity===null?"":x.quantity)+'" onchange="tsAiSet('+i+',\'quantity\',this.value)"><small class="muted">'+esc(x.unit||"unit")+'</small><input style="width:120px;margin-top:4px" value="'+esc(x.location||"")+'" placeholder="Location" onchange="tsAiSet('+i+',\'location\',this.value)"></td></tr>'});h+='</tbody></table></div>'});h+='<div class="notice">The current ledger stores venue totals. Location quantities are combined by product, with the original location breakdown retained on the stocktake line. Untick rows to exclude them.</div><button onclick="tsAiCopy()">Copy organised list</button> <button class="primary" onclick="tsAiSaveStocktake()">Approve & complete stocktake</button>';$("tsAiOutput").innerHTML=h}
function tsAiSet(i,k,v){const x=tsAiResult.items[i];if(k==="quantity")x.quantity=v===""?null:Number(v);else x[k]=v;if(k==="matched_product_id"&&v){x.needs_review=false;if(v!==x.original_matched_product_id)x.remember_alias=true}tsAiRenderStock()}
function tsAiCopy(){let v=tsAiTask==="stock_import"?(tsAiResult.items||[]).filter(x=>x.include!==false).map(x=>(x.location||"")+" | "+(x.product_name||x.raw_text)+" | "+(x.quantity===null?"":x.quantity)+" "+(x.unit||"")).join("\n"):JSON.stringify(tsAiResult,null,2);if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(v).then(()=>toast("Copied")).catch(()=>toast("Copy unavailable"))}
async function tsAiSaveStocktake(){if(!manager())return toast("Manager access required");const rows=(tsAiResult.items||[]).filter(x=>x.include!==false);if(!rows.length)return toast("Select stock lines");if(rows.some(x=>!x.matched_product_id||!products.some(p=>p.id===x.matched_product_id)||x.quantity===null||!Number.isFinite(Number(x.quantity))||Number(x.quantity)<0))return toast("Match each included product and enter a valid quantity, or untick it");const grouped=new Map();rows.forEach(x=>{const p=products.find(z=>z.id===x.matched_product_id);if(!grouped.has(p.id))grouped.set(p.id,{p,quantities:[],locations:[]});const g=grouped.get(p.id);g.quantities.push(String(x.quantity));g.locations.push({location:x.location||"Unassigned",quantity:Number(x.quantity),unit:x.unit||p.stock_unit||"unit",source:x.raw_text||x.product_name||p.name})});const head=await db.from("stocktakes").insert({workspace_id:workspace,venue_id:venue&&venue.id||null,reference:"AI-ST-"+Date.now(),started_by:user.id,notes:"TavernStack Smart Stock Import. "+rows.length+" source lines."}).select().single();if(head.error)return toast(head.error.message);const lines=[...grouped.values()].map(g=>({workspace_id:workspace,stocktake_id:head.data.id,product_id:g.p.id,expected_quantity:qty(g.p.id),counted_quantity:tsAiDecimalSum(g.quantities),unit_cost:g.p.unit_cost||0,location_breakdown:g.locations}));const ins=await db.from("stocktake_lines").insert(lines);if(ins.error)return toast("Stocktake draft created; lines failed: "+ins.error.message);const done=await db.rpc("complete_stocktake",{p_stocktake_id:head.data.id});if(done.error)return toast("Stocktake saved; completion failed: "+done.error.message);await tsAiSaveAliases(rows);await refresh();toast("Stocktake approved and completed");go("stocktake")}
function tsAiRenderGeneric(){const r=tsAiResult||{},records=Array.isArray(r.records)?r.records:[];let h='<div class="notice">'+esc(r.summary||r.description||"Structured result ready for review.")+'</div>';if(r.warnings&&r.warnings.length)h+='<div class="notice error"><strong>Review</strong><ul>'+r.warnings.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul></div>';if(records.length){const keys=[...new Set(records.flatMap(x=>Object.keys(x||{})))].slice(0,8);h+='<div class="table-wrap"><table><thead><tr>'+keys.map(k=>'<th>'+esc(k.replace(/_/g," "))+'</th>').join("")+'</tr></thead><tbody>'+records.map(row=>'<tr>'+keys.map(k=>'<td>'+esc(typeof row[k]==="object"?JSON.stringify(row[k]):row[k]||"—")+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>'}else h+='<pre style="white-space:pre-wrap;overflow-wrap:anywhere;background:#f8f7fb;padding:12px;border-radius:10px;font-size:12px">'+esc(JSON.stringify(r,null,2))+'</pre>';h+='<button onclick="tsAiCopy()">Copy result</button><p class="small muted">Draft only. No operational records have been changed or messages sent.</p>';$("tsAiOutput").innerHTML=h}
const tsAiOriginalRender=render;render=function(){if(page==="ai_tools"){$("pageTitle").textContent="Smart tools";$("content").innerHTML=tsAiPage();return}tsAiOriginalRender()};
const tsAiOriginalStocktake=stocktake;stocktake=function(){return tsAiOriginalStocktake().replace('<div class="toolbar">','<div class="toolbar"><button class="soft" onclick="go(\'ai_tools\');tsAiOpen(\'stock_import\')">✦ Smart Stock Import</button>')};
const tsAiOriginalInventory=inventory;inventory=function(){return tsAiOriginalInventory().replace('<div class="toolbar">','<div class="toolbar"><button class="soft" onclick="go(\'ai_tools\');tsAiOpen(\'catalogue_import\')">✦ AI Catalogue Import</button>')};


/* Invoice review workflow: compare extracted lines with the live catalogue and save only after manager approval. */
const tsAiGenericBeforeInvoice=tsAiRenderGeneric;
tsAiRenderGeneric=function(){if(tsAiTask==="invoice_reader"){tsAiRenderInvoice();return}tsAiGenericBeforeInvoice()};
function tsAiRenderInvoice(){
 const r=tsAiResult||{},lines=Array.isArray(r.lines)?r.lines:[];
 lines.forEach(line=>{
  if(typeof line.include==="undefined")line.include=true;
  if(typeof line.product_id==="undefined"){
   const d=String(line.description||"").toLowerCase();
   const match=products.find(p=>d===String(p.name||"").toLowerCase())||products.find(p=>d.includes(String(p.name||"").toLowerCase())&&String(p.name||"").length>3);
   line.product_id=match?.id||"";
  }
 });
 const supplierMatch=suppliers.find(s=>String(s.name||"").trim().toLowerCase()===String(r.supplier||"").trim().toLowerCase());
 let h='<div class="notice">'+esc(r.summary||"Invoice extracted. Check every field against the original document before saving.")+'</div>';
 if(r.warnings?.length)h+='<div class="notice error"><strong>Extraction warnings</strong><ul>'+r.warnings.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul></div>';
 if(r.discrepancies?.length)h+='<div class="notice error"><strong>Potential discrepancies</strong><ul>'+r.discrepancies.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul></div>';
 h+='<div class="form-grid"><div><label>Supplier</label><input id="tsInvSupplier" value="'+esc(r.supplier||"")+'"></div><div><label>Match supplier record</label><select id="tsInvSupplierId"><option value="">No supplier match</option>'+suppliers.map(s=>'<option value="'+s.id+'" '+(supplierMatch?.id===s.id?'selected':'')+'>'+esc(s.name)+'</option>').join("")+'</select></div><div><label>Invoice number</label><input id="tsInvNumber" value="'+esc(r.invoice_number||"")+'"></div><div><label>Invoice date</label><input id="tsInvDate" type="date" value="'+esc(r.invoice_date||"")+'"></div><div><label>Due date</label><input id="tsInvDue" type="date" value="'+esc(r.due_date||"")+'"></div><div><label>Subtotal (£)</label><input id="tsInvSubtotal" type="number" min="0" step=".01" value="'+(r.subtotal??"")+'"></div><div><label>VAT (£)</label><input id="tsInvVat" type="number" min="0" step=".01" value="'+(r.vat??"")+'"></div><div><label>Total (£)</label><input id="tsInvTotal" type="number" min="0" step=".01" value="'+(r.total??"")+'"></div></div>';
 h+='<div class="section"><h3>Invoice lines · '+lines.length+'</h3></div><div class="table-wrap"><table style="min-width:760px"><thead><tr><th>Include</th><th>Description</th><th>Catalogue match</th><th>Qty</th><th>Unit price</th><th>Line total</th><th>Current cost</th></tr></thead><tbody>';
 lines.forEach((x,i)=>{const p=products.find(z=>z.id===x.product_id);const price=Number(x.unit_price),old=Number(p?.unit_cost);const rise=p&&Number.isFinite(price)&&price>old?price-old:null;
  h+='<tr><td><input type="checkbox" '+(x.include?'checked':'')+' onchange="tsAiInvoiceSet('+i+',\'include\',this.checked)"></td><td>'+esc(x.description||"—")+'<div class="small muted">'+esc(x.sku||"")+'</div></td><td><select onchange="tsAiInvoiceSet('+i+',\'product_id\',this.value)"><option value="">Unmatched</option>'+products.map(z=>'<option value="'+z.id+'" '+(x.product_id===z.id?'selected':'')+'>'+esc(z.name)+'</option>').join("")+'</select></td><td>'+esc(x.quantity??"—")+' '+esc(x.unit||"")+'</td><td>'+esc(x.unit_price??"—")+'</td><td>'+esc(x.line_total??"—")+'</td><td>'+(p?(money(old)+(rise!==null?'<div class="small" style="color:#b45309">+'+money(rise)+' vs current</div>':'<div class="small muted">No increase detected</div>')):'<span class="small muted">Match product</span>')+'</td></tr>';
 });
 h+='</tbody></table></div><div class="notice">Saving creates an expense record and adds reviewed invoice lines to the supplier price book. It does not update catalogue costs, receive stock or mark the invoice as paid. Confirm pack sizes, VAT and units against the original.</div><button onclick="tsAiCopy()">Copy extracted data</button> <button class="primary" onclick="tsAiSaveInvoice()">Approve & save invoice</button>';
 $("tsAiOutput").innerHTML=h;
}
function tsAiInvoiceSet(i,k,v){const x=tsAiResult.lines[i];x[k]=v;tsAiRenderInvoice()}
async function tsAiSaveInvoice(){
 if(!manager())return toast("Manager access required");
 const supplier=$("tsInvSupplier").value.trim(),date=$("tsInvDate").value,total=$("tsInvTotal").value;
 if(!supplier||!date||total===""||!Number.isFinite(Number(total))||Number(total)<0)return toast("Check supplier, invoice date and total before saving");
 const number=$("tsInvNumber").value.trim();
 if(number){const dup=await db.from("expense_records").select("id").eq("workspace_id",workspace).eq("venue_id",venue.id).eq("supplier_name",supplier).eq("invoice_number",number).limit(1);if(dup.error)return toast(dup.error.message);if(dup.data?.length)return toast("An invoice with this supplier and number is already recorded")}
 const lines=(tsAiResult.lines||[]).filter(x=>x.include!==false).map(x=>({...x,product_id:x.product_id||null,product_name:products.find(p=>p.id===x.product_id)?.name||null}));
 const net=Number($("tsInvSubtotal").value||0),vat=Number($("tsInvVat").value||0),gross=Number(total);
 if(Math.abs(net+vat-gross)>.02&&$("tsInvSubtotal").value!==""&&$("tsInvVat").value!=="")return toast("Subtotal plus VAT does not equal the invoice total. Correct the figures first.");
 const payload={workspace_id:workspace,venue_id:venue.id,supplier_name:supplier,invoice_number:number||null,expense_date:date,due_date:$("tsInvDue").value||null,category:"Stock / supplier invoice",net_amount:net,vat_amount:vat,gross_amount:gross,status:"unpaid",notes:JSON.stringify({reviewed_invoice:{...tsAiResult,supplier,invoice_number:number||null,invoice_date:date,due_date:$("tsInvDue").value||null,subtotal:net,vat,total:gross,lines},matched_supplier_id:$("tsInvSupplierId").value||null,reviewed_by:user.id,reviewed_at:new Date().toISOString()}),recorded_by:user.id};
 const ins=await db.from("expense_records").insert(payload);if(ins.error)return toast(ins.error.message);
 toast("Reviewed supplier invoice saved to Finance & Supplier Price Book");go("finance");
}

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

function tsAiInvoiceRows(){return Array.isArray(tsAiResult?.lines)?tsAiResult.lines:[]}
function tsAiInvoiceDateInput(value){const s=String(value||"").trim();if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s;const m=s.match(/^(\d{1,2})[\/. -](\d{1,2})[\/. -](\d{4})$/);return m?m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0"):""}
function tsAiInvoiceMoney(v){return v===null||v===undefined||v===""||!Number.isFinite(Number(v))?"—":"£"+Number(v).toFixed(2)}
function tsAiInvoiceMatch(line){
 const key=String(line.description||"").trim().toLowerCase(),sku=String(line.sku||"").trim().toLowerCase();
 return products.find(p=>sku&&String(p.sku||"").trim().toLowerCase()===sku)||products.find(p=>String(p.name||"").trim().toLowerCase()===key)||null;
}
function tsAiRenderInvoice(){
 const r=tsAiResult||{},lines=tsAiInvoiceRows();
 lines.forEach(x=>{if(typeof x.product_id==="undefined")x.product_id=tsAiInvoiceMatch(x)?.id||"";if(typeof x.include==="undefined")x.include=true});
 const supplierMatch=suppliers.find(s=>String(s.name).trim().toLowerCase()===String(r.supplier||"").trim().toLowerCase());
 let h='<div class="notice">'+esc(r.summary||"Invoice extracted. Check every field against the original document before saving.")+'</div>';
 if(r.warnings?.length)h+='<div class="notice error"><strong>Extraction warnings</strong><ul>'+r.warnings.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul></div>';
 h+='<div class="grid two"><div class="card"><label>Supplier</label><select id="tsInvoiceSupplier"><option value="">Unmatched supplier</option>'+suppliers.map(s=>'<option value="'+s.id+'" '+(supplierMatch?.id===s.id?'selected':'')+'>'+esc(s.name)+'</option>').join("")+'</select><label>Supplier name on invoice</label><input id="tsInvoiceSupplierName" value="'+esc(r.supplier||"")+'"><label>Invoice number</label><input id="tsInvoiceNumber" value="'+esc(r.invoice_number||"")+'"><label>Invoice date</label><input id="tsInvoiceDate" type="date" value="'+esc(tsAiInvoiceDateInput(r.invoice_date))+'"><label>Due date</label><input id="tsInvoiceDue" type="date" value="'+esc(tsAiInvoiceDateInput(r.due_date))+'"></div><div class="card"><div class="stat-label">INVOICE AMOUNTS · VERIFY AGAINST DOCUMENT</div><label>Net / subtotal (£)</label><input id="tsInvoiceSubtotal" type="number" min="0" step="0.01" value="'+(r.subtotal??"")+'"><label>VAT (£)</label><input id="tsInvoiceVat" type="number" min="0" step="0.01" value="'+(r.vat??"")+'"><label>Gross total (£)</label><input id="tsInvoiceTotal" type="number" min="0" step="0.01" value="'+(r.total??"")+'"><div class="small muted">Check that net plus VAT equals the gross invoice total before saving.</div></div></div>';
 h+='<div class="section"><div><h3>Invoice line review</h3><p class="small muted">Match descriptions to your product catalogue. Price comparisons are indicative only: pack size, VAT, discounts and units may differ.</p></div></div>';
 h+='<div class="table-wrap"><table style="min-width:820px"><thead><tr><th>Use</th><th>Invoice description</th><th>Catalogue match</th><th>Qty</th><th>Unit price</th><th>Line total</th><th>Current catalogue cost</th><th>Difference</th></tr></thead><tbody>';
 lines.forEach((x,i)=>{const p=products.find(z=>z.id===x.product_id),cost=p?Number(p.unit_cost||0):null,price=x.unit_price===null||x.unit_price===undefined?null:Number(x.unit_price),diff=cost===null||price===null?null:price-cost;h+='<tr><td><input type="checkbox" style="width:18px" '+(x.include?'checked':'')+' onchange="tsAiInvoiceSet('+i+',\'include\',this.checked)"></td><td><strong>'+esc(x.description||"Unidentified line")+'</strong><div class="small muted">SKU: '+esc(x.sku||"—")+' · '+esc(x.delivery_status||"")+'</div></td><td><select onchange="tsAiInvoiceSet('+i+',\'product_id\',this.value)"><option value="">No match</option>'+products.map(z=>'<option value="'+z.id+'" '+(x.product_id===z.id?'selected':'')+'>'+esc(z.name)+'</option>').join("")+'</select></td><td><input type="number" min="0" step="any" style="width:80px" value="'+(x.quantity??"")+'" onchange="tsAiInvoiceSet('+i+',\'quantity\',this.value)"></td><td><input type="number" min="0" step="0.0001" style="width:100px" value="'+(x.unit_price??"")+'" onchange="tsAiInvoiceSet('+i+',\'unit_price\',this.value)"></td><td>'+tsAiInvoiceMoney(x.line_total)+'</td><td>'+(p?tsAiInvoiceMoney(cost):"No match")+'</td><td>'+(diff===null?"—":'<span class="pill '+(diff>0.005?'amber':diff< -0.005?'green':'')+'">'+(diff>0?'+':'')+tsAiInvoiceMoney(diff)+'</span>')+'</td></tr>'});
 h+='</tbody></table></div>';
 const unmatched=lines.filter(x=>x.include&&(!x.product_id||!products.some(p=>p.id===x.product_id))).length;
 h+='<div class="grid"><div class="card"><div class="stat-label">INVOICE LINES</div><div class="stat">'+lines.length+'</div></div><div class="card"><div class="stat-label">UNMATCHED LINES</div><div class="stat">'+unmatched+'</div></div><div class="card"><div class="stat-label">POTENTIAL COST INCREASES</div><div class="stat">'+lines.filter(x=>{const p=products.find(z=>z.id===x.product_id);return x.include&&p&&x.unit_price!==null&&x.unit_price!==undefined&&Number(x.unit_price)>Number(p.unit_cost||0)+0.005}).length+'</div></div></div>';
 h+='<label>Review notes / extracted details</label><textarea id="tsInvoiceNotes" rows="8">'+esc(JSON.stringify(r,null,2))+'</textarea><div class="notice">Saving creates a management-only supplier invoice entry in the document register. It does not change product costs, create a payment, reconcile accounts or mark goods as received.</div><div class="toolbar"><button onclick="tsAiExportInvoice()">Export invoice review CSV</button><button class="primary" onclick="tsAiSaveInvoice()">Save reviewed invoice record</button></div>';
 $("tsAiOutput").innerHTML=h;
}
function tsAiInvoiceSet(i,k,v){const x=tsAiInvoiceRows()[i];if(k==="quantity"||k==="unit_price")x[k]=v===""?null:Number(v);else x[k]=v;tsAiRenderInvoice()}
function tsAiExportInvoice(){
 const r=tsAiResult||{},lines=tsAiInvoiceRows(),rows=[["Supplier","Invoice number","Invoice date","Description","SKU","Catalogue product","Quantity","Unit price","Line total","Current catalogue cost","Delivery status"],...lines.filter(x=>x.include).map(x=>{const p=products.find(z=>z.id===x.product_id);return[$("tsInvoiceSupplierName")?.value||r.supplier||"", $("tsInvoiceNumber")?.value||r.invoice_number||"", $("tsInvoiceDate")?.value||r.invoice_date||"",x.description||"",x.sku||"",p?.name||"",x.quantity??"",x.unit_price??"",x.line_total??"",p?.unit_cost??"",x.delivery_status||""]})];
 csvDownload("tavernstack-invoice-review-"+(r.invoice_number||"draft")+".csv",rows);
}
async function tsAiSaveInvoice(){
 if(!manager())return toast("Manager access required");
 const supplierName=$("tsInvoiceSupplierName")?.value.trim()||"";
 const invoiceNumber=$("tsInvoiceNumber")?.value.trim()||"";
 const invoiceDate=$("tsInvoiceDate")?.value||"";
 const dueDate=$("tsInvoiceDue")?.value||null;
 const netRaw=$("tsInvoiceSubtotal")?.value,vatRaw=$("tsInvoiceVat")?.value,grossRaw=$("tsInvoiceTotal")?.value,net=Number(netRaw),vat=Number(vatRaw),gross=Number(grossRaw);
 if(!supplierName||!invoiceNumber||!invoiceDate)return toast("Supplier, invoice number and invoice date are required");
 if(netRaw===""||vatRaw===""||grossRaw==="")return toast("Enter all three invoice amounts before saving");
 if(!Number.isFinite(net)||!Number.isFinite(vat)||!Number.isFinite(gross)||net<0||vat<0||gross<=0)return toast("Enter valid net, VAT and gross amounts");
 if(Math.abs(net+vat-gross)>.02)return toast("Gross total must equal net plus VAT");
 const duplicate=await db.from("expense_records").select("id").eq("workspace_id",workspace).eq("supplier_name",supplierName).eq("invoice_number",invoiceNumber).neq("status","void").limit(1);if(duplicate.error)return toast("Could not check duplicate invoices: "+duplicate.error.message);if(duplicate.data?.length)return toast("This supplier invoice number is already recorded in Finance");
 const lines=tsAiInvoiceRows().filter(x=>x.include).map(x=>({...x,product_name:products.find(p=>p.id===x.product_id)?.name||null}));
 if(!lines.length)return toast("Include at least one invoice line");
 const reviewed={...tsAiResult,supplier:supplierName,invoice_number:invoiceNumber,invoice_date:invoiceDate,due_date:dueDate,subtotal:net,vat:vat,total:gross,lines};
 const notes=JSON.stringify({reviewed_invoice:reviewed,matched_supplier_id:$("tsInvoiceSupplier")?.value||null,source_filename:tsAiAttachment?.name||null,recorded_by:user.id,recorded_at:new Date().toISOString(),review_version:2},null,2);
 const payload={workspace_id:workspace,venue_id:venue&&venue.id||null,supplier_name:supplierName,invoice_number:invoiceNumber,expense_date:invoiceDate,due_date:dueDate,category:"Stock / supplier invoice",net_amount:net,vat_amount:vat,gross_amount:gross,status:"unpaid",notes:notes,recorded_by:user.id};
 const result=await db.from("expense_records").insert(payload);
 if(result.error)return toast("Invoice was not saved: "+result.error.message);
 toast("Invoice saved to Finance as unpaid · "+invoiceNumber);go("finance");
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


/* Extract useful Edge Function response details without exposing credentials. */
async function tsAiInvokeError(response){
 if(!response)return "The request did not return a response.";
 if(response.data&&response.data.error)return String(response.data.error);
 if(response.error){
  try{const context=response.error.context;if(context&&typeof context.clone==="function"){const body=await context.clone().json();if(body&&body.error)return String(body.error);if(body&&body.message)return String(body.message)}}catch(e){}
  return response.error.message||"The Edge Function request failed.";
 }
 return "";
}
/* Bring-your-own-AI workspace settings. API keys are never returned to the browser. */
const tsAiOriginalPage=tsAiPage;
tsAiPage=function(){let h=tsAiOriginalPage();if(admin())h=h.replace('<div class="card" style="margin-bottom:16px;background:linear-gradient(120deg,#fff,#f5f1ff)">','<div class="card" style="margin-bottom:16px"><div class="row"><div><strong>Bring your own AI</strong><div class="small muted">Connect your company\'s own provider and pay it directly.</div></div><button class="soft" onclick="tsAiSettings()">AI provider settings →</button></div></div><div class="card" style="margin-bottom:16px;background:linear-gradient(120deg,#fff,#f5f1ff)">');return h};
async function tsAiSettings(){
 if(!admin())return toast("Only workspace owners and admins can manage AI settings.");
 $("pageTitle").textContent="AI provider settings";
 $("content").innerHTML='<button class="soft" onclick="go(\'ai_tools\')">← Back to Smart tools</button><div class="section"><div><div class="eyebrow">BRING YOUR OWN AI</div><h2>Connect your provider</h2><p class="muted">Your workspace supplies and pays for its own AI API usage. TavernStack never displays or sends your key to staff.</p></div></div><div class="grid two"><div class="card"><div id="tsAiConnectionState" class="notice">Loading connection…</div><label>AI provider</label><select id="tsAiProvider" onchange="tsAiModelDefault()"><option value="openai">OpenAI</option><option value="gemini">Google Gemini</option><option value="anthropic">Anthropic Claude</option></select><label>Model ID</label><input id="tsAiModel" placeholder="e.g. gpt-4o-mini"><label>Daily workspace request limit (1–10,000)</label><input id="tsAiDailyLimit" type="number" min="1" max="10000" value="250"><label>API key</label><input id="tsAiKey" type="password" autocomplete="new-password" placeholder="Paste your provider API key"><p class="small muted">The key is encrypted server-side before it is stored. It is never saved in browser storage or returned by the settings API.</p><div class="actions"><button onclick="tsAiTestConnection()">Test connection</button><button class="primary" onclick="tsAiSaveConnection()">Save connection</button></div><p id="tsAiSettingsStatus" class="small muted"></p><button class="danger" onclick="tsAiDeleteConnection()">Disconnect provider</button></div><div class="card"><h2>How billing works</h2><p class="muted">AI requests are sent directly from TavernStack secure server to your selected provider using your key. The provider bills your account separately.</p><div class="notice">Workspace AI settings are shared across all venues in the workspace. Only workspace owners and admins can change them. Managers and staff can use the enabled specialist tools, subject to their TavernStack permissions.</div><h3 style="font-size:14px">Supported providers</h3><ul><li>OpenAI API</li><li>Google Gemini API</li><li>Anthropic API</li></ul><p class="small muted">Use an API key with billing and API access enabled. A ChatGPT, Gemini or Claude consumer subscription does not automatically include API credits.</p></div></div>';
 const r=await db.functions.invoke("tavernstack-ai",{body:{action:"get_config",workspace_id:workspace}});
 if(r.error||r.data?.error){$("tsAiConnectionState").textContent=await tsAiInvokeError(r);return}
 const d=r.data||{};$("tsAiConnectionState").innerHTML=d.configured?'<span class="pill green">Connected</span> '+esc(d.provider.toUpperCase())+' · '+esc(d.model)+'<div class="small muted">Last updated '+esc(new Date(d.updated_at).toLocaleString())+'</div>':'<span class="pill amber">Not connected</span> Connect a provider to enable BYOAI.';
 if(d.provider)$("tsAiProvider").value=d.provider;$("tsAiModel").value=d.model||"";if(!d.model)tsAiModelDefault();$("tsAiDailyLimit").value=d.daily_limit||250;const since=new Date(Date.now()-30*86400000).toISOString();const usage=await db.from("ai_processing_jobs").select("input_tokens,output_tokens").eq("workspace_id",workspace).gte("created_at",since).limit(10000);if(!usage.error){const calls=usage.data.length,tokens=usage.data.reduce((n,x)=>n+Number(x.input_tokens||0)+Number(x.output_tokens||0),0);$("tsAiConnectionState").innerHTML+="<div class=\"small muted\" style=\"margin-top:8px\">Last 30 days: "+calls+" requests · "+tokens.toLocaleString()+" tokens</div>"}
}
function tsAiModelDefault(){const p=$("tsAiProvider").value;$("tsAiModel").value=p==="openai"?"gpt-4o-mini":p==="gemini"?"gemini-3.5-flash-lite":"claude-haiku-4-5"}
async function tsAiTestConnection(){const provider=$("tsAiProvider").value,model=$("tsAiModel").value.trim(),api_key=$("tsAiKey").value.trim();if(!model||!api_key)return toast("Enter a model and API key first");$("tsAiSettingsStatus").textContent="Testing provider connection…";const r=await db.functions.invoke("tavernstack-ai",{body:{action:"test_config",workspace_id:workspace,provider,model,api_key}});$("tsAiSettingsStatus").textContent=await tsAiInvokeError(r)||r.data?.message||"Connection test failed."}
async function tsAiSaveConnection(){const provider=$("tsAiProvider").value,model=$("tsAiModel").value.trim(),api_key=$("tsAiKey").value.trim(),daily_limit=Math.max(1,Math.min(10000,Number($("tsAiDailyLimit").value)||250));if(!model||!api_key)return toast("Enter a model and API key first");$("tsAiSettingsStatus").textContent="Testing and saving securely…";const test=await db.functions.invoke("tavernstack-ai",{body:{action:"test_config",workspace_id:workspace,provider,model,api_key}});if(test.error||test.data?.error){$("tsAiSettingsStatus").textContent=await tsAiInvokeError(test);return}const r=await db.functions.invoke("tavernstack-ai",{body:{action:"save_config",workspace_id:workspace,provider,model,api_key,daily_limit}});$("tsAiSettingsStatus").textContent=await tsAiInvokeError(r)||"Provider connection saved.";if(!r.error&&!r.data?.error){$("tsAiKey").value="";await tsAiSettings()}}
async function tsAiDeleteConnection(){if(!confirm("Disconnect the AI provider for this entire workspace? AI tools will stop working until another provider is connected."))return;const r=await db.functions.invoke("tavernstack-ai",{body:{action:"delete_config",workspace_id:workspace}});if(r.error||r.data?.error)return toast(await tsAiInvokeError(r));toast("AI provider disconnected");await tsAiSettings()}
