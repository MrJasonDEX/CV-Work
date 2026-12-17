import { renderPageHeading } from "../../shared/page-heading.js";
import { UK_PUB_CATALOGUE } from "../../modules/catalog/uk-pub-catalogue.js";
import { parseCsv, suggestMapping, validateMappedRows, CSV_FIELDS, CSV_TEMPLATES } from "../../modules/imports/csv-import.js";
import { cacheStocktake, getCachedStocktake, queueOfflineCount, getPendingCounts, clearPendingCount, listCachedStocktakes } from "../../modules/offline/stocktake-offline.js";

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const gbp = value => new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(Number(value||0));
const qty = value => new Intl.NumberFormat("en-GB",{maximumFractionDigits:3}).format(Number(value||0));

export async function renderStockPage(root, client, companyId, venue, role) {
  const canManage = ["owner","admin","manager"].includes(role);
  if (!venue) {
    root.innerHTML = renderPageHeading("Stock & purchasing","Manage stock across your venues.") + '<div class="stock-empty-state"><i class="bi bi-shop"></i><h2>No venue assigned</h2><p>Ask an administrator to assign a venue to your account.</p></div>';
    return;
  }
  root.innerHTML = renderPageHeading("Stock & purchasing","Know what you have, what it costs and what needs ordered.") +
    '<div class="stock-toolbar"><div><small>CURRENT VENUE</small><strong>'+esc(venue.name)+'</strong></div><div><button class="stock-button stock-button--light" id="stock-refresh" type="button"><i class="bi bi-arrow-clockwise"></i> Refresh</button> '+(canManage?'<button class="stock-button" id="stock-add" type="button"><i class="bi bi-plus-lg"></i> Add stock item</button>':'')+'</div></div>'+
    '<p class="stock-feedback" id="stock-feedback" role="status" aria-live="polite"></p>'+
    '<div class="stock-summary" id="stock-summary"><div><span>Active items</span><strong>—</strong></div><div><span>Items to reorder</span><strong>—</strong></div><div><span>Stock value (ex VAT)</span><strong>—</strong></div></div>'+
    (canManage?'<section class="stock-panel" id="stock-add-panel" hidden><div class="stock-panel__heading"><div><h2>Add a stock item</h2><p>One shared catalogue across your company.</p></div><button class="stock-icon-button" id="stock-close" type="button" aria-label="Close"><i class="bi bi-x-lg"></i></button></div><form id="stock-product-form" class="stock-form">'+
    '<label>Item name<input name="name" required maxlength="140" placeholder="e.g. Tennents Lager 50L"></label><label>Category<input name="category" maxlength="60" value="General"></label><label>SKU / barcode<input name="sku" id="stock-sku" maxlength="80" placeholder="Scan or enter barcode"></label><div class="stock-form__actions"><button class="stock-button stock-button--light" type="button" id="stock-barcode-open"><i class="bi bi-upc-scan"></i> Scan barcode</button></div><label>Stock unit<input name="unit" required maxlength="24" value="unit" placeholder="bottle, keg, case"></label><label>Supplier<input name="supplier_name" maxlength="140" placeholder="Supplier name"></label><label>Recipe pack size<input name="recipe_base_quantity" type="number" min="0.001" step="0.001" placeholder="e.g. 700"></label><label>Pack basis<select name="recipe_base_unit"><option value="">Not set</option><option value="ml">Millilitres (ml)</option><option value="g">Grams (g)</option><option value="each">Each</option></select></label><label>Cost price (ex VAT)<input name="cost_price_ex_vat" type="number" min="0" step="0.0001" value="0"></label><label>Selling price (inc VAT)<input name="selling_price_inc_vat" type="number" min="0" step="0.0001" value="0"></label><label>VAT rate<select name="vat_rate"><option value="20">20%</option><option value="5">5%</option><option value="0">0%</option></select></label><div class="stock-form__actions"><button class="stock-button" type="submit">Save stock item</button></div></form></section>':'')+
    '<section class="stock-panel"><div class="stock-panel__heading"><div><h2>Inventory</h2><p>Stock on hand is tracked separately at each venue.</p></div><span class="stock-count" id="stock-count">— items</span></div><div class="stock-filters"><label class="stock-search"><i class="bi bi-search"></i><input id="stock-search" type="search" placeholder="Search stock items…" aria-label="Search stock items"></label><select id="stock-category" aria-label="Filter category"><option value="">All categories</option></select><select id="stock-status" aria-label="Filter stock"><option value="all">All stock</option><option value="low">Low stock</option><option value="out">Out of stock</option></select></div><div class="stock-table-wrap"><table class="stock-table"><thead><tr><th>Item</th><th>Supplier</th><th>On hand</th><th>Reorder at</th><th>Cost ex VAT</th><th>Sell inc VAT</th><th>Status</th></tr></thead><tbody id="stock-rows"><tr><td colspan="7" class="stock-empty">Loading inventory…</td></tr></tbody></table></div><div class="stock-mobile-list" id="stock-mobile-list"></div></section>'+
    (canManage?'<section class="stock-panel"><div class="stock-panel__heading"><div><h2>Import existing data</h2><p>Bring stock, suppliers and supplier prices into TavernStack from a CSV file.</p></div><span class="stock-count">CSV import</span></div><div class="csv-import-toolbar"><label>Import type<select id="csv-target"><option value="stock">Stock products</option><option value="suppliers">Suppliers</option><option value="prices">Supplier prices</option></select></label><label>Choose CSV file<input id="csv-file" type="file" accept=".csv,text/csv"></label><div class="csv-template-actions"><button class="stock-button stock-button--light" type="button" data-csv-template="stock">Stock template</button><button class="stock-button stock-button--light" type="button" data-csv-template="suppliers">Supplier template</button><button class="stock-button stock-button--light" type="button" data-csv-template="prices">Price template</button></div></div><div id="csv-import-workspace"><p class="stock-empty">Choose a CSV file to map its columns, preview the rows and check errors before importing.</p></div></section>'+
    '<section class="stock-panel"><div class="stock-panel__heading"><div><h2>UK pub starter catalogue</h2><p>Quickly add common UK bar, cellar, snack and food lines to your company catalogue.</p></div><span class="stock-count">'+UK_PUB_CATALOGUE.length+' products</span></div><div class="catalogue-toolbar"><label class="stock-search"><i class="bi bi-search"></i><input id="catalogue-search" type="search" placeholder="Find a product…" aria-label="Search starter catalogue"></label><button class="stock-button stock-button--light" type="button" id="catalogue-select-all">Select visible</button><button class="stock-button" type="button" id="catalogue-add-selected">Add selected</button></div><div id="catalogue-list" class="catalogue-list"></div><p class="stock-feedback" id="catalogue-feedback" role="status" aria-live="polite"></p></section>'
    :'')+'<section class="stock-panel"><div class="stock-panel__heading"><div><h2>Record a stock movement</h2><p>Log deliveries, wastage and adjustments.</p></div></div><form id="stock-movement-form" class="stock-movement-form"><label>Stock item<select name="product_id" id="movement-product" required><option value="">Choose an item</option></select></label><label>Movement<select name="movement_type"><option value="delivery">Delivery received (+)</option><option value="wastage">Wastage / breakage (−)</option><option value="adjustment">Stock correction (+)</option></select></label><label>Quantity<input name="quantity" type="number" min="0.001" step="0.001" required placeholder="0.000"></label><label>Note<input name="note" maxlength="500" placeholder="Optional reference"></label><button class="stock-button" type="submit">Record movement</button></form></section>'+
    '<section class="stock-panel"><div class="stock-panel__heading"><div><h2>Recent movements</h2><p>Latest stock activity at this venue.</p></div></div><div id="stock-movements"><p class="stock-empty">Loading movements…</p></div></section>'+

    '<section class="stock-panel"><div class="stock-panel__heading"><div><h2>Suppliers</h2><p>Supplier contacts, ordering preferences and live price book.</p></div><button class="stock-button stock-button--light" id="supplier-refresh" type="button"><i class="bi bi-arrow-clockwise"></i> Refresh</button></div><div id="supplier-feedback" class="stock-feedback" role="status" aria-live="polite"></div>' +
    (canManage?'<form id="supplier-form" class="stock-form supplier-form"><label>Supplier name<input name="name" required maxlength="160" placeholder="e.g. Booker Wholesale"></label><label>Contact name<input name="contact_name" maxlength="120"></label><label>Contact email<input name="contact_email" type="email" maxlength="254"></label><label>Contact phone<input name="contact_phone" maxlength="40"></label><label>Account number<input name="account_number" maxlength="80"></label><label>Ordering method<select name="ordering_method"><option value="email">Email</option><option value="phone">Phone</option><option value="whatsapp">WhatsApp</option><option value="portal">Supplier portal</option></select></label><label>Order email<input name="ordering_email" type="email" maxlength="254"></label><label>Order phone / WhatsApp<input name="ordering_phone" maxlength="40"></label><label>Portal URL<input name="ordering_url" type="url" maxlength="500" placeholder="https://"></label><label>Delivery days<input name="delivery_days" placeholder="Monday, Thursday"></label><label>Minimum order (£)<input name="minimum_order_value" type="number" min="0" step="0.01" value="0"></label><label>Delivery notes<input name="delivery_notes" maxlength="500"></label><div class="stock-form__actions"><button class="stock-button" type="submit">Add supplier</button></div></form>':'')+
    '<div id="supplier-list" class="supplier-list"><p class="stock-empty">Loading suppliers…</p></div><div class="supplier-pricebook"><h3>Supplier price book</h3>'+(canManage?'<form id="supplier-price-form" class="stock-movement-form"><label>Supplier<select name="supplier_id" id="price-supplier" required><option value="">Choose supplier</option></select></label><label>Product<select name="product_id" id="price-product" required><option value="">Choose product</option></select></label><label>Supplier product code<input name="supplier_product_code" maxlength="100" placeholder="Optional"></label><label>Pack description<input name="pack_description" maxlength="120" placeholder="e.g. 24 x 330ml"></label><label>Minimum quantity<input name="minimum_quantity" type="number" min="0.001" step="0.001" value="1"></label><label>Lead time (days)<input name="lead_days" type="number" min="0" max="365" step="1" value="0"></label><label>Unit cost (ex VAT)<input name="unit_cost_ex_vat" type="number" min="0" step="0.0001" required></label><label>VAT rate<select name="vat_rate"><option value="20">20%</option><option value="5">5%</option><option value="0">0%</option></select></label><button class="stock-button" type="submit">Save price</button></form>':'')+'<div id="supplier-price-list"><p class="stock-empty">Loading supplier prices…</p></div><div class="supplier-deals"><h3>Supplier deals & rebates</h3>'+(canManage?'<form id="supplier-deal-form" class="stock-form supplier-deal-form"><label>Supplier<select name="supplier_id" id="deal-supplier" required><option value="">Choose supplier</option></select></label><label>Product<select name="product_id" id="deal-product"><option value="">All products / supplier-wide</option></select></label><label>Deal title<input name="title" required maxlength="180" placeholder="Buy 10 kegs, get 1 free"></label><label>Deal type<select name="deal_type"><option value="buy_get_free">Buy X, get Y free</option><option value="discount_percent">Percentage discount</option><option value="rebate_per_unit">Rebate per unit (£)</option><option value="fixed_unit_price">Fixed unit price (£)</option></select></label><label>Buy quantity<input name="buy_quantity" type="number" min="0.001" step="0.001"></label><label>Free quantity<input name="free_quantity" type="number" min="0.001" step="0.001"></label><label>Discount %<input name="discount_percent" type="number" min="0" max="100" step="0.01"></label><label>Rebate per unit (£)<input name="rebate_per_unit" type="number" min="0" step="0.0001"></label><label>Fixed unit price (£)<input name="fixed_unit_price" type="number" min="0" step="0.0001"></label><label>Starts<input name="starts_on" type="date" required></label><label>Ends<input name="ends_on" type="date"></label><div class="stock-form__actions"><button class="stock-button" type="submit">Save deal</button></div></form>':'')+'<div id="supplier-deal-list"><p class="stock-empty">Loading deals…</p></div></div></div></section>' +
    '<section class="stock-panel"><div class="stock-panel__heading"><div><h2>Purchase orders</h2><p>Build an order, review the totals, then send it using your supplier’s preferred method.</p></div><span class="stock-count" id="purchase-order-count">— orders</span></div><div id="purchase-feedback" class="stock-feedback" role="status" aria-live="polite"></div>' +
    (canManage?'<form id="purchase-order-form" class="stock-form purchase-order-form"><label>Supplier<select name="supplier_id" id="po-supplier" required><option value="">Choose supplier</option></select></label><label>Expected delivery<input name="expected_delivery_date" type="date"></label><div id="po-line-items" class="po-line-items"><div class="po-line-row"><label>Product<select name="product_id" class="po-product" required><option value="">Choose product</option></select></label><label>Quantity<input name="ordered_quantity" class="po-quantity" type="number" min="0.001" step="0.001" required></label><label>Unit cost (ex VAT)<input name="unit_cost_ex_vat" class="po-cost" type="number" min="0" step="0.0001" required></label><label>VAT rate<select name="vat_rate" class="po-vat"><option value="20">20%</option><option value="5">5%</option><option value="0">0%</option></select></label></div></div><button class="stock-button stock-button--light" id="po-add-line" type="button"><i class="bi bi-plus-lg"></i> Add another product</button><label class="purchase-order-notes">Order notes<input name="notes" maxlength="1000" placeholder="Delivery instructions"></label><div class="purchase-order-suggestion" id="purchase-suggestions"></div><div class="stock-form__actions"><button class="stock-button" type="submit">Create draft order</button></div></form>':'')+
    '<div id="purchase-order-list"><p class="stock-empty">Loading purchase orders…</p></div></section>' +
    '<section class="stock-panel"><div class="stock-panel__heading"><div><h2>Stocktakes</h2><p>Count what is physically on the shelves and reconcile the difference.</p></div>'+(canManage?'<button class="stock-button" id="stocktake-start" type="button"><i class="bi bi-clipboard2-check"></i> Start stocktake</button>':'')+'</div><div id="stocktake-feedback" class="stock-feedback" role="status" aria-live="polite"></div><div id="stocktake-list"><p class="stock-empty">Loading stocktakes…</p></div><div id="stocktake-editor" hidden></div></section>'+'<div class="barcode-dialog" id="barcode-dialog" hidden><div class="barcode-dialog__panel" role="dialog" aria-modal="true" aria-labelledby="barcode-title"><div class="stock-panel__heading"><div><h2 id="barcode-title">Scan a product barcode</h2><p>Point the rear camera at the barcode. Product details are looked up from Open Food Facts.</p></div><button type="button" class="stock-icon-button" id="barcode-close" aria-label="Close scanner"><i class="bi bi-x-lg"></i></button></div><div id="barcode-reader"></div><p id="barcode-feedback" class="stock-feedback" role="status" aria-live="polite"></p></div></div>';

  const feedback=root.querySelector("#stock-feedback"), rows=root.querySelector("#stock-rows"), mobile=root.querySelector("#stock-mobile-list");
  const panel=root.querySelector("#stock-add-panel"), search=root.querySelector("#stock-search"), category=root.querySelector("#stock-category"), status=root.querySelector("#stock-status");
  let products=[], levels=new Map(), activeStocktake=null, csvImportState=null, barcodeScanner=null, barcodeTarget="product", offlineSyncHandler=null;
  const say=(message,ok=false)=>{feedback.textContent=message;feedback.classList.toggle("is-success",ok);};
  root.querySelector("#stock-refresh").addEventListener("click",load);
  root.querySelector("#stocktake-start")?.addEventListener("click",startStocktake);
  root.querySelector("#stock-add")?.addEventListener("click",()=>{panel.hidden=false;panel.scrollIntoView({behavior:"smooth",block:"nearest"});});
  root.querySelector("#stock-close")?.addEventListener("click",()=>panel.hidden=true);
  const csvWorkspace=root.querySelector("#csv-import-workspace");
  const csvTarget=root.querySelector("#csv-target"),csvFile=root.querySelector("#csv-file");
  root.querySelectorAll("[data-csv-template]").forEach(button=>button.addEventListener("click",()=>{
    const kind=button.dataset.csvTemplate,blob=new Blob([CSV_TEMPLATES[kind]],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="tavernstack-"+kind+"-template.csv";a.click();URL.revokeObjectURL(url);
  }));
  csvFile?.addEventListener("change",async()=>{
    const file=csvFile.files?.[0];if(!file)return;
    try{const parsed=parseCsv(await file.text());csvImportState={...parsed,type:csvTarget.value,mapping:suggestMapping(parsed.headers,CSV_FIELDS[csvTarget.value])};renderCsvMapping();}
    catch(error){csvWorkspace.innerHTML='<p class="stock-error" role="alert">'+esc(error.message)+'</p>';}
  });
  csvTarget?.addEventListener("change",()=>{if(csvImportState){csvImportState.type=csvTarget.value;csvImportState.mapping=suggestMapping(csvImportState.headers,CSV_FIELDS[csvTarget.value]);renderCsvMapping();}});
  function renderCsvMapping(){
    if(!csvImportState)return;
    const fields=CSV_FIELDS[csvImportState.type],mapping=csvImportState.mapping;
    csvWorkspace.innerHTML='<div class="csv-map-grid">'+fields.map(field=>'<label>'+esc(field.label)+(field.required?' <span aria-label="required">*</span>':'')+'<select data-csv-map="'+field.key+'"><option value="">Do not import</option>'+csvImportState.headers.map(h=>'<option value="'+esc(h)+'" '+(mapping[field.key]===h?'selected':'')+'>'+esc(h)+'</option>').join("")+'</select></label>').join("")+'</div><div class="csv-preview-head"><strong>Preview · '+csvImportState.rows.length+' rows</strong><span id="csv-valid-count"></span></div><div id="csv-preview"></div><div id="csv-errors"></div><button type="button" class="stock-button" id="csv-import-button">Import valid rows</button>';
    csvWorkspace.querySelectorAll("[data-csv-map]").forEach(select=>select.addEventListener("change",()=>{mapping[select.dataset.csvMap]=select.value;renderCsvPreview();}));
    csvWorkspace.querySelector("#csv-import-button").addEventListener("click",importCsvRows);
    renderCsvPreview();
  }
  function renderCsvPreview(){
    if(!csvImportState)return;
    const fields=CSV_FIELDS[csvImportState.type],checked=validateMappedRows(csvImportState.rows,fields,csvImportState.mapping,csvImportState.type);
    const requiredMissing=fields.filter(f=>f.required&&!csvImportState.mapping[f.key]);
    const invalid=checked.filter(row=>row.errors.length);
    csvWorkspace.querySelector("#csv-valid-count").textContent=(checked.length-invalid.length)+" valid · "+invalid.length+" with errors";
    csvWorkspace.querySelector("#csv-preview").innerHTML='<div class="stock-table-wrap"><table class="stock-table csv-preview-table"><thead><tr>'+fields.map(f=>'<th>'+esc(f.label)+'</th>').join("")+'<th>Check</th></tr></thead><tbody>'+checked.slice(0,8).map(row=>'<tr>'+fields.map(f=>'<td>'+esc(row.values[f.key])+'</td>').join("")+'<td>'+(row.errors.length?'<span class="stock-state stock-state--out">Error</span>':'<span class="stock-state stock-state--ok">Ready</span>')+'</td></tr>').join("")+'</tbody></table></div>';
    csvWorkspace.querySelector("#csv-errors").innerHTML=(requiredMissing.length?'<p class="stock-error">Map the required column(s): '+requiredMissing.map(f=>esc(f.label)).join(", ")+'.</p>':'')+(invalid.length?'<div class="csv-error-list"><strong>Rows to correct</strong>'+invalid.slice(0,20).map(row=>'<p>Row '+row.index+': '+esc(row.errors.join("; "))+'</p>').join("")+'</div>':'');
    csvWorkspace.querySelector("#csv-import-button").disabled=!!requiredMissing.length||checked.length===invalid.length;
  }
  async function importCsvRows(){
    const button=csvWorkspace.querySelector("#csv-import-button"),fields=CSV_FIELDS[csvImportState.type],checked=validateMappedRows(csvImportState.rows,fields,csvImportState.mapping,csvImportState.type);
    const valid=checked.filter(row=>!row.errors.length);if(!valid.length)return;
    button.disabled=true;button.textContent="Importing…";let imported=0,skipped=0;
    const get=(r,k)=>r.values[k]||"";
    if(csvImportState.type==="stock"){
      const existing=new Set(products.map(p=>p.name.trim().toLowerCase()));
      const rows=valid.filter(r=>{const name=get(r,"name").toLowerCase();if(existing.has(name)){skipped++;return false;}existing.add(name);return true;});
      const payload=rows.map(r=>({company_id:companyId,name:get(r,"name"),category:get(r,"category")||"General",sku:get(r,"sku")||null,unit:get(r,"unit")||"unit",supplier_name:get(r,"supplier_name")||null,cost_price_ex_vat:Number(get(r,"cost_price_ex_vat")||0),selling_price_inc_vat:Number(get(r,"selling_price_inc_vat")||0),vat_rate:Number(get(r,"vat_rate")||20),recipe_base_quantity:get(r,"recipe_base_quantity")?Number(get(r,"recipe_base_quantity")):null,recipe_base_unit:get(r,"recipe_base_unit")||null}));
      if(payload.length){const {data,error}=await client.from("stock_products").insert(payload).select("id");if(error){button.disabled=false;button.textContent="Import valid rows";csvWorkspace.querySelector("#csv-errors").innerHTML+='<p class="stock-error">'+esc(error.message)+'</p>';return;}const byName=new Map(payload.map((p,i)=>[p.name.toLowerCase(),data[i]?.id]));const stockRows=rows.map(r=>({company_id:companyId,venue_id:venue.id,product_id:byName.get(get(r,"name").toLowerCase()),quantity:Number(get(r,"quantity")||0),reorder_level:Number(get(r,"reorder_level")||0)})).filter(x=>x.product_id);if(stockRows.length){const result=await client.from("venue_stock").upsert(stockRows,{onConflict:"company_id,venue_id,product_id"});if(result.error){say("Products imported, but opening stock levels need attention: "+result.error.message);}}imported=payload.length;}
    }else if(csvImportState.type==="suppliers"){
      const existing=new Set(suppliers.map(p=>p.name.trim().toLowerCase()));
      const payload=valid.filter(r=>{const name=get(r,"name").toLowerCase();if(existing.has(name)){skipped++;return false;}existing.add(name);return true;}).map(r=>({company_id:companyId,name:get(r,"name"),contact_name:get(r,"contact_name")||null,contact_email:get(r,"contact_email")||null,contact_phone:get(r,"contact_phone")||null,account_number:get(r,"account_number")||null,ordering_method:["email","phone","whatsapp","portal"].includes(get(r,"ordering_method").toLowerCase())?get(r,"ordering_method").toLowerCase():"email",ordering_email:get(r,"ordering_email")||null,ordering_phone:get(r,"ordering_phone")||null,ordering_url:get(r,"ordering_url")||null,delivery_days:get(r,"delivery_days").split(/[;,|]/).map(x=>x.trim()).filter(Boolean),minimum_order_value:Number(get(r,"minimum_order_value")||0)}));
      if(payload.length){const {error}=await client.from("suppliers").insert(payload);if(error){button.disabled=false;button.textContent="Import valid rows";csvWorkspace.querySelector("#csv-errors").innerHTML+='<p class="stock-error">'+esc(error.message)+'</p>';return;}imported=payload.length;}
    }else{
      const [prodRes,suppRes]=await Promise.all([client.from("stock_products").select("id,name").eq("company_id",companyId),client.from("suppliers").select("id,name").eq("company_id",companyId)]);
      if(prodRes.error||suppRes.error){say((prodRes.error||suppRes.error).message);button.disabled=false;return;}
      const pmap=new Map(prodRes.data.map(p=>[p.name.trim().toLowerCase(),p.id])),smap=new Map(suppRes.data.map(p=>[p.name.trim().toLowerCase(),p.id]));
      const payload=[];
      for(const r of valid){const productId=pmap.get(get(r,"product_name").toLowerCase()),supplierId=smap.get(get(r,"supplier_name").toLowerCase());if(!productId||!supplierId){r.errors.push(!supplierId?"Supplier not found: "+get(r,"supplier_name"):"Product not found: "+get(r,"product_name"));skipped++;continue;}payload.push({company_id:companyId,supplier_id:supplierId,product_id:productId,supplier_product_code:get(r,"supplier_product_code")||null,pack_description:get(r,"pack_description")||null,unit_cost_ex_vat:Number(get(r,"unit_cost_ex_vat")),vat_rate:Number(get(r,"vat_rate")||20),minimum_quantity:Number(get(r,"minimum_quantity")||1),lead_days:Number(get(r,"lead_days")||0),is_active:true});}
      if(payload.length){const {error}=await client.from("supplier_product_prices").upsert(payload,{onConflict:"company_id,supplier_id,product_id"});if(error){button.disabled=false;button.textContent="Import valid rows";csvWorkspace.querySelector("#csv-errors").innerHTML+='<p class="stock-error">'+esc(error.message)+'</p>';return;}imported=payload.length;}
    }
    csvWorkspace.innerHTML='<p class="stock-success" role="status">Imported '+imported+' row(s). '+skipped+' duplicate or unmatched row(s) skipped.</p><button type="button" class="stock-button stock-button--light" id="csv-import-another">Import another file</button>';
    csvWorkspace.querySelector("#csv-import-another").addEventListener("click",()=>{csvImportState=null;csvFile.value="";csvWorkspace.innerHTML='<p class="stock-empty">Choose a CSV file to map its columns, preview the rows and check errors before importing.</p>';});
    await load();await loadSuppliers();
  }
  const catalogueHost=root.querySelector("#catalogue-list"),catalogueSearch=root.querySelector("#catalogue-search"),catalogueFeedback=root.querySelector("#catalogue-feedback");
  function renderCatalogue(){
    const term=catalogueSearch.value.trim().toLowerCase();
    const list=window.Fuse?new window.Fuse(UK_PUB_CATALOGUE,{keys:["name","category"],threshold:.35}).search(term).map(x=>x.item):(term?UK_PUB_CATALOGUE.filter(p=>(p.name+" "+p.category).toLowerCase().includes(term)):UK_PUB_CATALOGUE);
    catalogueHost.innerHTML=list.map(p=>'<label class="catalogue-item"><input type="checkbox" data-catalogue-sku="'+esc(p.sku)+'"><span><strong>'+esc(p.name)+'</strong><small>'+esc(p.category)+' · '+esc(p.unit)+'</small></span></label>').join("")||'<p class="stock-empty">No matching products.</p>';
  }
  catalogueSearch.addEventListener("input",renderCatalogue);renderCatalogue();
  root.querySelector("#catalogue-select-all").addEventListener("click",()=>catalogueHost.querySelectorAll("input[type=checkbox]").forEach(x=>x.checked=true));
  root.querySelector("#catalogue-add-selected").addEventListener("click",async()=>{
    const selected=[...catalogueHost.querySelectorAll("input:checked")].map(input=>UK_PUB_CATALOGUE.find(p=>p.sku===input.dataset.catalogueSku)).filter(Boolean);if(!selected.length){catalogueFeedback.textContent="Select at least one product.";return;}
    const button=root.querySelector("#catalogue-add-selected");button.disabled=true;
    const existing=new Set(products.map(p=>p.name.toLowerCase()));
    const fresh=selected.filter(p=>!existing.has(p.name.toLowerCase()));
    if(!fresh.length){catalogueFeedback.textContent="Those products are already in your catalogue.";button.disabled=false;return;}
    const {data,error}=await client.from("stock_products").insert(fresh.map(p=>({company_id:companyId,name:p.name,category:p.category,sku:p.sku,unit:p.unit}))).select("id");
    if(error){catalogueFeedback.textContent=error.message;button.disabled=false;return;}
    const stockRows=data.map(item=>({company_id:companyId,venue_id:venue.id,product_id:item.id,quantity:0,reorder_level:0}));
    const stockResult=await client.from("venue_stock").upsert(stockRows,{onConflict:"company_id,venue_id,product_id"});
    if(stockResult.error){catalogueFeedback.textContent="Products added; opening stock rows need attention: "+stockResult.error.message;}
    else catalogueFeedback.textContent="Added "+fresh.length+" products. Opening quantities are zero until you receive or count stock.";
    button.disabled=false;await load();
  });
  async function stopBarcodeScanner(){
    if(barcodeScanner){try{await barcodeScanner.stop();}catch{}try{await barcodeScanner.clear();}catch{}barcodeScanner=null;}
    root.querySelector("#barcode-dialog").hidden=true;
  }
  async function openBarcodeScanner(target="product"){
    barcodeTarget=target;const dialog=root.querySelector("#barcode-dialog"),feedback=root.querySelector("#barcode-feedback");dialog.hidden=false;feedback.textContent="Starting camera…";
    if(!window.Html5Qrcode){feedback.textContent="The barcode scanner library could not load. Refresh the page and try again.";return;}
    try{
      barcodeScanner=new window.Html5Qrcode("barcode-reader");
      await barcodeScanner.start({facingMode:"environment"},{fps:10,qrbox:{width:260,height:140},formatsToSupport:[window.Html5QrcodeSupportedFormats.EAN_13,window.Html5QrcodeSupportedFormats.EAN_8,window.Html5QrcodeSupportedFormats.UPC_A,window.Html5QrcodeSupportedFormats.UPC_E,window.Html5QrcodeSupportedFormats.CODE_128]},async code=>{
        feedback.textContent="Found barcode "+code+". Looking up product…";await stopBarcodeScanner();
        const form=root.querySelector("#stock-product-form");
        if(barcodeTarget==="stocktake"){
          const product=products.find(p=>p.sku===code),line=product&&root.querySelector('[data-count-line="'+product.id+'"]');
          if(line){const field=line.querySelector(".stocktake-count");if(field){field.focus();field.scrollIntoView({behavior:"smooth",block:"center"});stocktakeSay("Found "+product.name+". Enter the physical count.");}}
          else stocktakeSay("Barcode "+code+" is not in this venue's stock catalogue. Add it as a product first.");
          return;
        }
        if(form){
          const sku=form.querySelector('[name="sku"]'),name=form.querySelector('[name="name"]');if(sku)sku.value=code;
          try{const response=await fetch("https://world.openfoodfacts.org/api/v2/product/"+encodeURIComponent(code)+".json?fields=product_name,brands,quantity,categories");const result=await response.json();if(result.status===1&&result.product){const p=result.product;name.value=[p.brands,p.product_name].filter(Boolean).join(" ").trim();if(!name.value)name.value=p.product_name||"";const categoryField=form.querySelector('[name="category"]');if(categoryField&&p.categories)categoryField.value=p.categories.split(",")[0].trim();say("Product details found. Check the name and category before saving.",true);}else say("Barcode saved. No Open Food Facts match; enter the product name manually.");}catch{say("Barcode saved. Product lookup is temporarily unavailable.");}
          form.scrollIntoView({behavior:"smooth",block:"center"});
        }else{
          const product=products.find(p=>p.sku===code),line=product&&root.querySelector('[data-count-line="'+product.id+'"]');
          if(line){line.querySelector(".stocktake-count")?.focus();feedback.textContent="Found "+product.name+". Enter the count.";}
          else stocktakeSay("Barcode "+code+" is not in this venue's stock catalogue. Add it as a product first.");
        }
      });
      feedback.textContent="Camera ready. Hold the barcode inside the frame.";
    }catch(error){feedback.textContent="Camera unavailable: "+error.message+". Allow camera access and use HTTPS.";}
  }
  root.querySelector("#stock-barcode-open")?.addEventListener("click",()=>openBarcodeScanner("product"));
  root.querySelector("#barcode-close")?.addEventListener("click",stopBarcodeScanner);


  root.querySelector("#stock-product-form")?.addEventListener("submit",async event=>{
    event.preventDefault();const form=event.currentTarget,button=form.querySelector("button[type=submit]");button.disabled=true;
    const data=new FormData(form);
    const payload={company_id:companyId,name:String(data.get("name")).trim(),category:String(data.get("category")||"General").trim()||"General",sku:String(data.get("sku")||"").trim()||null,unit:String(data.get("unit")||"unit").trim(),supplier_name:String(data.get("supplier_name")||"").trim()||null,cost_price_ex_vat:Number(data.get("cost_price_ex_vat")||0),selling_price_inc_vat:Number(data.get("selling_price_inc_vat")||0),vat_rate:Number(data.get("vat_rate")||20),recipe_base_quantity:data.get("recipe_base_quantity")?Number(data.get("recipe_base_quantity")):null,recipe_base_unit:data.get("recipe_base_unit")||null};
    const {error}=await client.from("stock_products").insert(payload);button.disabled=false;
    if(error){say(error.message);return;}form.reset();form.elements.category.value="General";form.elements.unit.value="unit";form.elements.recipe_base_unit.value="";panel.hidden=true;say("Stock item added to the company catalogue.",true);await load();
  });
  root.querySelector("#stock-movement-form").addEventListener("submit",async event=>{
    event.preventDefault();const form=event.currentTarget,button=form.querySelector("button[type=submit]"),type=form.elements.movement_type.value,amount=Number(form.elements.quantity.value);
    if(!form.elements.product_id.value||!Number.isFinite(amount)||amount<=0)return;button.disabled=true;
    const {error}=await client.rpc("record_stock_movement",{p_company_id:companyId,p_venue_id:venue.id,p_product_id:form.elements.product_id.value,p_movement_type:type,p_quantity_change:type==="wastage"?-amount:amount,p_note:form.elements.note.value.trim()||null});
    button.disabled=false;if(error){say(error.message);return;}form.reset();say("Stock movement recorded.",true);await load();
  });
  [search,category,status].forEach(el=>{el.addEventListener("input",renderRows);el.addEventListener("change",renderRows);});

  const stocktakeFeedback=root.querySelector("#stocktake-feedback");
  const stocktakeSay=(message,ok=false)=>{stocktakeFeedback.textContent=message;stocktakeFeedback.classList.toggle("is-success",ok);};
  async function startStocktake(){
    const button=root.querySelector("#stocktake-start");button.disabled=true;
    const {data,error}=await client.rpc("create_stocktake",{p_company_id:companyId,p_venue_id:venue.id,p_notes:null});
    button.disabled=false;
    if(error){stocktakeSay(error.message);return;}
    stocktakeSay("Stocktake started. Enter the physical count for every item.",true);
    await loadStocktakes();await openStocktake(data);
  }
  async function loadStocktakes(){
    const host=root.querySelector("#stocktake-list");
    const {data,error}=await client.from("stocktakes").select("id,reference,status,notes,created_at,completed_at").eq("company_id",companyId).eq("venue_id",venue.id).order("created_at",{ascending:false}).limit(12);
    let items=data||[];
    if(error){if(!navigator.onLine){items=await listCachedStocktakes(companyId,venue.id).catch(()=>[]);}else{host.innerHTML='<p class="stock-empty">Stocktakes unavailable: '+esc(error.message)+'</p>';return;}}
    host.innerHTML=items.length?'<div class="stocktake-list">'+items.map(item=>'<div class="stocktake-list__row"><span><strong>'+esc(item.reference)+'</strong><small>'+esc(new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short"}).format(new Date(item.created_at)))+'</small></span><span class="stock-state stock-state--'+(item.status==="completed"?"ok":item.status==="draft"?"low":"out")+'">'+esc(item.status)+'</span><button class="stock-button stock-button--light" type="button" data-stocktake-open="'+item.id+'">'+(item.status==="draft"?"Continue":"View")+'</button></div>').join("")+'</div>':'<p class="stock-empty">No stocktakes yet. Start one to count this venue.</p>';
    host.querySelectorAll("[data-stocktake-open]").forEach(button=>button.addEventListener("click",()=>openStocktake(button.dataset.stocktakeOpen)));
  }
  async function openStocktake(id){
    const editor=root.querySelector("#stocktake-editor");editor.hidden=false;editor.innerHTML='<p class="stock-empty">Loading count sheet…</p>';
    let head=null,lines=[],headError=null,linesError=null;
    try{
      const [h,l]=await Promise.all([
        client.from("stocktakes").select("id,company_id,venue_id,reference,status,notes,created_at,completed_at").eq("id",id).maybeSingle(),
        client.from("stocktake_lines").select("id,product_id,expected_quantity,counted_quantity,stock_products(name,unit,category,sku)").eq("stocktake_id",id).order("product_id")
      ]);
      head=h.data;lines=l.data||[];headError=h.error;linesError=l.error;
    }catch(error){headError=error;}
    if(headError||linesError||!head){
      if(!navigator.onLine){try{const cached=await getCachedStocktake(id);if(cached){head=cached.head;lines=cached.lines;headError=null;linesError=null;}}catch(error){stocktakeSay(error.message);}}
    }
    if(headError||linesError||!head){editor.innerHTML='<p class="stock-empty">Could not open this stocktake. Reconnect to download the count sheet once before taking it offline.</p>';stocktakeSay((headError||linesError)?.message||"No offline copy is available.");return;}
    if(navigator.onLine){cacheStocktake(head,lines).catch(error=>stocktakeSay("Offline copy could not be saved: "+error.message));}
    const pendingCounts=await getPendingCounts(id).catch(()=>[]);
    const pendingMap=new Map(pendingCounts.map(x=>[x.product_id,x]));
    lines=lines.map(line=>pendingMap.has(line.product_id)?{...line,counted_quantity:pendingMap.get(line.product_id).quantity}:line);
    activeStocktake=head;
    const draft=head.status==="draft";
    const categories=[...new Set(lines.map(line=>line.stock_products?.category||"General"))].sort();
    editor.innerHTML='<div class="stocktake-editor__head"><div><h3>'+esc(head.reference)+'</h3><p>'+(draft?"Enter the physical quantity counted. Counts save automatically as you go.":"This stocktake is closed. Counts are read-only.")+'</p></div><span class="stock-state stock-state--'+(draft?"low":"ok")+'">'+esc(head.status)+'</span></div>'+(draft?'<div class="stocktake-progress"><div><strong id="stocktake-progress-label">0 of '+lines.length+' counted</strong><span class="stocktake-autosave" id="stocktake-autosave-status"><i class="bi bi-cloud-check"></i> Auto-save ready</span><span id="stocktake-progress-percent">0%</span></div><progress id="stocktake-progress-bar" max="'+lines.length+'" value="0"></progress></div><div class="stocktake-filters"><input type="search" id="stocktake-search" placeholder="Find an item…" aria-label="Search count sheet"><select id="stocktake-category"><option value="">All categories</option>'+categories.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join("")+'</select><button type="button" class="stock-button stock-button--light" id="stocktake-scan"><i class="bi bi-upc-scan"></i> Scan item</button><button type="button" class="stock-button stock-button--light" id="stocktake-next-uncounted"><i class="bi bi-skip-forward"></i> Next uncounted</button></div>':'')+'<div class="stock-table-wrap"><table class="stock-table stocktake-table"><thead><tr><th>Item</th><th>Expected</th><th>Counted</th><th>Difference</th>'+(draft?'<th>Save</th>':'')+'</tr></thead><tbody>'+lines.map(line=>'<tr data-count-line="'+line.product_id+'" data-count-category="'+esc(line.stock_products?.category||"General")+'"><td><strong>'+esc(line.stock_products?.name||"Stock item")+'</strong><small>'+esc(line.stock_products?.unit||"unit")+'</small></td><td>'+qty(line.expected_quantity)+'</td><td>'+(draft?'<div class="stocktake-stepper"><button type="button" data-step="-1" aria-label="Decrease count">−</button><input class="stocktake-count" inputmode="decimal" type="number" min="0" step="0.001" value="'+(line.counted_quantity??"")+'" aria-label="Count for '+esc(line.stock_products?.name||"item")+'" placeholder="0"><button type="button" data-step="1" aria-label="Increase count">+</button></div><small class="stocktake-save-status">'+(line.counted_quantity===null?"Not counted":"Saved")+'</small>':qty(line.counted_quantity))+'</td><td>'+(line.counted_quantity===null?"—":qty(Number(line.counted_quantity)-Number(line.expected_quantity)))+'</td>'+(draft?'<td><button class="stock-button stock-button--light" type="button" data-stocktake-save="'+line.product_id+'">Save now</button></td>':'')+'</tr>').join("")+'</tbody></table></div>'+(draft&&canManage?'<div class="stocktake-editor__actions"><button class="stock-button" id="stocktake-complete" type="button">Complete stocktake & update stock</button></div>':'');
    const saveTimers=new Map();
    function updateCountProgress(){
      const fields=[...editor.querySelectorAll(".stocktake-count")],saved=fields.filter(input=>input.dataset.saved==="true").length,total=lines.length;
      const bar=editor.querySelector("#stocktake-progress-bar"),label=editor.querySelector("#stocktake-progress-label"),percent=editor.querySelector("#stocktake-progress-percent");
      if(bar){bar.value=saved;label.textContent=saved+" of "+total+" counted";percent.textContent=(total?Math.round(saved/total*100):100)+"%";}
    }
    async function saveCount(productId,button){
      const row=editor.querySelector('[data-count-line="'+productId+'"]'),field=row?.querySelector(".stocktake-count"),status=row?.querySelector(".stocktake-save-status");
      if(!field||field.value===""||!Number.isFinite(Number(field.value))||Number(field.value)<0){if(status)status.textContent="Enter a count";return false;}
      if(button)button.disabled=true;if(status)status.textContent=navigator.onLine?"Saving…":"Saving on this device…";const autosave=editor.querySelector("#stocktake-autosave-status");if(autosave)autosave.innerHTML='<i class="bi bi-cloud-arrow-up"></i> Saving counts…';
      if(!navigator.onLine){
        try{await queueOfflineCount(id,productId,Number(field.value));}
        catch(error){if(button)button.disabled=false;if(status)status.textContent="Not saved";if(autosave)autosave.innerHTML='<i class="bi bi-exclamation-circle"></i> Save failed';stocktakeSay(error.message);return false;}
        if(button)button.disabled=false;field.dataset.saved="true";if(status)status.textContent="Saved offline · waiting to sync";if(button)button.textContent="Saved offline";if(autosave)autosave.innerHTML='<i class="bi bi-cloud-slash"></i> Saved on this device';
        const cells=row.querySelectorAll("td");if(cells[3])cells[3].textContent=qty(Number(field.value)-Number(cells[1].textContent.replace(/,/g,"")));
        updateCountProgress();stocktakeSay("Count saved on this device. It will sync when you reconnect.",true);return true;
      }
      const {error}=await client.rpc("save_stocktake_count",{p_stocktake_id:id,p_product_id:productId,p_counted_quantity:Number(field.value)});
      if(button)button.disabled=false;
      if(error){if(status)status.textContent="Not saved";if(autosave)autosave.innerHTML='<i class="bi bi-exclamation-circle"></i> Save failed';stocktakeSay(error.message);field.dataset.saved="false";updateCountProgress();return false;}
      await clearPendingCount(id,productId).catch(()=>{});
      field.dataset.saved="true";if(status)status.textContent="Saved";if(button)button.textContent="Saved";if(autosave)autosave.innerHTML='<i class="bi bi-cloud-check"></i> All changes saved';
      const cells=row.querySelectorAll("td");if(cells[3])cells[3].textContent=qty(Number(field.value)-Number(cells[1].textContent.replace(/,/g,"")));
      updateCountProgress();return true;
    }
    if(offlineSyncHandler)window.removeEventListener("online",offlineSyncHandler);
    offlineSyncHandler=async()=>{
      const pending=await getPendingCounts(id).catch(()=>[]);
      if(!pending.length)return;
      stocktakeSay("Connection restored. Syncing "+pending.length+" saved count(s)…");
      for(const item of pending){
        const result=await client.rpc("save_stocktake_count",{p_stocktake_id:id,p_product_id:item.product_id,p_counted_quantity:item.quantity});
        if(result.error){stocktakeSay("Some offline counts are still waiting to sync: "+result.error.message);return;}
        await clearPendingCount(id,item.product_id);
      }
      stocktakeSay("All offline counts have synced successfully.",true);
      await openStocktake(id);
    };
    window.addEventListener("online",offlineSyncHandler);
    editor.querySelectorAll(".stocktake-count").forEach(field=>{
      field.dataset.saved=field.value!==""?"true":"false";
      field.addEventListener("input",()=>{
        field.dataset.saved="false";const row=field.closest("tr"),status=row.querySelector(".stocktake-save-status");if(status)status.textContent="Unsaved";
        const productId=row.dataset.countLine;clearTimeout(saveTimers.get(productId));
        saveTimers.set(productId,setTimeout(()=>saveCount(productId),650));updateCountProgress();
      });
      field.addEventListener("change",()=>{const productId=field.closest("tr").dataset.countLine;clearTimeout(saveTimers.get(productId));saveCount(productId);});
    });
    editor.querySelectorAll("[data-step]").forEach(button=>button.addEventListener("click",()=>{
      const field=button.closest("tr").querySelector(".stocktake-count"),next=Math.max(0,Number(field.value||0)+Number(button.dataset.step));
      field.value=String(next);field.dispatchEvent(new Event("input",{bubbles:true}));
    }));
    editor.querySelectorAll("[data-stocktake-save]").forEach(button=>button.addEventListener("click",()=>saveCount(button.dataset.stocktakeSave,button)));
    const countSearch=editor.querySelector("#stocktake-search"),countCategory=editor.querySelector("#stocktake-category");
    function filterCountLines(){const q=(countSearch?.value||"").toLowerCase(),cat=countCategory?.value||"";editor.querySelectorAll("[data-count-line]").forEach(row=>{const name=row.querySelector("td")?.textContent.toLowerCase()||"";row.hidden=!!((q&&!name.includes(q))||(cat&&row.dataset.countCategory!==cat));});}
    countSearch?.addEventListener("input",filterCountLines);countCategory?.addEventListener("change",filterCountLines);
    editor.querySelector("#stocktake-scan")?.addEventListener("click",()=>openBarcodeScanner("stocktake"));
    editor.querySelector("#stocktake-next-uncounted")?.addEventListener("click",()=>{
      const next=[...editor.querySelectorAll("[data-count-line]")].find(row=>!row.hidden&&row.querySelector(".stocktake-count")?.value==="");
      if(!next){stocktakeSay("All visible items have a count. Change the filters to check another category.",true);return;}
      next.querySelector(".stocktake-count")?.focus();next.scrollIntoView({behavior:"smooth",block:"center"});
    });
    updateCountProgress();
    editor.querySelector("#stocktake-complete")?.addEventListener("click",async()=>{
      const button=editor.querySelector("#stocktake-complete");button.disabled=true;
      if(!navigator.onLine){button.disabled=false;stocktakeSay("Reconnect to sync all saved counts before completing this stocktake.");return;}
      const pending=[...editor.querySelectorAll(".stocktake-count")].filter(field=>field.value!==""&&field.dataset.saved!=="true");
      const saved=await Promise.all(pending.map(field=>saveCount(field.closest("tr").dataset.countLine)));
      if(saved.some(value=>!value)){button.disabled=false;stocktakeSay("Some counts have not saved yet. Check the count sheet and try again.");return;}
      const {error}=await client.rpc("complete_stocktake",{p_stocktake_id:id});
      button.disabled=false;
      if(error){stocktakeSay(error.message);return;}
      stocktakeSay("Stocktake completed. Stock levels and movement history have been updated.",true);
      editor.hidden=true;await load();await loadStocktakes();
    });
    editor.scrollIntoView({behavior:"smooth",block:"nearest"});
  }
  function renderRows(){
    const q=search.value.trim().toLowerCase(),cat=category.value,filter=status.value;
    const searchMatches=window.Fuse&&q?new window.Fuse(products,{keys:["name","category","sku","supplier_name"],threshold:.34}).search(q).map(result=>result.item):products;
    const visible=searchMatches.filter(p=>{const level=levels.get(p.id)||{quantity:0,reorder_level:0},low=Number(level.quantity)<=Number(level.reorder_level);return(!cat||p.category===cat)&&(filter==="all"||(filter==="low"&&low)||(filter==="out"&&Number(level.quantity)===0));});
    root.querySelector("#stock-count").textContent=visible.length+" items";
    const markup=visible.map(p=>{const l=levels.get(p.id)||{quantity:0,reorder_level:0},n=Number(l.quantity),r=Number(l.reorder_level),s=n===0?["Out of stock","out"]:n<=r?["Reorder","low"]:["In stock","ok"];return '<tr><td><strong>'+esc(p.name)+'</strong><small>'+esc(p.category)+' · '+esc(p.unit)+'</small></td><td>'+esc(p.supplier_name||"—")+'</td><td class="stock-number">'+qty(n)+' '+esc(p.unit)+'</td><td>'+qty(r)+'</td><td>'+gbp(p.cost_price_ex_vat)+'</td><td>'+gbp(p.selling_price_inc_vat)+'</td><td><span class="stock-state stock-state--'+s[1]+'">'+s[0]+'</span></td></tr>';}).join("");
    rows.innerHTML=markup||'<tr><td colspan="7" class="stock-empty">No stock items match these filters.</td></tr>';
    mobile.innerHTML=visible.map(p=>{const l=levels.get(p.id)||{quantity:0,reorder_level:0},n=Number(l.quantity),r=Number(l.reorder_level),s=n===0?["Out of stock","out"]:n<=r?["Reorder","low"]:["In stock","ok"];return '<article class="stock-mobile-card"><div><strong>'+esc(p.name)+'</strong><span class="stock-state stock-state--'+s[1]+'">'+s[0]+'</span></div><small>'+esc(p.category)+' · '+esc(p.supplier_name||"No supplier")+'</small><div class="stock-mobile-card__numbers"><span><b>'+qty(n)+'</b> '+esc(p.unit)+' on hand</span><span>'+gbp(p.cost_price_ex_vat)+' cost</span></div></article>';}).join("");
  }
  async function load(){
    rows.innerHTML='<tr><td colspan="7" class="stock-empty">Loading inventory…</td></tr>';
    const [a,b,c]=await Promise.all([
      client.from("stock_products").select("id,name,category,sku,unit,supplier_name,cost_price_ex_vat,selling_price_inc_vat,vat_rate").eq("company_id",companyId).eq("is_active",true).order("name"),
      client.from("venue_stock").select("product_id,quantity,reorder_level").eq("company_id",companyId).eq("venue_id",venue.id),
      client.from("stock_movements").select("id,product_id,movement_type,quantity_change,note,created_at,stock_products(name,unit)").eq("company_id",companyId).eq("venue_id",venue.id).order("created_at",{ascending:false}).limit(8)
    ]);
    if(a.error||b.error||c.error){say("Inventory could not be loaded: "+(a.error||b.error||c.error).message);rows.innerHTML='<tr><td colspan="7" class="stock-empty">Inventory is temporarily unavailable.</td></tr>';return;}
    products=a.data||[];levels=new Map((b.data||[]).map(x=>[x.product_id,x]));
    const categories=[...new Set(products.map(x=>x.category))].sort((x,y)=>x.localeCompare(y)),chosen=category.value;
    category.innerHTML='<option value="">All categories</option>'+categories.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join("");category.value=categories.includes(chosen)?chosen:"";
    const low=products.filter(p=>{const l=levels.get(p.id)||{quantity:0,reorder_level:0};return Number(l.quantity)<=Number(l.reorder_level);}).length;
    const value=products.reduce((sum,p)=>sum+Number((levels.get(p.id)||{}).quantity||0)*Number(p.cost_price_ex_vat||0),0);
    root.querySelector("#stock-summary").innerHTML='<div><span>Active items</span><strong>'+products.length+'</strong></div><div><span>Items to reorder</span><strong>'+low+'</strong></div><div><span>Stock value (ex VAT)</span><strong>'+gbp(value)+'</strong></div>';
    const select=root.querySelector("#movement-product"),selected=select.value;select.innerHTML='<option value="">Choose an item</option>'+products.map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join("");if(products.some(p=>p.id===selected))select.value=selected;
    const host=root.querySelector("#stock-movements"),moves=c.data||[];
    host.innerHTML=moves.length?'<div class="stock-movement-list">'+moves.map(m=>{const d=new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}).format(new Date(m.created_at)),sign=Number(m.quantity_change)>0?"+":"";return '<div class="stock-movement-row"><span class="stock-movement-icon"><i class="bi bi-arrow-left-right"></i></span><span><strong>'+esc(m.stock_products?.name||"Stock item")+'</strong><small>'+esc(m.movement_type.replaceAll("_"," "))+' · '+esc(d)+(m.note?" · "+esc(m.note):"")+'</small></span><b>'+sign+qty(m.quantity_change)+'</b></div>';}).join("")+'</div>':'<p class="stock-empty">No stock movements recorded yet.</p>';
    renderRows();
    await loadStocktakes();
  }

  const supplierFeedback=root.querySelector("#supplier-feedback");
  const purchaseFeedback=root.querySelector("#purchase-feedback");
  const supplierSay=(message,ok=false)=>{supplierFeedback.textContent=message;supplierFeedback.classList.toggle("is-success",ok);};
  const purchaseSay=(message,ok=false)=>{purchaseFeedback.textContent=message;purchaseFeedback.classList.toggle("is-success",ok);};
  let suppliers=[];
  root.querySelector("#supplier-refresh")?.addEventListener("click",loadSuppliers);
  root.querySelector("#supplier-form")?.addEventListener("submit",async event=>{
    event.preventDefault();const form=event.currentTarget,button=form.querySelector("button[type=submit]"),data=new FormData(form);button.disabled=true;
    const days=String(data.get("delivery_days")||"").split(",").map(x=>x.trim()).filter(Boolean);
    const payload={company_id:companyId,name:String(data.get("name")).trim(),contact_name:String(data.get("contact_name")||"").trim()||null,contact_email:String(data.get("contact_email")||"").trim()||null,contact_phone:String(data.get("contact_phone")||"").trim()||null,account_number:String(data.get("account_number")||"").trim()||null,ordering_method:data.get("ordering_method"),ordering_email:String(data.get("ordering_email")||"").trim()||null,ordering_phone:String(data.get("ordering_phone")||"").trim()||null,ordering_url:String(data.get("ordering_url")||"").trim()||null,delivery_days:days,minimum_order_value:Number(data.get("minimum_order_value")||0),delivery_notes:String(data.get("delivery_notes")||"").trim()||null};
    const {error}=await client.from("suppliers").insert(payload);button.disabled=false;if(error){supplierSay(error.message);return;}form.reset();supplierSay("Supplier added.",true);await loadSuppliers();
  });
  root.querySelector("#supplier-deal-form")?.addEventListener("submit",async event=>{
    event.preventDefault();const form=event.currentTarget,button=form.querySelector("button[type=submit]"),data=new FormData(form);button.disabled=true;
    const payload={company_id:companyId,supplier_id:data.get("supplier_id"),product_id:data.get("product_id")||null,title:String(data.get("title")).trim(),deal_type:data.get("deal_type"),buy_quantity:data.get("buy_quantity")?Number(data.get("buy_quantity")):null,free_quantity:data.get("free_quantity")?Number(data.get("free_quantity")):null,discount_percent:data.get("discount_percent")?Number(data.get("discount_percent")):null,rebate_per_unit:data.get("rebate_per_unit")?Number(data.get("rebate_per_unit")):null,fixed_unit_price:data.get("fixed_unit_price")?Number(data.get("fixed_unit_price")):null,starts_on:data.get("starts_on"),ends_on:data.get("ends_on")||null};
    const {error}=await client.from("supplier_deals").insert(payload);button.disabled=false;if(error){supplierSay(error.message);return;}form.reset();supplierSay("Supplier deal saved.",true);await loadSuppliers();
  });
  root.querySelector("#supplier-price-form")?.addEventListener("submit",async event=>{
    event.preventDefault();const form=event.currentTarget,button=form.querySelector("button[type=submit]"),data=new FormData(form);button.disabled=true;
    const payload={company_id:companyId,supplier_id:data.get("supplier_id"),product_id:data.get("product_id"),supplier_product_code:String(data.get("supplier_product_code")||"").trim()||null,pack_description:String(data.get("pack_description")||"").trim()||null,minimum_quantity:Number(data.get("minimum_quantity")||1),lead_days:Number(data.get("lead_days")||0),unit_cost_ex_vat:Number(data.get("unit_cost_ex_vat")),vat_rate:Number(data.get("vat_rate")||20)};
    const {error}=await client.from("supplier_product_prices").upsert(payload,{onConflict:"company_id,supplier_id,product_id"});button.disabled=false;
    if(error){supplierSay(error.message);return;}supplierSay("Supplier price saved and price history updated.",true);form.reset();await loadSuppliers();
  });
  const poLineHost=root.querySelector("#po-line-items");
  function populateProductSelect(select){const old=select.value;select.innerHTML='<option value="">Choose product</option>'+products.map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join("");select.value=old;}
  populateProductSelect(poLineHost?.querySelector(".po-product"));
  root.querySelector("#po-add-line")?.addEventListener("click",()=>{
    const row=document.createElement("div");row.className="po-line-row";
    row.innerHTML='<label>Product<select name="product_id" class="po-product" required><option value="">Choose product</option></select></label><label>Quantity<input name="ordered_quantity" class="po-quantity" type="number" min="0.001" step="0.001" required></label><label>Unit cost (ex VAT)<input name="unit_cost_ex_vat" class="po-cost" type="number" min="0" step="0.0001" required></label><label>VAT rate<select name="vat_rate" class="po-vat"><option value="20">20%</option><option value="5">5%</option><option value="0">0%</option></select></label><button class="stock-button stock-button--light po-remove-line" type="button" aria-label="Remove product"><i class="bi bi-trash"></i> Remove</button>';
    populateProductSelect(row.querySelector(".po-product"));poLineHost.append(row);
    row.querySelector(".po-remove-line").addEventListener("click",()=>row.remove());
  });
  poLineHost?.addEventListener("change",event=>{
    if(!event.target.matches(".po-product"))return;
    const p=products.find(x=>x.id===event.target.value),row=event.target.closest(".po-line-row");if(!p)return;
    row.querySelector(".po-cost").value=Number(p.cost_price_ex_vat||0).toFixed(4);row.querySelector(".po-vat").value=String(p.vat_rate??20);
    const level=levels.get(p.id)||{quantity:0,reorder_level:0},suggested=Math.max(0,Number(level.reorder_level)-Number(level.quantity));
    row.querySelector(".po-quantity").value=suggested>0?suggested:"";
  });
  root.querySelector("#purchase-order-form")?.addEventListener("submit",async event=>{
    event.preventDefault();const form=event.currentTarget,button=form.querySelector("button[type=submit]"),data=new FormData(form);
    const lineRows=[...form.querySelectorAll(".po-line-row")];
    const lines=lineRows.map(row=>({product_id:row.querySelector(".po-product").value,ordered_quantity:Number(row.querySelector(".po-quantity").value),unit_cost_ex_vat:Number(row.querySelector(".po-cost").value),vat_rate:Number(row.querySelector(".po-vat").value)}));
    if(!lines.length||lines.some(line=>!products.some(p=>p.id===line.product_id)||!Number.isFinite(line.ordered_quantity)||line.ordered_quantity<=0||!Number.isFinite(line.unit_cost_ex_vat)||line.unit_cost_ex_vat<0)){purchaseSay("Check every product, quantity and unit cost before creating the order.");return;}
    if(new Set(lines.map(x=>x.product_id)).size!==lines.length){purchaseSay("Each product can only appear once on an order. Combine its quantities into one line.");return;}
    button.disabled=true;
    const reference="PO-"+new Date().toISOString().slice(2,10).replaceAll("-","")+"-"+Math.random().toString(36).slice(2,6).toUpperCase();
    const {data:order,error}=await client.from("purchase_orders").insert({company_id:companyId,venue_id:venue.id,supplier_id:data.get("supplier_id"),reference,status:"draft",expected_delivery_date:data.get("expected_delivery_date")||null,notes:String(data.get("notes")||"").trim()||null}).select("id").single();
    if(error){button.disabled=false;purchaseSay(error.message);return;}
    const {error:lineError}=await client.from("purchase_order_lines").insert(lines.map(line=>({...line,company_id:companyId,purchase_order_id:order.id})));
    if(lineError){await client.from("purchase_orders").delete().eq("id",order.id);button.disabled=false;purchaseSay(lineError.message);return;}
    button.disabled=false;form.reset();poLineHost.innerHTML=poLineHost.firstElementChild.outerHTML;populateProductSelect(poLineHost.querySelector(".po-product"));purchaseSay("Draft "+reference+" created. Review it below before submitting.",true);await loadPurchaseOrders();
  });
  root.querySelector("#po-supplier")?.addEventListener("change",async event=>{
    const supplier=suppliers.find(x=>x.id===event.target.value),method=supplier?.ordering_method||"email";
    root.querySelector("#purchase-suggestions").textContent=supplier?"Preferred ordering: "+method+". Minimum order: "+gbp(supplier.minimum_order_value)+".": "";
  });
  root.querySelector("#po-product")?.addEventListener("change",event=>{
    const p=products.find(x=>x.id===event.target.value);if(!p)return;
    root.querySelector("#po-cost").value=Number(p.cost_price_ex_vat||0).toFixed(4);root.querySelector("#po-vat").value=String(p.vat_rate??20);
    const level=levels.get(p.id)||{quantity:0,reorder_level:0};const suggested=Math.max(0,Number(level.reorder_level)-Number(level.quantity));
    root.querySelector("#po-quantity").value=suggested>0?suggested:"";
  });
  async function loadSuppliers(){
    const [a,b,d,e]=await Promise.all([
      client.from("suppliers").select("id,name,contact_email,contact_phone,ordering_method,ordering_email,ordering_phone,ordering_url,delivery_days,minimum_order_value,is_active").eq("company_id",companyId).order("name"),
      client.from("supplier_product_prices").select("id,supplier_id,product_id,unit_cost_ex_vat,vat_rate,supplier_product_code,stock_products(name,unit),suppliers(name)").eq("company_id",companyId).eq("is_active",true).order("unit_cost_ex_vat"),
      client.from("supplier_deals").select("id,supplier_id,title,deal_type,product_id,buy_quantity,free_quantity,discount_percent,rebate_per_unit,fixed_unit_price,starts_on,ends_on,is_active,suppliers(name),stock_products(name)").eq("company_id",companyId).eq("is_active",true).order("starts_on",{ascending:false}),
      client.from("purchase_orders").select("supplier_id,status,expected_delivery_date,purchase_receipts(confirmed_at)").eq("company_id",companyId)
    ]);
    const host=root.querySelector("#supplier-list"),priceHost=root.querySelector("#supplier-price-list"),dealHost=root.querySelector("#supplier-deal-list");
    if(a.error){host.innerHTML='<p class="stock-empty">Suppliers unavailable: '+esc(a.error.message)+'</p>';return;}
    suppliers=a.data||[];
    const opts='<option value="">Choose supplier</option>'+suppliers.filter(x=>x.is_active).map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join("");
    ["#price-supplier","#po-supplier","#deal-supplier"].forEach(id=>{const el=root.querySelector(id);if(el){const old=el.value;el.innerHTML=opts;if(suppliers.some(x=>x.id===old))el.value=old;}});
    host.innerHTML=suppliers.length?'<div class="supplier-list__items">'+suppliers.map(x=>{const orders=(e.data||[]).filter(o=>o.supplier_id===x.id),received=orders.filter(o=>(o.purchase_receipts||[]).length&&o.expected_delivery_date),onTime=received.filter(o=>{const last=[...o.purchase_receipts].sort((a,b)=>new Date(b.confirmed_at)-new Date(a.confirmed_at))[0];return !o.expected_delivery_date||last.confirmed_at.slice(0,10)<=o.expected_delivery_date;});const score=received.length?Math.round(onTime.length/received.length*100)+"% on time":"No delivery history";return '<article class="supplier-card"><div><strong>'+esc(x.name)+'</strong><small>'+esc(x.ordering_method)+' · '+esc((x.delivery_days||[]).join(", ")||"Delivery days not set")+'</small></div><p>'+esc(x.contact_email||x.ordering_email||x.contact_phone||x.ordering_phone||"No contact details")+'</p><span>Minimum order '+gbp(x.minimum_order_value)+'</span><span>'+orders.length+' orders · '+score+'</span></article>';}).join("")+'</div>':'<p class="stock-empty">No suppliers yet. Add your first supplier above.</p>';
    if(b.error){priceHost.innerHTML='<p class="stock-empty">Price book unavailable: '+esc(b.error.message)+'</p>';return;}
    const prices=b.data||[],grouped=new Map();
    prices.forEach(p=>{if(!grouped.has(p.product_id))grouped.set(p.product_id,[]);grouped.get(p.product_id).push(p);});
    priceHost.innerHTML=prices.length?'<div class="supplier-price-list">'+[...grouped.values()].map(group=>{
      group.sort((x,y)=>Number(x.unit_cost_ex_vat)-Number(y.unit_cost_ex_vat));
      return '<div class="supplier-price-group"><strong>'+esc(group[0].stock_products?.name||"Stock item")+'</strong>'+group.map((p,i)=>'<div class="supplier-price-row"><span>'+esc(p.suppliers?.name||"Supplier")+(i===0?'<em class="supplier-cheapest"><i class="bi bi-check-circle-fill"></i> Cheapest</em>':'')+'<small>VAT '+qty(p.vat_rate)+'%</small></span><b>'+gbp(p.unit_cost_ex_vat)+' <small>ex VAT</small></b></div>').join("")+'</div>';
    }).join("")+'</div>':'<p class="stock-empty">No supplier prices recorded yet.</p>';
    const dealProduct=root.querySelector("#deal-product");
    if(dealProduct){const old=dealProduct.value;dealProduct.innerHTML='<option value="">All products / supplier-wide</option>'+products.map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join("");dealProduct.value=old;}
    if(d.error){dealHost.innerHTML='<p class="stock-empty">Deals unavailable: '+esc(d.error.message)+'</p>';}
    else{
      const deals=d.data||[];
      dealHost.innerHTML=deals.length?'<div class="supplier-deal-list">'+deals.map(deal=>{
        const price=prices.find(x=>x.supplier_id===deal.supplier_id&&x.product_id===deal.product_id),base=Number(price?.unit_cost_ex_vat||0);let effective=base;
        if(deal.deal_type==="buy_get_free"&&Number(deal.buy_quantity)+Number(deal.free_quantity)>0)effective=base*Number(deal.buy_quantity)/(Number(deal.buy_quantity)+Number(deal.free_quantity));
        if(deal.deal_type==="discount_percent")effective=base*(1-Number(deal.discount_percent)/100);
        if(deal.deal_type==="rebate_per_unit")effective=Math.max(0,base-Number(deal.rebate_per_unit));
        if(deal.deal_type==="fixed_unit_price")effective=Number(deal.fixed_unit_price);
        const valid=new Date(deal.starts_on+"T00:00:00")<=new Date()&&(!deal.ends_on||new Date(deal.ends_on+"T23:59:59")>=new Date());
        return '<article class="supplier-deal-row"><div><strong>'+esc(deal.title)+'</strong><small>'+esc(deal.suppliers?.name||"Supplier")+' · '+esc(deal.stock_products?.name||"All products")+'</small><small>'+esc(deal.starts_on)+(deal.ends_on?" – "+esc(deal.ends_on):" · No end date")+'</small></div><b>'+(base||deal.deal_type==="fixed_unit_price"?gbp(effective)+" effective / unit":"Price needed")+(valid?' · Active':' · Scheduled / expired')+'</b></article>';
      }).join("")+'</div>':'<p class="stock-empty">No supplier deals recorded yet.</p>';
    }
    const productSelect=root.querySelector("#price-product");
    if(productSelect){const old=productSelect.value;productSelect.innerHTML='<option value="">Choose product</option>'+products.map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join("");productSelect.value=old;}
    poLineHost?.querySelectorAll(".po-product").forEach(populateProductSelect);
  }
  async function loadPurchaseOrders(){
    const host=root.querySelector("#purchase-order-list");
    const {data,error}=await client.from("purchase_orders").select("id,supplier_id,reference,status,order_date,expected_delivery_date,notes,suppliers(name,ordering_method,ordering_email,ordering_phone,ordering_url),purchase_receipts(id,reference,confirmed_at,purchase_receipt_lines(accepted_quantity,damaged_quantity,short_quantity)),purchase_order_lines(id,product_id,ordered_quantity,received_quantity,damaged_quantity,short_quantity,unit_cost_ex_vat,vat_rate,stock_products(name,unit))").eq("company_id",companyId).eq("venue_id",venue.id).order("created_at",{ascending:false}).limit(20);
    if(error){host.innerHTML='<p class="stock-empty">Purchase orders unavailable: '+esc(error.message)+'</p>';return;}
    const orders=data||[];root.querySelector("#purchase-order-count").textContent=orders.length+" orders";
    host.innerHTML=orders.length?'<div class="purchase-order-list">'+orders.map(o=>{
      const lines=o.purchase_order_lines||[],net=lines.reduce((sum,l)=>sum+Number(l.ordered_quantity)*Number(l.unit_cost_ex_vat),0),vat=lines.reduce((sum,l)=>sum+Number(l.ordered_quantity)*Number(l.unit_cost_ex_vat)*Number(l.vat_rate)/100,0);
      return '<article class="purchase-order-card" data-order="'+o.id+'"><header><div><strong>'+esc(o.reference)+'</strong><small>'+esc(o.suppliers?.name||"Supplier")+' · '+esc(o.order_date)+'</small></div><span class="stock-state stock-state--'+(o.status==="received"?"ok":o.status==="cancelled"?"out":"low")+'">'+esc(o.status.replaceAll("_"," "))+'</span></header><div class="purchase-order-card__totals"><span>Net '+gbp(net)+'</span><span>VAT '+gbp(vat)+'</span><b>Total '+gbp(net+vat)+'</b></div><div class="purchase-order-card__lines">'+lines.map(l=>'<div><span>'+esc(l.stock_products?.name||"Item")+' · '+qty(l.ordered_quantity)+' '+esc(l.stock_products?.unit||"")+'</span><b>'+gbp(Number(l.ordered_quantity)*Number(l.unit_cost_ex_vat))+'</b></div>').join("")+'</div>'+((o.purchase_receipts||[]).length?'<div class="purchase-delivery-history"><strong>Delivery history</strong>'+(o.purchase_receipts||[]).map(receipt=>'<small>'+esc(receipt.reference)+' · '+esc(new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short"}).format(new Date(receipt.confirmed_at)))+'</small>').join("")+'</div>':'')+'<footer>'+(o.status==="draft"&&canManage?'<button class="stock-button" type="button" data-order-submit="'+o.id+'">Mark submitted</button>':'')+(["submitted","partially_received"].includes(o.status)&&canManage?'<button class="stock-button" type="button" data-order-receive="'+o.id+'">Receive delivery</button>':'')+(["submitted","partially_received","received"].includes(o.status)?'<button class="stock-button stock-button--light" type="button" data-order-copy="'+o.id+'">Copy order</button><button class="stock-button stock-button--light" type="button" data-order-send="'+o.id+'">Send order</button>':'')+(canManage?'<button class="stock-button stock-button--light" type="button" data-order-reorder="'+o.id+'">Reorder</button>':'')+(["draft","submitted","partially_received"].includes(o.status)&&canManage?'<button class="stock-button stock-button--light" type="button" data-order-cancel="'+o.id+'">Cancel</button>':'')+'</footer><div class="purchase-receive" id="receive-'+o.id+'" hidden></div></article>';
    }).join("")+'</div>':'<p class="stock-empty">No purchase orders yet. Create a draft above.</p>';
    host.querySelectorAll("[data-order-submit]").forEach(btn=>btn.addEventListener("click",async()=>{btn.disabled=true;const {error}=await client.rpc("set_purchase_order_status",{p_order_id:btn.dataset.orderSubmit,p_status:"submitted"});if(error){purchaseSay(error.message);btn.disabled=false;return;}purchaseSay("Order submitted. Use the supplier's preferred channel to send it.",true);await loadPurchaseOrders();}));
    host.querySelectorAll("[data-order-cancel]").forEach(btn=>btn.addEventListener("click",async()=>{if(!confirm("Cancel this purchase order?"))return;btn.disabled=true;const {error}=await client.rpc("set_purchase_order_status",{p_order_id:btn.dataset.orderCancel,p_status:"cancelled"});if(error){purchaseSay(error.message);btn.disabled=false;return;}await loadPurchaseOrders();}));
    host.querySelectorAll("[data-order-receive]").forEach(btn=>btn.addEventListener("click",()=>openReceipt(btn.dataset.orderReceive)));

    host.querySelectorAll("[data-order-copy],[data-order-send],[data-order-reorder]").forEach(btn=>btn.addEventListener("click",async()=>{
      const order=orders.find(x=>x.id===btn.closest("[data-order]").dataset.order);
      if(!order)return;
      const lines=order.purchase_order_lines||[];
      const body=["TavernStack purchase order "+order.reference,"Supplier: "+(order.suppliers?.name||"Supplier"),"Venue: "+venue.name,"Expected delivery: "+(order.expected_delivery_date||"As soon as possible"),"",...lines.map(l=>(l.stock_products?.name||"Item")+" — "+qty(l.ordered_quantity)+" "+(l.stock_products?.unit||"")+" @ "+gbp(l.unit_cost_ex_vat)+" ex VAT"),"", "Order total: "+gbp(lines.reduce((sum,l)=>sum+Number(l.ordered_quantity)*Number(l.unit_cost_ex_vat)*(1+Number(l.vat_rate)/100),0))+" inc VAT"].join("\n");
      if(btn.hasAttribute("data-order-copy")){try{await navigator.clipboard.writeText(body);purchaseSay("Order copied to clipboard.",true);}catch{purchaseSay("Clipboard access is unavailable on this browser.");}return;}
      if(btn.hasAttribute("data-order-reorder")){
        btn.disabled=true;
        const {data:newOrder,error}=await client.from("purchase_orders").insert({company_id:companyId,venue_id:venue.id,supplier_id:order.supplier_id||suppliers.find(x=>x.name===order.suppliers?.name)?.id,reference:"PO-"+new Date().toISOString().slice(2,10).replaceAll("-","")+"-"+Math.random().toString(36).slice(2,6).toUpperCase(),status:"draft",notes:"Reordered from "+order.reference}).select("id").single();
        if(error){purchaseSay(error.message);btn.disabled=false;return;}
        const newLines=lines.map(l=>({company_id:companyId,purchase_order_id:newOrder.id,product_id:l.product_id,ordered_quantity:l.ordered_quantity,unit_cost_ex_vat:l.unit_cost_ex_vat,vat_rate:l.vat_rate}));
        const {error:lineError}=await client.from("purchase_order_lines").insert(newLines);
        if(lineError){await client.from("purchase_orders").delete().eq("id",newOrder.id);purchaseSay(lineError.message);btn.disabled=false;return;}
        purchaseSay("A new draft has been created from "+order.reference+". Review it before submitting.",true);await loadPurchaseOrders();return;
      }
      const supplier=order.suppliers||{},method=supplier.ordering_method||"email";
      if(method==="whatsapp"&&supplier.ordering_phone){location.href="https://wa.me/"+supplier.ordering_phone.replace(/\D/g,"")+"?text="+encodeURIComponent(body);}
      else if(method==="portal"&&supplier.ordering_url){window.open(supplier.ordering_url,"_blank","noopener");}
      else if(method==="phone"&&supplier.ordering_phone){location.href="tel:"+supplier.ordering_phone.replace(/[^+0-9]/g,"");}
      else if(supplier.ordering_email){location.href="mailto:"+supplier.ordering_email+"?subject="+encodeURIComponent("Purchase order "+order.reference)+"&body="+encodeURIComponent(body);}
      else {try{await navigator.clipboard.writeText(body);purchaseSay("No saved supplier contact method. Order copied so you can send it manually.",true);}catch{purchaseSay("Add an ordering email or phone number to this supplier first.");}}
    }));

  }
  async function openReceipt(orderId){
    const card=root.querySelector('[data-order="'+orderId+'"]'),box=card.querySelector("#receive-"+orderId);
    const {data,error}=await client.from("purchase_order_lines").select("id,ordered_quantity,received_quantity,damaged_quantity,short_quantity,stock_products(name,unit)").eq("purchase_order_id",orderId);
    if(error){purchaseSay(error.message);return;}
    box.hidden=false;
    box.innerHTML='<h3>Confirm delivered quantities</h3><p>Only accepted quantities are added to stock. Damaged and short quantities are recorded separately.</p>'+data.filter(l=>Number(l.ordered_quantity)>Number(l.received_quantity)+Number(l.damaged_quantity)+Number(l.short_quantity)).map(l=>{
      const left=Number(l.ordered_quantity)-Number(l.received_quantity)-Number(l.damaged_quantity)-Number(l.short_quantity);
      return '<div class="receipt-line" data-receipt-line="'+l.id+'"><strong>'+esc(l.stock_products?.name||"Item")+' <small>Outstanding '+qty(left)+' '+esc(l.stock_products?.unit||"")+'</small></strong><label>Accepted<input type="number" min="0" max="'+left+'" step="0.001" value="'+left+'" data-accepted></label><label>Damaged<input type="number" min="0" max="'+left+'" step="0.001" value="0" data-damaged></label><label>Short<input type="number" min="0" max="'+left+'" step="0.001" value="0" data-short></label><label>Wrong item / notes<input type="text" maxlength="500" data-wrong placeholder="Optional"></label><label class="receipt-credit"><input type="checkbox" data-credit> Credit note needed</label><label class="receipt-photo">Damage photo<input type="file" accept="image/jpeg,image/png,image/webp" data-photo></label></div>';
    }).join("")+'<label class="receipt-notes">Delivery notes<input id="receipt-notes-'+orderId+'" maxlength="1000" placeholder="Delivery reference or notes"></label><button class="stock-button" type="button" data-confirm-receipt="'+orderId+'">Confirm delivery & update stock</button>';
    box.querySelector("[data-confirm-receipt]")?.addEventListener("click",async buttonEvent=>{
      const button=buttonEvent.currentTarget,lines=[];button.disabled=true;
      for(const row of box.querySelectorAll("[data-receipt-line]")){
        const accepted=Number(row.querySelector("[data-accepted]").value||0),damaged=Number(row.querySelector("[data-damaged]").value||0),short=Number(row.querySelector("[data-short]").value||0);
        const photo=row.querySelector("[data-photo]").files[0];let photoPath=null;
        if(photo){
          const safeName=photo.name.replace(/[^a-z0-9._-]/gi,"_"),path=companyId+"/"+venue.id+"/"+crypto.randomUUID()+"-"+safeName;
          const uploaded=await client.storage.from("tavernstack-delivery-evidence").upload(path,photo,{upsert:false,contentType:photo.type});
          if(uploaded.error){purchaseSay("Photo upload failed: "+uploaded.error.message);button.disabled=false;return;}photoPath=path;
        }
        if(accepted+damaged+short>0)lines.push({line_id:row.dataset.receiptLine,accepted_quantity:accepted,damaged_quantity:damaged,short_quantity:short,wrong_item_notes:row.querySelector("[data-wrong]").value,damage_photo_path:photoPath,credit_note_required:row.querySelector("[data-credit]").checked});
      }
      const {error}=await client.rpc("confirm_purchase_receipt",{p_order_id:orderId,p_lines:lines,p_notes:root.querySelector("#receipt-notes-"+orderId).value});
      button.disabled=false;if(error){purchaseSay(error.message);return;}purchaseSay("Delivery confirmed. Accepted stock and purchase costs have been updated.",true);await load();await loadPurchaseOrders();
    });
  }

  await load();
  await loadSuppliers();
  await loadPurchaseOrders();
}
