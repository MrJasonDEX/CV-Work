/* Stock valuation, stocktake variance and gross profit reporting. */
let stockValueReportData={};
function calculateStockVariance(openingQty,netMovementQty,soldSaleUnits,saleUnitsPerStockUnit,countedClosing,costPrice){
 const soldStockUnits=Number(soldSaleUnits||0)/Math.max(Number(saleUnitsPerStockUnit||1),0.000001);
 const theoreticalClosing=Number(openingQty||0)+Number(netMovementQty||0)-soldStockUnits;
 const varianceUnits=Number(countedClosing||0)-theoreticalClosing;
 return {soldStockUnits,theoreticalClosing,varianceUnits,varianceValue:costPrice==null?null:varianceUnits*Number(costPrice),variancePercent:theoreticalClosing?varianceUnits/theoreticalClosing*100:0};
}
function calculateGrossProfit(openingQty,purchasesQty,closingQty,costPrice,salesValue){
 const cogs=(Number(openingQty||0)+Number(purchasesQty||0)-Number(closingQty||0))*Number(costPrice||0),revenue=Number(salesValue||0);
 return {cogs,grossProfit:revenue-cogs,gpPercent:revenue?(revenue-cogs)/revenue*100:null};
}

async function renderStockValueReport(){
 if(!isManager())return '<div class="notice error">Manager access required.</div>';
 const today=new Date().toISOString().slice(0,10),month=new Date();month.setDate(1);
 return `<div class="section-head"><div><h2>Stock value & gross profit</h2><p class="muted small">Venue valuation, stocktake variance and GP% using imported till sales.</p></div><div class="toolbar"><button onclick="exportStockValueCsv()">Export CSV</button><button onclick="window.print()">Print</button></div></div><div class="card"><div class="form-grid"><div><label>From</label><input id="svFrom" type="date" value="${month.toISOString().slice(0,10)}"></div><div><label>To</label><input id="svTo" type="date" value="${today}"></div><div class="align-end"><button class="primary" onclick="loadStockValueReport()">Run report</button></div></div></div><div id="stockValueResults"><div class="empty">Loading stock value…</div></div>`;
}
async function loadStockValueReport(){
 const host=$("stockValueResults");if(!host)return;
 const from=$("svFrom").value,to=$("svTo").value;if(from&&to&&to<from)return toast("Choose a valid date range");
 const [lr,pr,ar,mr,ir,tr]=await Promise.all([
  db.from("stock_levels").select("product_id,quantity").eq("workspace_id",workspaceId),
  db.from("product_pricing").select("product_id,cost_price,sell_price,sale_units_per_stock_unit").eq("workspace_id",workspaceId),
  db.from("product_areas").select("product_id,area_id").eq("workspace_id",workspaceId),
  db.from("stock_movements").select("product_id,movement_type,quantity_delta,created_at,note").eq("workspace_id",workspaceId).gte("created_at",from+"T00:00:00Z").lte("created_at",to+"T23:59:59Z"),
  db.from("sales_imports").select("id,period_start,period_end").eq("workspace_id",workspaceId).lte("period_start",to).gte("period_end",from),
  db.from("stocktakes").select("id,type,status,started_at,completed_at").eq("workspace_id",workspaceId).eq("status","completed").gte("completed_at",from+"T00:00:00Z").lte("completed_at",to+"T23:59:59Z").order("completed_at",{ascending:false}).limit(2)
 ]);
 const err=[lr,pr,ar,mr,ir,tr].find(x=>x.error);if(err){host.innerHTML='<div class="notice error">'+esc(err.error.message)+'</div>';return;}
 const reportImports=(ir.data||[]).filter(i=>i.period_start<=to&&i.period_end>=from);
 const reportImportIds=reportImports.map(x=>x.id);
 const varianceImports=(ir.data||[]).filter(i=>tr.data?.length===2&&i.period_start<=new Date(tr.data[0].completed_at).toISOString().slice(0,10)&&i.period_end>=new Date(tr.data[1].completed_at).toISOString().slice(0,10));
 const varianceImportIds=varianceImports.map(x=>x.id);
 let sales=[];
 if(reportImportIds.length){const sr=await db.from("sales_lines").select("product_id,qty_sold,net_value,import_id").eq("workspace_id",workspaceId).in("import_id",reportImportIds);if(sr.error){host.innerHTML='<div class="notice error">'+esc(sr.error.message)+'</div>';return;}sales=sr.data||[];}
 const varianceSales=sales.filter(x=>varianceImportIds.includes(x.import_id));
 let counts=[];if((tr.data||[]).length){const cr=await db.from("stocktake_counts").select("stocktake_id,product_id,expected_qty,counted_qty,counted_at").in("stocktake_id",tr.data.map(x=>x.id));if(cr.error){host.innerHTML='<div class="notice error">'+esc(cr.error.message)+'</div>';return;}counts=cr.data||[];}
 const pricing=new Map((pr.data||[]).map(x=>[x.product_id,x])),levels=new Map((lr.data||[]).map(x=>[x.product_id,Number(x.quantity)])),areas=ar.data||[],movements=mr.data||[];
 const rows=products.map(p=>{const price=pricing.get(p.id),qty=levels.get(p.id)||0,cost=price&&Number(price.cost_price)>0?Number(price.cost_price):null;return {...p,qty,cost,value:cost===null?null:qty*cost,price};});
 const totalValue=rows.reduce((s,r)=>s+(r.value||0),0),missing=rows.filter(r=>r.cost===null);
 const byCategory={};rows.forEach(r=>{const k=r.category||"Uncategorised";byCategory[k]??={value:0,missing:0};if(r.value===null)byCategory[k].missing++;else byCategory[k].value+=r.value;});
 const areaNameResult=await db.from("storage_areas").select("id,name").eq("workspace_id",workspaceId);if(!areaNameResult.error)stocktakeAreas=areaNameResult.data||[];
 const byArea={};areas.forEach(a=>{const k=stocktakeAreasLabel(a.area_id);byArea[k]??={value:0,missing:0};const r=rows.find(x=>x.id===a.product_id);if(r){if(r.value===null)byArea[k].missing++;else byArea[k].value+=r.value;}});
 const assignedProducts=new Set(areas.map(a=>a.product_id));const unassignedRows=rows.filter(r=>!assignedProducts.has(r.id));if(unassignedRows.length){byArea.Unassigned??={value:0,missing:0};unassignedRows.forEach(r=>{if(r.value===null)byArea.Unassigned.missing++;else byArea.Unassigned.value+=r.value;});}
 const variances=[];
 if(tr.data?.length===2){const opening=tr.data[1],closing=tr.data[0],openMap=new Map(counts.filter(c=>c.stocktake_id===opening.id).map(c=>[c.product_id,Number(c.counted_qty)])),closeMap=new Map(counts.filter(c=>c.stocktake_id===closing.id&&c.counted_at).map(c=>[c.product_id,Number(c.counted_qty)]));const salesBy={};varianceSales.forEach(s=>salesBy[s.product_id]=(salesBy[s.product_id]||0)+Number(s.qty_sold));for(const p of products){if(!closeMap.has(p.id)||!openMap.has(p.id))continue;const mov=movements.filter(m=>m.product_id===p.id&&new Date(m.created_at)>new Date(opening.completed_at)&&new Date(m.created_at)<=new Date(closing.completed_at)&&!(m.note||"").includes(closing.id));const adjustment=mov.reduce((s,m)=>s+Number(m.quantity_delta),0);const saleUnits=Number(pricing.get(p.id)?.sale_units_per_stock_unit||1);const sold=(salesBy[p.id]||0)/saleUnits;const actual=closeMap.get(p.id),cost=pricing.get(p.id)?.cost_price,metrics=calculateStockVariance(openMap.get(p.id),adjustment,salesBy[p.id]||0,pricing.get(p.id)?.sale_units_per_stock_unit||1,actual,cost);variances.push({name:p.name,category:p.category,opening:openMap.get(p.id),adjustments:adjustment,sold:metrics.soldStockUnits,theoretical:metrics.theoreticalClosing,actual,variance:metrics.varianceUnits,cost:cost==null?null:Number(cost),value:metrics.varianceValue,percent:metrics.variancePercent});}}
 variances.sort((a,b)=>(a.value??0)-(b.value??0));
 const salesValue=sales.reduce((s,r)=>s+Number(r.net_value||0),0);
 const gpRows=[];
 if(tr.data?.length===2){const opening=tr.data[1],closing=tr.data[0],openMap=new Map(counts.filter(c=>c.stocktake_id===opening.id).map(c=>[c.product_id,Number(c.counted_qty)])),closeMap=new Map(counts.filter(c=>c.stocktake_id===closing.id&&c.counted_at).map(c=>[c.product_id,Number(c.counted_qty)]));for(const p of products){const price=pricing.get(p.id),soldSales=sales.filter(s=>s.product_id===p.id),revenue=soldSales.reduce((s,x)=>s+Number(x.net_value||0),0);if(!price||Number(price.cost_price)<=0||!openMap.has(p.id)||!closeMap.has(p.id)||!revenue)continue;const purchases=movements.filter(m=>m.product_id===p.id&&new Date(m.created_at)>new Date(opening.completed_at)&&new Date(m.created_at)<=new Date(closing.completed_at)&&Number(m.quantity_delta)>0&&m.movement_type==="delivery"&&!(m.note||"").includes(closing.id)).reduce((s,m)=>s+Number(m.quantity_delta),0);const gp=calculateGrossProfit(openMap.get(p.id),purchases,closeMap.get(p.id),price.cost_price,revenue);gpRows.push({name:p.name,category:p.category,revenue,cogs:gp.cogs,gp:gp.gpPercent});}}
 const gpByCategory={};gpRows.forEach(r=>{const k=r.category||"Uncategorised";gpByCategory[k]??={revenue:0,cogs:0};gpByCategory[k].revenue+=r.revenue;gpByCategory[k].cogs+=r.cogs;});
 stockValueReportData={rows,variances,gpRows};
 host.innerHTML=`<div class="metric-grid"><div class="metric-card"><span>Stock value</span><strong>${money(totalValue)}</strong><small>${missing.length} products with no cost set</small></div><div class="metric-card"><span>Sales value</span><strong>${money(salesValue)}</strong><small>${from} to ${to}</small></div><div class="metric-card"><span>GP%</span><strong>${gpRows.length?((gpRows.reduce((s,r)=>s+r.revenue-r.cogs,0)/Math.max(0.01,gpRows.reduce((s,r)=>s+r.revenue,0)))*100).toFixed(1)+"%":"—"}</strong><small>Requires two completed stocktakes</small></div></div>
 <div class="card"><h3>Stock value by category</h3>${Object.entries(byCategory).map(([k,v])=>`<div class="check-row"><span>${esc(k)}</span><strong>${money(v.value)} · ${v.missing} no cost</strong></div>`).join("")}</div><div class="card"><h3>Products without a cost price</h3>${missing.length?missing.map(p=>`<div class="check-row"><span>${esc(p.name)} · ${esc(p.category||"Uncategorised")}</span><strong>No cost set</strong></div>`).join(""):'<p class="muted">All active products have a cost price.</p>'}</div><div class="card"><h3>Stock value by area</h3>${Object.entries(byArea).map(([k,v])=>`<div class="check-row"><span>${esc(k)}</span><strong>${money(v.value)} · ${v.missing} no cost</strong></div>`).join("")||'<p class="muted">No area assignments.</p>'}<p class="muted small">A product assigned to more than one area is shown in each area; area totals are not additive.</p></div>
 <div class="card"><h3>Stocktake variance</h3>${variances.length?`<p class="muted small">Opening ${dateText(tr.data[1].completed_at)} → closing ${dateText(tr.data[0].completed_at)}</p><div class="table-wrap"><table><thead><tr><th>Product</th><th>Expected</th><th>Counted</th><th>Variance</th><th>£ impact</th><th>%</th></tr></thead><tbody>${variances.map(v=>`<tr><td>${esc(v.name)}</td><td>${v.theoretical.toFixed(2)}</td><td>${v.actual.toFixed(2)}</td><td>${v.variance.toFixed(2)}</td><td>${v.value===null?"No cost":money(v.value)}</td><td>${v.percent.toFixed(1)}%</td></tr>`).join("")}</tbody></table></div><strong>Net variance value: ${money(variances.reduce((s,v)=>s+(v.value||0),0))} · Total loss: ${money(Math.abs(variances.filter(v=>(v.value||0)<0).reduce((s,v)=>s+v.value,0)))}</strong>`:'<div class="empty">Complete two stocktakes to calculate a variance comparison.</div>'}</div>
 <div class="card"><h3>Gross profit by product</h3>${gpRows.length?`<div class="table-wrap"><table><thead><tr><th>Product</th><th>Sales</th><th>COGS</th><th>GP%</th></tr></thead><tbody>${gpRows.map(v=>`<tr><td>${esc(v.name)}</td><td>${money(v.revenue)}</td><td>${money(v.cogs)}</td><td>${v.gp.toFixed(1)}%</td></tr>`).join("")}</tbody></table></div><h4>By category</h4>${Object.entries(gpByCategory).map(([k,v])=>`<div class="check-row"><span>${esc(k)}</span><strong>${((v.revenue-v.cogs)/Math.max(.01,v.revenue)*100).toFixed(1)}%</strong></div>`).join("")}`:'<div class="empty">Import sales and complete two stocktakes to calculate GP%.</div>'}</div>`;
}
function stocktakeAreasLabel(id){return stocktakeAreas?.find(a=>a.id===id)?.name||"Unassigned";}
function exportStockValueCsv(){const d=stockValueReportData;const rows=[["STOCK VALUE"],["Product","Category","Quantity","Cost per stock unit","Stock value"],...(d.rows||[]).map(x=>[x.name,x.category,x.qty,x.cost??"No cost",x.value??"No cost"]),[],["STOCKTAKE VARIANCE"],["Product","Category","Opening","Adjustments","Sold stock units","Theoretical closing","Counted closing","Variance units","Variance value","Variance %"],...(d.variances||[]).map(x=>[x.name,x.category,x.opening,x.adjustments,x.sold,x.theoretical,x.actual,x.variance,x.value??"No cost",x.percent]),[],["GROSS PROFIT"],["Product","Category","Sales","COGS","GP%"],...(d.gpRows||[]).map(x=>[x.name,x.category,x.revenue,x.cogs,x.gp])];downloadCsv("bar-stock-ai-stock-value-reports.csv",rows);}

async function loadDashboardStocktakeCard(){
 const host=$("pageContent");if(!host||!isManager())return;
 const {data,error}=await db.from("stocktakes").select("id,completed_at").eq("workspace_id",workspaceId).eq("status","completed").order("completed_at",{ascending:false}).limit(1);
 if(error||!data?.length)return;
 const session=data[0],{data:counts}=await db.from("stocktake_counts").select("product_id,expected_qty,counted_qty").eq("stocktake_id",session.id).not("counted_at","is",null);
 const {data:prices}=await db.from("product_pricing").select("product_id,cost_price").eq("workspace_id",workspaceId);
 const pmap=new Map((prices||[]).map(p=>[p.product_id,Number(p.cost_price)]));
 const variance=(counts||[]).reduce((sum,c)=>sum+(pmap.has(c.product_id)?(Number(c.counted_qty)-Number(c.expected_qty))*pmap.get(c.product_id):0),0);
 let gpLabel="—";
 const {data:two}=await db.from("stocktakes").select("id,completed_at").eq("workspace_id",workspaceId).eq("status","completed").order("completed_at",{ascending:false}).limit(2);
 if(two?.length===2){
  const [ct,pr,im,mv]=await Promise.all([
   db.from("stocktake_counts").select("stocktake_id,product_id,counted_qty").in("stocktake_id",two.map(x=>x.id)).not("counted_at","is",null),
   db.from("product_pricing").select("product_id,cost_price").eq("workspace_id",workspaceId),
   db.from("sales_imports").select("id").eq("workspace_id",workspaceId).lte("period_start",new Date(two[0].completed_at).toISOString().slice(0,10)).gte("period_end",new Date(two[1].completed_at).toISOString().slice(0,10)),
   db.from("stock_movements").select("product_id,quantity_delta,movement_type,created_at").eq("workspace_id",workspaceId).gte("created_at",two[1].completed_at).lte("created_at",two[0].completed_at)
  ]);
  if(!ct.error&&!pr.error&&!im.error&&!mv.error&&im.data?.length){
   const sl=await db.from("sales_lines").select("product_id,net_value").eq("workspace_id",workspaceId).in("import_id",im.data.map(x=>x.id));
   if(!sl.error){
    const costMap=new Map(pr.data.filter(x=>Number(x.cost_price)>0).map(x=>[x.product_id,Number(x.cost_price)])),open=new Map(ct.data.filter(x=>x.stocktake_id===two[1].id).map(x=>[x.product_id,Number(x.counted_qty)])),close=new Map(ct.data.filter(x=>x.stocktake_id===two[0].id).map(x=>[x.product_id,Number(x.counted_qty)]));
    let revenue=0,cogs=0;
    for(const line of sl.data){const cost=costMap.get(line.product_id);if(cost===undefined||!open.has(line.product_id)||!close.has(line.product_id))continue;const purchases=mv.data.filter(x=>x.product_id===line.product_id&&x.movement_type==="delivery"&&Number(x.quantity_delta)>0).reduce((sum,x)=>sum+Number(x.quantity_delta),0);const gp=calculateGrossProfit(open.get(line.product_id),purchases,close.get(line.product_id),cost,line.net_value);revenue+=Number(line.net_value||0);cogs+=gp.cogs;}
    if(revenue>0)gpLabel=((revenue-cogs)/revenue*100).toFixed(1)+"%";
   }
  }
 }
 const card=document.createElement("section");card.className="card dashboard-stocktake-card";card.innerHTML='<div class="section-head"><div><h3>Last stocktake</h3><p class="muted small">'+esc(dateText(session.completed_at))+'</p></div><strong>'+money(variance)+'</strong></div><p class="muted small">Valued count variance · GP% '+gpLabel+'</p><button data-page="stock-value" onclick="go(this.dataset.page)">View stock & GP reports</button>';
 host.appendChild(card);
}
