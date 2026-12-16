const tsImportFields={
 products:[
  {key:'name',label:'Product name',required:true},{key:'category',label:'Category'},{key:'sku',label:'SKU'},
  {key:'barcode',label:'Barcode / EAN'},{key:'stock_unit',label:'Stock unit'},{key:'pack_size',label:'Pack size'},{key:'content_quantity',label:'Pack contents quantity'},{key:'content_unit',label:'Pack contents unit (ml, g, each)'},
  {key:'supplier',label:'Supplier name'},{key:'unit_cost',label:'Unit cost ex VAT (£)'},{key:'sale_price',label:'Selling price inc VAT (£)'},
  {key:'reorder_level',label:'Reorder level'},{key:'par_level',label:'Par level'}
 ],
 suppliers:[
  {key:'name',label:'Supplier name',required:true},{key:'account_number',label:'Account number'},{key:'contact_name',label:'Contact name'},
  {key:'email',label:'Email'},{key:'phone',label:'Phone'},{key:'order_email',label:'Orders email'},{key:'notes',label:'Notes'}
 ],
 prices:[
  {key:'supplier',label:'Supplier name',required:true},{key:'product_sku',label:'Product SKU',required:true},
  {key:'unit_cost',label:'Unit cost ex VAT (£)',required:true},{key:'pack_size',label:'Pack size'},
  {key:'effective_date',label:'Price effective date'}
 ]
};
const tsImportAliases={
 name:['name','product','productname','item','itemname','supplier','suppliername','company','companyname'],
 category:['category','productcategory','type','group'],
 sku:['sku','productsku','productcode','itemcode','code','stockcode'],
 barcode:['barcode','ean','upc','ean13'],
 stock_unit:['stockunit','unit','unitofmeasure','uom','countunit'],
 pack_size:['packsize','pack','size','caseformat'],content_quantity:['contentquantity','basequantity','packquantity','recipequantity'],content_unit:['contentunit','baseunit','recipeunit'],
 supplier:['supplier','suppliername','vendor','vendorname'],
 product_sku:['productsku','sku','productcode','itemcode','stockcode'],
 unit_cost:['unitcostexvat','unitcost','costprice','cost','purchaseprice','netprice','priceexvat'],
 sale_price:['salepriceincvat','saleprice','sellingprice','retailprice','sellprice'],
 reorder_level:['reorderlevel','minimumstock','minstock','reorderpoint'],
 par_level:['parlevel','par','targetstock','targetlevel'],
 account_number:['accountnumber','accountref','account','supplieraccount'],
 contact_name:['contactname','contact','representative'],
 email:['email','emailaddress'],
 phone:['phone','telephone','tel','mobile'],
 order_email:['orderemail','orderingemail','purchaseemail'],
 notes:['notes','comments','description'],
 effective_date:['effectivedate','pricedate','date','validfrom']
};
const ukPubCatalogue=[
 ['Lager', "Tennent's Lager 50L Keg",'keg','50L'],['Lager','Tennent’s Lager 24 x 440ml','case','24 x 440ml'],['Lager','Stella Artois 50L Keg','keg','50L'],['Lager','Stella Artois 24 x 330ml','case','24 x 330ml'],['Lager','Madri Excepcional 50L Keg','keg','50L'],['Lager','Birra Moretti 30L Keg','keg','30L'],['Lager','Corona Extra 24 x 330ml','case','24 x 330ml'],['Lager','Peroni Nastro Azzurro 24 x 330ml','case','24 x 330ml'],['Lager','Heineken 0.0 24 x 330ml','case','24 x 330ml'],
 ['Ale',"Belhaven Best 50L Keg",'keg','50L'],['Ale','Cask Ale 9 Gallon','cask','9 gallon'],['Ale','Guinness Draught 50L Keg','keg','50L'],['Ale','Innis & Gunn Original 24 x 330ml','case','24 x 330ml'],
 ['Cider','Strongbow Original 50L Keg','keg','50L'],['Cider','Strongbow Dark Fruit 50L Keg','keg','50L'],['Cider','Magners Original 20L Keg','keg','20L'],['Cider','Kopparberg Mixed Fruit 15L Keg','keg','15L'],['Cider','Kopparberg Strawberry & Lime 24 x 500ml','case','24 x 500ml'],
 ['Spirits','Smirnoff Vodka 70cl','bottle','70cl'],['Spirits','Absolut Vodka 70cl','bottle','70cl'],['Spirits',"Gordon's London Dry Gin 70cl",'bottle','70cl'],['Spirits','Tanqueray London Dry Gin 70cl','bottle','70cl'],['Spirits',"Jack Daniel's Old No. 7 70cl",'bottle','70cl'],['Spirits','Jameson Irish Whiskey 70cl','bottle','70cl'],['Spirits','Bacardi Carta Blanca 70cl','bottle','70cl'],['Spirits','Captain Morgan Original Spiced 70cl','bottle','70cl'],['Spirits','Malibu Original 70cl','bottle','70cl'],['Spirits','Baileys Original 70cl','bottle','70cl'],['Spirits','Disaronno Amaretto 70cl','bottle','70cl'],
 ['Wine','House Red Wine 75cl','bottle','75cl'],['Wine','House White Wine 75cl','bottle','75cl'],['Wine','House Rosé Wine 75cl','bottle','75cl'],['Wine','Prosecco 75cl','bottle','75cl'],
 ['Mixers','Schweppes Indian Tonic 24 x 200ml','case','24 x 200ml'],['Mixers','Schweppes Slimline Tonic 24 x 200ml','case','24 x 200ml'],['Mixers','Soda Water 24 x 200ml','case','24 x 200ml'],['Mixers','Lemonade 24 x 200ml','case','24 x 200ml'],['Mixers','Ginger Ale 24 x 200ml','case','24 x 200ml'],['Mixers','Cranberry Juice 1L','carton','1L'],['Mixers','Orange Juice 1L','carton','1L'],
 ['Soft drinks','Coca-Cola 24 x 330ml','case','24 x 330ml'],['Soft drinks','Diet Coke 24 x 330ml','case','24 x 330ml'],['Soft drinks','Coca-Cola Zero 24 x 330ml','case','24 x 330ml'],['Soft drinks','Irn-Bru 24 x 330ml','case','24 x 330ml'],['Soft drinks','Sprite 24 x 330ml','case','24 x 330ml'],['Soft drinks','Red Bull 24 x 250ml','case','24 x 250ml'],['Soft drinks','Still Water 24 x 500ml','case','24 x 500ml'],['Soft drinks','Sparkling Water 24 x 500ml','case','24 x 500ml'],
 ['Snacks','Walkers Ready Salted 32 Pack','case','32 x 25g'],['Snacks','Walkers Cheese & Onion 32 Pack','case','32 x 25g'],['Snacks','KP Salted Peanuts 24 x 50g','case','24 x 50g'],['Snacks','Dry Roasted Peanuts 24 x 50g','case','24 x 50g'],['Snacks','Pork Scratchings 24 Pack','case','24 pack'],
 ['Food','Frozen Chips 2.5kg','bag','2.5kg'],['Food','Frozen Onion Rings 1kg','bag','1kg'],['Food','Mozzarella Sticks 1kg','bag','1kg'],['Food','Chicken Goujons 1kg','bag','1kg'],['Food','Burger Buns 48 Pack','case','48 pack'],['Food','Beef Burgers 48 x 4oz','case','48 x 4oz'],['Food','Cheddar Cheese 2kg','block','2kg'],['Food','Tomato Ketchup 2.5L','bottle','2.5L'],['Food','Mayonnaise 2.5L','bottle','2.5L']
].map((x)=>({category:x[0],name:x[1],stock_unit:x[2],pack_size:x[3]}));
window._tsImportDataset='products';window._tsImportRows=[];window._tsImportHeaders=[];window._tsImportMapping={};window._tsImportErrors=[];window._tsImportFileName='';
function tsCanManageImport(){return ['owner','manager','admin'].includes(role)}
function tsImportIsReadOnly(){return !!window.tsWorkspaceAccessState?.read_only}
function tsNormaliseHeader(v){return String(v??'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'')}
function tsImportAutoMap(){
 const fields=tsImportFields[window._tsImportDataset]||[];
 const normal=window._tsImportHeaders.map(h=>({raw:h,n:tsNormaliseHeader(h)}));
 const out={};
 fields.forEach(f=>{let aliases=[tsNormaliseHeader(f.key),...(tsImportAliases[f.key]||[])];if(f.key==='name'&&window._tsImportDataset==='products')aliases=['name','product','productname','item','itemname'];if(f.key==='name'&&window._tsImportDataset==='suppliers')aliases=['name','supplier','suppliername','vendor','vendorname','company','companyname'];if(f.key==='supplier')aliases=['supplier','suppliername','vendor','vendorname'];const found=normal.find(h=>aliases.includes(h.n));out[f.key]=found?.raw||''});
 window._tsImportMapping=out;
}
function tsImportSetDataset(value){
 if(!tsImportFields[value])return;
 window._tsImportDataset=value;window._tsImportErrors=[];tsImportAutoMap();tsImportRenderMapping();tsImportRenderPreview();
}
function tsImportMappingChange(key,value){window._tsImportMapping[key]=value;window._tsImportErrors=[];tsImportRenderPreview()}
async function tsImportHandleFile(file){
 if(!file)return;if(file.size>10*1024*1024){toast('Choose a file smaller than 10 MB.');return}
 const status=document.getElementById('import-file-status');if(status)status.textContent='Reading '+file.name+'…';
 try{
  let rows=[],headers=[];window._tsImportErrors=[];
  if(/\.xlsx?$/i.test(file.name)){
   if(!window.XLSX)throw new Error('Spreadsheet reader is still loading. Please try again.');
   const book=XLSX.read(await file.arrayBuffer(),{type:'array'}),sheet=book.Sheets[book.SheetNames[0]];
   if(!sheet)throw new Error('The spreadsheet does not contain a worksheet.');
   rows=XLSX.utils.sheet_to_json(sheet,{defval:'',raw:false});headers=rows.length?Object.keys(rows[0]):[];
  }else{
   if(!window.Papa)throw new Error('CSV reader is still loading. Please try again.');
   const parsed=await new Promise((resolve,reject)=>Papa.parse(file,{header:true,skipEmptyLines:'greedy',complete:resolve,error:reject}));
   if(parsed.errors?.length)throw new Error(parsed.errors[0].message);
   rows=parsed.data||[];headers=parsed.meta?.fields||Object.keys(rows[0]||{});
  }
  if(!headers.length||!rows.length)throw new Error('No data rows found. Make sure the first row contains column headings.');
  window._tsImportRows=rows;window._tsImportHeaders=headers;window._tsImportFileName=file.name;tsImportAutoMap();tsImportRenderMapping();tsImportRenderPreview();
  if(status)status.textContent=rows.length+' rows loaded from '+file.name+'. Check the column mapping and preview before importing.';
 }catch(e){if(status)status.textContent=e.message;toast(e.message)}
}
function tsImportDateValue(value){const raw=String(value??'').trim();if(!raw)return '';const uk=raw.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);if(uk){const day=Number(uk[1]),month=Number(uk[2]),year=Number(uk[3]),date=new Date(Date.UTC(year,month-1,day));return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day?date.toISOString().slice(0,10):null}const date=new Date(raw);return Number.isNaN(date.getTime())?null:date.toISOString().slice(0,10)}
function tsImportMapRow(row){
 const out={};(tsImportFields[window._tsImportDataset]||[]).forEach(f=>{const h=window._tsImportMapping[f.key];out[f.key]=h?String(row[h]??'').trim():''});return out;
}
function tsImportValidateRows(){
 const fields=tsImportFields[window._tsImportDataset]||[],seen=new Set(),valid=[],errors=[];
 window._tsImportRows.forEach((raw,i)=>{
  const row=tsImportMapRow(raw),issues=[];
  fields.filter(f=>f.required).forEach(f=>{if(!row[f.key])issues.push(f.label+' is required')});
  const numeric=window._tsImportDataset==='products'?['unit_cost','sale_price','reorder_level','par_level','content_quantity']:window._tsImportDataset==='prices'?['unit_cost']:[];
  numeric.forEach(k=>{if(row[k]!==''&&(!Number.isFinite(Number(row[k]))||Number(row[k])<0))issues.push(k.replaceAll('_',' ')+' must be a non-negative number')});
  if(window._tsImportDataset==='products'&&((row.content_quantity&&!row.content_unit)||(!row.content_quantity&&row.content_unit)))issues.push('Pack contents quantity and unit must be provided together');if(window._tsImportDataset==='products'&&row.content_quantity&&Number(row.content_quantity)<=0)issues.push('Pack contents quantity must be greater than zero');if(window._tsImportDataset==='products'&&row.content_unit&&!['ml','g','each'].includes(row.content_unit))issues.push('Pack contents unit must be ml, g or each');if(window._tsImportDataset==='suppliers'&&row.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email))issues.push('Email address is not valid');
  if(window._tsImportDataset==='prices'&&row.effective_date&&!tsImportDateValue(row.effective_date))issues.push('Effective date must be a valid UK date or YYYY-MM-DD');
  const key=window._tsImportDataset==='products'?(row.sku?'sku:'+row.sku.toLowerCase():'name:'+row.name.toLowerCase()+'|'+row.category.toLowerCase()):window._tsImportDataset==='suppliers'?'name:'+row.name.toLowerCase():'price:'+row.supplier.toLowerCase()+'|'+row.product_sku.toLowerCase()+'|'+row.effective_date;
  if(key&&!issues.length&&seen.has(key))issues.push('Duplicate row in this file');if(key&&!issues.length)seen.add(key);
  const item={rowNumber:i+2,raw,mapped:row,issues};
  if(issues.length)errors.push(item);else valid.push(item);
 });
 return {valid,errors};
}
function tsImportRenderMapping(){
 const root=document.getElementById('importMapping');if(!root)return;
 if(!window._tsImportHeaders.length){root.innerHTML='<p class="small muted">Choose a CSV or Excel file to map its columns.</p>';return}
 const fields=tsImportFields[window._tsImportDataset]||[];
 root.innerHTML='<div class="section"><h3>Match your columns</h3><span class="small muted">We have suggested matches. Change any field before importing.</span></div><div class="import-mapping-grid">'+fields.map(f=>'<div><label>'+f.label+(f.required?' <span class="required">*</span>':'')+'</label><select onchange="tsImportMappingChange(\''+f.key+'\',this.value)"><option value="">— Not provided —</option>'+window._tsImportHeaders.map(h=>'<option value="'+esc(h)+'" '+(window._tsImportMapping[f.key]===h?'selected':'')+'>'+esc(h)+'</option>').join('')+'</select></div>').join('')+'</div>';
}
function tsImportRenderPreview(){
 const root=document.getElementById('importPreview'),button=document.getElementById('importCommit');if(!root)return;
 if(!window._tsImportRows.length){root.innerHTML='<div class="empty">Your file preview will appear here.</div>';if(button)button.disabled=true;return}
 const result=tsImportValidateRows(),errorMap=new Map();[...result.errors,...(window._tsImportErrors||[])].forEach(x=>{const old=errorMap.get(x.rowNumber);errorMap.set(x.rowNumber,old?{...x,issues:[...new Set([...old.issues,...x.issues])]}:x)});const all=[...result.valid.filter(x=>!errorMap.has(x.rowNumber)),...errorMap.values()].sort((a,b)=>a.rowNumber-b.rowNumber),sample=all.slice(0,12),errorCount=errorMap.size,importFailed=new Set((window._tsImportErrors||[]).map(x=>x.rowNumber)),readyCount=result.valid.filter(x=>!importFailed.has(x.rowNumber)).length;
 root.innerHTML='<div class="import-summary"><span><strong>'+window._tsImportRows.length+'</strong> rows</span><span class="import-valid"><strong>'+readyCount+'</strong> ready</span><span class="import-invalid"><strong>'+errorCount+'</strong> need attention</span></div><div class="table-wrap"><table><thead><tr><th>Row</th><th>Item / supplier</th><th>Reference</th><th>Cost ex VAT</th><th>Result</th></tr></thead><tbody>'+sample.map(x=>'<tr><td>'+x.rowNumber+'</td><td>'+esc(x.mapped.name||x.mapped.supplier||'—')+'</td><td>'+esc(x.mapped.sku||x.mapped.product_sku||'—')+'</td><td>'+(x.mapped.unit_cost?('£'+esc(x.mapped.unit_cost)):'—')+'</td><td>'+(x.issues.length?'<span class="pill red">Error</span> '+esc(x.issues.join('; ')):'<span class="pill green">Ready</span>')+'</td></tr>').join('')+'</tbody></table></div>'+(all.length>12?'<p class="small muted">Showing first 12 rows of '+all.length+'. All rows are validated when you import.</p>':'')+(errorCount?'<details class="import-error-list"><summary>'+errorCount+' rows need attention</summary><ul>'+[...errorMap.values()].map(x=>'<li>Row '+x.rowNumber+': '+esc(x.issues.join('; '))+'</li>').join('')+'</ul></details>':'<p class="small muted">No validation errors found in this preview.</p>');
 if(button){button.disabled=!readyCount||tsImportIsReadOnly();button.textContent='Import '+readyCount+' valid row'+(readyCount===1?'':'s')}
}
function tsImportTemplate(){
 const headers={products:['name','category','sku','barcode','stock_unit','pack_size','content_quantity','content_unit','supplier','unit_cost_ex_vat','sale_price_inc_vat','reorder_level','par_level'],suppliers:['name','account_number','contact_name','email','phone','order_email','notes'],prices:['supplier','product_sku','unit_cost_ex_vat','pack_size','effective_date']}[window._tsImportDataset];
 const examples={products:['Tennent’s Lager 50L Keg','Lager','TEN-LAG-50','','keg','50L','50000','ml','Demo Drinks Wholesaler','118.00','4.80','1','3'],suppliers:['Example Drinks Wholesaler','ACC-001','Sales Contact','orders@example.co.uk','01234567890','orders@example.co.uk','Main drinks supplier'],prices:['Example Drinks Wholesaler','TEN-LAG-50','118.00','50L',new Date().toISOString().slice(0,10)]};
 const csv=[headers.join(','),examples[window._tsImportDataset].map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')].join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='tavernstack-'+window._tsImportDataset+'-template.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function tsImportCommit(){
 if(!tsCanManageImport())return toast('Owner or manager access required.');if(tsImportIsReadOnly())return toast('This workspace is read-only. Contact us to continue.');
 const result=tsImportValidateRows(),failed=new Set((window._tsImportErrors||[]).map(x=>x.rowNumber)),pending=result.valid.filter(x=>!failed.has(x.rowNumber));if(!pending.length)return toast('There are no valid rows left to import.');
 const button=document.getElementById('importCommit');if(button){button.disabled=true;button.textContent='Importing…'}
 let imported=0,updated=0;const errors=result.errors.slice();
 try{
  if(window._tsImportDataset==='products'){
   const {data:existing,error}=await db.from('products').select('id,sku,name,category').eq('workspace_id',workspace);if(error)throw error;
   const {data:supplierRows,error:supplierError}=await db.from('suppliers').select('id,name').eq('workspace_id',workspace);if(supplierError)throw supplierError;
   for(const item of pending){
    const r=item.mapped,payload={workspace_id:workspace,name:r.name,active:true,updated_at:new Date().toISOString()};
    ['category','sku','barcode','stock_unit','pack_size','content_unit'].forEach(k=>{if(r[k]!=='')payload[k]=r[k]});
    if(r.supplier){const supplier=supplierRows.find(x=>x.name.toLowerCase()===r.supplier.toLowerCase());if(!supplier){errors.push({...item,issues:['Supplier not found: '+r.supplier]});continue}payload.supplier_id=supplier.id}
    ['unit_cost','sale_price','reorder_level','par_level','content_quantity'].forEach(k=>{if(r[k]!=='')payload[k]=Number(r[k])});
    const skuMatches=r.sku?existing.filter(x=>x.sku&&x.sku.toLowerCase()===r.sku.toLowerCase()):[];
    const nameMatches=existing.filter(x=>x.name.toLowerCase()===r.name.toLowerCase()&&(!r.category||(x.category||'').toLowerCase()===r.category.toLowerCase()));
    if(skuMatches.length>1||(!skuMatches.length&&!r.category&&nameMatches.length>1)){errors.push({...item,issues:['This SKU or product name matches more than one existing item. Add a unique SKU or category.']});continue}
    const found=skuMatches[0]||nameMatches[0];
    const res=found?await db.from('products').update(payload).eq('id',found.id).eq('workspace_id',workspace):await db.from('products').insert(payload);
    if(res.error)errors.push({...item,issues:[res.error.message]});else{if(found)updated++;else imported++}
   }
  }else if(window._tsImportDataset==='suppliers'){
   const {data:existing,error}=await db.from('suppliers').select('id,name').eq('workspace_id',workspace);if(error)throw error;
   for(const item of result.valid){
    const r=item.mapped,payload={workspace_id:workspace,name:r.name,active:true};
    ['account_number','contact_name','email','phone','order_email','notes'].forEach(k=>{if(r[k]!=='')payload[k]=r[k]});
    const found=existing.find(x=>x.name.toLowerCase()===r.name.toLowerCase());
    const res=found?await db.from('suppliers').update(payload).eq('id',found.id).eq('workspace_id',workspace):await db.from('suppliers').insert(payload);
    if(res.error)errors.push({...item,issues:[res.error.message]});else{if(found)updated++;else imported++}
   }
  }else{
   const [{data:productRows,error:productError},{data:supplierRows,error:supplierError}]=await Promise.all([db.from('products').select('id,sku,name').eq('workspace_id',workspace),db.from('suppliers').select('id,name').eq('workspace_id',workspace)]);
   if(productError||supplierError)throw productError||supplierError;
   const priceRows=[];
   pending.forEach(item=>{
    const r=item.mapped,supplier=supplierRows.find(x=>x.name.toLowerCase()===r.supplier.toLowerCase()),product=productRows.find(x=>(x.sku||'').toLowerCase()===r.product_sku.toLowerCase());
    if(!supplier)item.issues=['Supplier not found: '+r.supplier];else if(!product)item.issues=['Product SKU not found: '+r.product_sku];
    if(item.issues.length){errors.push(item);return}
    priceRows.push({workspace_id:workspace,supplier_id:supplier.id,product_id:product.id,supplier_sku:r.product_sku,pack_size:r.pack_size||null,unit_cost:Number(r.unit_cost),effective_date:tsImportDateValue(r.effective_date)||today(),source:'import',created_by:user.id,updated_at:new Date().toISOString()});
   });
   if(priceRows.length){const {error}=await db.from('supplier_price_book').upsert(priceRows,{onConflict:'workspace_id,supplier_id,product_id,effective_date'});if(error)throw error;imported=priceRows.length}
  }
  window._tsImportErrors=errors;await load();tsImportRenderPreview();
  toast('Import finished: '+imported+' added, '+updated+' updated, '+errors.length+' skipped.');
 }catch(e){toast('Import could not finish: '+e.message);console.error(e)}
 finally{if(button){button.disabled=false;tsImportRenderPreview()}}
}
async function tsAddCatalogue(){
 if(!tsCanManageImport())return toast('Owner or manager access required.');if(tsImportIsReadOnly())return toast('This workspace is read-only. Contact us to continue.');
 const selected=[...document.querySelectorAll('.uk-catalogue-check:checked')].map(x=>ukPubCatalogue[Number(x.value)]).filter(Boolean);
 if(!selected.length)return toast('Select at least one catalogue item.');
 const {data:existing,error}=await db.from('products').select('name,category').eq('workspace_id',workspace);if(error)return toast(error.message);
 const rows=selected.filter(x=>!existing.some(p=>p.name.toLowerCase()===x.name.toLowerCase()&&(p.category||'').toLowerCase()===x.category.toLowerCase())).map((x,i)=>({workspace_id:workspace,name:x.name,category:x.category,stock_unit:x.stock_unit,pack_size:x.pack_size,unit_cost:0,sale_price:0,reorder_level:0,par_level:0,active:true,sort_order:existing.length+i}));
 if(!rows.length)return toast('All selected catalogue items are already in your product list.');
 const {data,error:insertError}=await db.from('products').insert(rows).select('id');if(insertError)return toast(insertError.message);
 await load();toast((data||[]).length+' catalogue items added. Add your own costs and selling prices in Inventory.');
}
function tsCatalogueSelectAll(value){document.querySelectorAll('.uk-catalogue-check').forEach(x=>x.checked=!!value)}
async function tsSeedDemoData(){
 if(!tsCanManageImport())return toast('Owner or manager access required.');if(tsImportIsReadOnly())return toast('This workspace is read-only. Contact us to continue.');
 if(!confirm('Add clearly labelled sample suppliers, products and stock levels to this trial workspace?'))return;
 const {data,error}=await db.rpc('seed_workspace_demo_data');if(error)return toast(error.message);
 toast('Demo data added: '+data.products+' products, '+data.suppliers+' suppliers and '+data.stock_levels+' stock levels.');
 await load();await render();
}
async function tsRemoveDemoData(){
 if(!tsCanManageImport())return toast('Owner or manager access required.');if(tsImportIsReadOnly())return toast('This workspace is read-only. Contact us to continue.');
 if(!confirm('Remove the sample data from this workspace? Any sample items already used in stocktakes, orders or movements will be archived so history is preserved.'))return;
 const {data,error}=await db.rpc('remove_workspace_demo_data');if(error)return toast(error.message);
 toast('Sample data removed. '+(data.products_archived||0)+' used products and '+(data.suppliers_archived||0)+' used suppliers were archived to preserve history.');
 await load();await render();
}
async function importPage(){
 if(!tsCanManageImport())return '<div class="notice error">Owner or manager access required.</div>';
 const {data:demoRows,error:demoError}=await db.from('demo_seed_records').select('record_type,record_id,archived_at').eq('workspace_id',workspace);
 if(demoError)return '<div class="notice error">'+esc(demoError.message)+'</div>';
 const activeDemo=(demoRows||[]).filter(x=>!x.archived_at).length,archivedDemo=(demoRows||[]).filter(x=>x.archived_at).length,isTrial=window.tsWorkspaceAccessState?.status==='trial',readOnly=tsImportIsReadOnly();
 const demoCard=(isTrial||activeDemo||archivedDemo)?'<div class="card import-demo-card"><div><div class="eyebrow">TRIAL SAMPLE DATA</div><h3>Try TavernStack with sample pub stock</h3><p class="small muted">'+(activeDemo?activeDemo+' active sample records are in this workspace.':archivedDemo?'Sample records have been removed from active lists; historical references are preserved.':'Load example suppliers, products and stock levels. All sample records are tracked separately so they can be removed in one click.')+'</p></div><div>'+(activeDemo?'<button class="soft" onclick="tsRemoveDemoData()" '+(readOnly?'disabled':'')+'>Remove sample data</button>':isTrial&&!archivedDemo?'<button class="primary" onclick="tsSeedDemoData()" '+(readOnly?'disabled':'')+'>Load sample data</button>':'')+'</div></div>':'';
 const groups={};ukPubCatalogue.forEach((x,i)=>(groups[x.category]||(groups[x.category]=[])).push({x,i}));
 const catalogueHtml=Object.entries(groups).map(([category,items])=>'<details class="catalogue-group"><summary>'+esc(category)+' <span class="small muted">'+items.length+' items</span></summary><div class="catalogue-items">'+items.map(({x,i})=>'<label class="catalogue-item"><input class="uk-catalogue-check" type="checkbox" value="'+i+'"><span><strong>'+esc(x.name)+'</strong><small>'+esc(x.stock_unit)+' · '+esc(x.pack_size)+'</small></span></label>').join('')+'</div></details>').join('');
 return (readOnly?'<div class="notice error">This workspace is read-only. Contact us to continue. You can still download templates and review your catalogue.</div>':'')+'<div class="welcome-panel"><div><div class="eyebrow">ONBOARDING & DATA</div><h2>Import and build your catalogue</h2><p>Bring in existing stock lists, supplier details and supplier prices. Map columns, preview every row and fix errors before committing.</p></div><div class="welcome-mark">⇧</div></div>'+demoCard+
 '<div class="card import-card"><div class="section"><h2>Import a CSV or spreadsheet</h2><span class="small muted">CSV, XLSX and XLS · costs ex VAT · selling prices inc VAT</span></div><div class="import-toolbar"><div><label for="importDataset">What are you importing?</label><select id="importDataset" onchange="tsImportSetDataset(this.value)"><option value="products">Stock items / products</option><option value="suppliers">Suppliers</option><option value="prices">Supplier prices</option></select></div><div><label for="importFile">Choose your file</label><input id="importFile" type="file" accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" onchange="tsImportHandleFile(this.files[0])"></div><div class="import-template"><label>Need a starting point?</label><button class="soft" onclick="tsImportTemplate()">Download CSV template</button></div></div><p id="import-file-status" class="small muted">Choose a file to begin. Your original file is not changed.</p><div id="importMapping"></div><div id="importPreview"><div class="empty">Your file preview will appear here.</div></div><div class="import-actions"><button id="importCommit" class="primary" disabled onclick="tsImportCommit()">Import valid rows</button><span class="small muted">Rows with errors are skipped and listed; valid rows can still be imported.</span></div></div>'+
 '<div class="card import-card"><div class="section"><h2>UK pub product catalogue</h2><span class="small muted">'+ukPubCatalogue.length+' common lines across drinks, snacks and food</span></div><p class="small muted">Choose the products your venue stocks. They are added as catalogue items with no cost or selling price set, so you can enter your own figures.</p><div class="catalogue-actions"><button class="soft" onclick="tsCatalogueSelectAll(true)">Select all</button><button class="soft" onclick="tsCatalogueSelectAll(false)">Clear selection</button><button class="primary" onclick="tsAddCatalogue()" '+(readOnly?'disabled':'')+'>Add selected items</button></div>'+catalogueHtml+'</div>';
}
window.tsImportAfterRender=function(){if(page==='import'){document.querySelectorAll('#importCommit,.catalogue-actions button').forEach(b=>{if(tsImportIsReadOnly())b.disabled=true});if(window._tsImportRows?.length){tsImportRenderMapping();tsImportRenderPreview()}else{tsImportRenderMapping();tsImportRenderPreview()}}};
