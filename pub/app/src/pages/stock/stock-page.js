import { renderPageHeading } from "../../shared/page-heading.js";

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
    '<label>Item name<input name="name" required maxlength="140" placeholder="e.g. Tennents Lager 50L"></label><label>Category<input name="category" maxlength="60" value="General"></label><label>SKU / product code<input name="sku" maxlength="80" placeholder="Optional"></label><label>Stock unit<input name="unit" required maxlength="24" value="unit" placeholder="bottle, keg, case"></label><label>Supplier<input name="supplier_name" maxlength="140" placeholder="Supplier name"></label><label>Cost price (ex VAT)<input name="cost_price_ex_vat" type="number" min="0" step="0.0001" value="0"></label><label>Selling price (inc VAT)<input name="selling_price_inc_vat" type="number" min="0" step="0.0001" value="0"></label><label>VAT rate<select name="vat_rate"><option value="20">20%</option><option value="5">5%</option><option value="0">0%</option></select></label><div class="stock-form__actions"><button class="stock-button" type="submit">Save stock item</button></div></form></section>':'')+
    '<section class="stock-panel"><div class="stock-panel__heading"><div><h2>Inventory</h2><p>Stock on hand is tracked separately at each venue.</p></div><span class="stock-count" id="stock-count">— items</span></div><div class="stock-filters"><label class="stock-search"><i class="bi bi-search"></i><input id="stock-search" type="search" placeholder="Search stock items…" aria-label="Search stock items"></label><select id="stock-category" aria-label="Filter category"><option value="">All categories</option></select><select id="stock-status" aria-label="Filter stock"><option value="all">All stock</option><option value="low">Low stock</option><option value="out">Out of stock</option></select></div><div class="stock-table-wrap"><table class="stock-table"><thead><tr><th>Item</th><th>Supplier</th><th>On hand</th><th>Reorder at</th><th>Cost ex VAT</th><th>Sell inc VAT</th><th>Status</th></tr></thead><tbody id="stock-rows"><tr><td colspan="7" class="stock-empty">Loading inventory…</td></tr></tbody></table></div><div class="stock-mobile-list" id="stock-mobile-list"></div></section>'+
    '<section class="stock-panel"><div class="stock-panel__heading"><div><h2>Record a stock movement</h2><p>Log deliveries, wastage and adjustments.</p></div></div><form id="stock-movement-form" class="stock-movement-form"><label>Stock item<select name="product_id" id="movement-product" required><option value="">Choose an item</option></select></label><label>Movement<select name="movement_type"><option value="delivery">Delivery received (+)</option><option value="wastage">Wastage / breakage (−)</option><option value="adjustment">Stock correction (+)</option></select></label><label>Quantity<input name="quantity" type="number" min="0.001" step="0.001" required placeholder="0.000"></label><label>Note<input name="note" maxlength="500" placeholder="Optional reference"></label><button class="stock-button" type="submit">Record movement</button></form></section>'+
    '<section class="stock-panel"><div class="stock-panel__heading"><div><h2>Recent movements</h2><p>Latest stock activity at this venue.</p></div></div><div id="stock-movements"><p class="stock-empty">Loading movements…</p></div></section>'+
    '<section class="stock-panel"><div class="stock-panel__heading"><div><h2>Stocktakes</h2><p>Count what is physically on the shelves and reconcile the difference.</p></div>'+(canManage?'<button class="stock-button" id="stocktake-start" type="button"><i class="bi bi-clipboard2-check"></i> Start stocktake</button>':'')+'</div><div id="stocktake-feedback" class="stock-feedback" role="status" aria-live="polite"></div><div id="stocktake-list"><p class="stock-empty">Loading stocktakes…</p></div><div id="stocktake-editor" hidden></div></section>';

  const feedback=root.querySelector("#stock-feedback"), rows=root.querySelector("#stock-rows"), mobile=root.querySelector("#stock-mobile-list");
  const panel=root.querySelector("#stock-add-panel"), search=root.querySelector("#stock-search"), category=root.querySelector("#stock-category"), status=root.querySelector("#stock-status");
  let products=[], levels=new Map(), activeStocktake=null;
  const say=(message,ok=false)=>{feedback.textContent=message;feedback.classList.toggle("is-success",ok);};
  root.querySelector("#stock-refresh").addEventListener("click",load);
  root.querySelector("#stocktake-start")?.addEventListener("click",startStocktake);
  root.querySelector("#stock-add")?.addEventListener("click",()=>{panel.hidden=false;panel.scrollIntoView({behavior:"smooth",block:"nearest"});});
  root.querySelector("#stock-close")?.addEventListener("click",()=>panel.hidden=true);

  root.querySelector("#stock-product-form")?.addEventListener("submit",async event=>{
    event.preventDefault();const form=event.currentTarget,button=form.querySelector("button[type=submit]");button.disabled=true;
    const data=new FormData(form);
    const payload={company_id:companyId,name:String(data.get("name")).trim(),category:String(data.get("category")||"General").trim()||"General",sku:String(data.get("sku")||"").trim()||null,unit:String(data.get("unit")||"unit").trim(),supplier_name:String(data.get("supplier_name")||"").trim()||null,cost_price_ex_vat:Number(data.get("cost_price_ex_vat")||0),selling_price_inc_vat:Number(data.get("selling_price_inc_vat")||0),vat_rate:Number(data.get("vat_rate")||20)};
    const {error}=await client.from("stock_products").insert(payload);button.disabled=false;
    if(error){say(error.message);return;}form.reset();form.elements.category.value="General";form.elements.unit.value="unit";panel.hidden=true;say("Stock item added to the company catalogue.",true);await load();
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
    if(error){host.innerHTML='<p class="stock-empty">Stocktakes unavailable: '+esc(error.message)+'</p>';return;}
    const items=data||[];
    host.innerHTML=items.length?'<div class="stocktake-list">'+items.map(item=>'<div class="stocktake-list__row"><span><strong>'+esc(item.reference)+'</strong><small>'+esc(new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short"}).format(new Date(item.created_at)))+'</small></span><span class="stock-state stock-state--'+(item.status==="completed"?"ok":item.status==="draft"?"low":"out")+'">'+esc(item.status)+'</span><button class="stock-button stock-button--light" type="button" data-stocktake-open="'+item.id+'">'+(item.status==="draft"?"Continue":"View")+'</button></div>').join("")+'</div>':'<p class="stock-empty">No stocktakes yet. Start one to count this venue.</p>';
    host.querySelectorAll("[data-stocktake-open]").forEach(button=>button.addEventListener("click",()=>openStocktake(button.dataset.stocktakeOpen)));
  }
  async function openStocktake(id){
    const editor=root.querySelector("#stocktake-editor");editor.hidden=false;editor.innerHTML='<p class="stock-empty">Loading count sheet…</p>';
    const [{data:head,error:headError},{data:lines,error:linesError}]=await Promise.all([
      client.from("stocktakes").select("id,reference,status,notes").eq("id",id).maybeSingle(),
      client.from("stocktake_lines").select("id,product_id,expected_quantity,counted_quantity,stock_products(name,unit)").eq("stocktake_id",id).order("product_id")
    ]);
    if(headError||linesError||!head){editor.innerHTML='<p class="stock-empty">Could not open this stocktake.</p>';stocktakeSay((headError||linesError)?.message||"Stocktake not found.");return;}
    activeStocktake=head;
    const draft=head.status==="draft";
    editor.innerHTML='<div class="stocktake-editor__head"><div><h3>'+esc(head.reference)+'</h3><p>'+ (draft?"Enter the physical quantity counted for each item. Save each line as you go.":"This stocktake is closed. Counts are read-only.")+'</p></div><span class="stock-state stock-state--'+(draft?"low":"ok")+'">'+esc(head.status)+'</span></div><div class="stock-table-wrap"><table class="stock-table"><thead><tr><th>Item</th><th>Expected</th><th>Counted</th><th>Difference</th>'+(draft?'<th></th>':'')+'</tr></thead><tbody>'+lines.map(line=>'<tr data-count-line="'+line.product_id+'"><td><strong>'+esc(line.stock_products?.name||"Stock item")+'</strong><small>'+esc(line.stock_products?.unit||"unit")+'</small></td><td>'+qty(line.expected_quantity)+'</td><td>'+(draft?'<input class="stocktake-count" type="number" min="0" step="0.001" value="'+(line.counted_quantity??"")+'" aria-label="Count for '+esc(line.stock_products?.name||"item")+'" placeholder="Enter count">':qty(line.counted_quantity))+'</td><td>'+(line.counted_quantity===null?"—":qty(Number(line.counted_quantity)-Number(line.expected_quantity)))+'</td>'+(draft?'<td><button class="stock-button stock-button--light" type="button" data-stocktake-save="'+line.product_id+'">Save</button></td>':'')+'</tr>').join("")+'</tbody></table></div>'+(draft&&canManage?'<div class="stocktake-editor__actions"><button class="stock-button" id="stocktake-complete" type="button">Complete stocktake & update stock</button></div>':'');
    editor.querySelectorAll("[data-stocktake-save]").forEach(button=>button.addEventListener("click",async()=>{
      const row=button.closest("tr"),field=row.querySelector(".stocktake-count"),value=field.value;
      if(value===""||!Number.isFinite(Number(value))||Number(value)<0){stocktakeSay("Enter a valid count of zero or more.");return;}
      button.disabled=true;
      const {error}=await client.rpc("save_stocktake_count",{p_stocktake_id:id,p_product_id:button.dataset.stocktakeSave,p_counted_quantity:Number(value)});
      button.disabled=false;
      if(error){stocktakeSay(error.message);return;}
      button.textContent="Saved";stocktakeSay("Count saved.",true);
    }));
    editor.querySelector("#stocktake-complete")?.addEventListener("click",async()=>{
      const button=editor.querySelector("#stocktake-complete");button.disabled=true;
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
    const visible=products.filter(p=>{const level=levels.get(p.id)||{quantity:0,reorder_level:0},low=Number(level.quantity)<=Number(level.reorder_level),hay=[p.name,p.category,p.sku,p.supplier_name].join(" ").toLowerCase();return(!q||hay.includes(q))&&(!cat||p.category===cat)&&(filter==="all"||(filter==="low"&&low)||(filter==="out"&&Number(level.quantity)===0));});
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
  await load();
}
