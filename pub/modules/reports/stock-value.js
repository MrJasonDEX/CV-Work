/* Stock valuation, stocktake variance and gross profit reporting. */
let stockValueReportData={};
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
 const ids=(ir.data||[]).map(x=>x.id);let sales=[];
 if(ids.length){const sr=await db.from("sales_lines").select("product_id,qty_sold,net_value,import_id").eq("workspace_id",workspaceId).in("import_id",ids);if(sr.error){host.innerHTML='<div class="notice error">'+esc(sr.error.message)+'</div>';return;}sales=sr.data||[];}
 let counts=[];if((tr.data||[]).length){const cr=await db.from("stocktake_counts").select("stocktake_id,product_id,expected_qty,counted_qty,counted_at").in("stocktake_id",tr.data.map(x=>x.id));if(cr.error){host.innerHTML='<div class="notice error">'+esc(cr.error.message)+'</div>';return;}counts=cr.data||[];}
 const pricing=new Map((pr.data||[]).map(x=>[x.product_id,x])),levels=new Map((lr.data||[]).map(x=>[x.product_id,Number(x.quantity)])),areas=ar.data||[],movements=mr.data||[];
 const rows=products.map(p=>{const price=pricing.get(p.id),qty=levels.get(p.id)||0,cost=price?Number(price.cost_price):null;return {...p,qty,cost,value:cost===null?null:qty*cost,price};});
 const totalValue=rows.reduce((s,r)=>s+(r.value||0),0),missing=rows.filter(r=>r.cost===null);
 const byCategory={};rows.forEach(r=>{const k=r.category||"Uncategorised";byCategory[k]??={value:0,missing:0};if(r.value===null)byCategory[k].missing++;else byCategory[k].value+=r.value;});
 const byArea={};areas.forEach(a=>{const k=stocktakeAreasLabel(a.area_id);byArea[k]??={value:0,missing:0};const r=rows.find(x=>x.id===a.product_id);if(r){if(r.value===null)byArea[k].missing++;else byArea[k].value+=r.value;}});
 const variances=[];
 if(tr.data?.length===2){const opening=tr.data[1],closing=tr.data[0],openMap=new Map(counts.filter(c=>c.stocktake_id===opening.id).map(c=>[c.product_id,Number(c.counted_qty)])),closeMap=new Map(counts.filter(c=>c.stocktake_id===closing.id&&c.counted_at).map(c=>[c.product_id,Number(c.counted_qty)]));const salesBy={};sales.forEach(s=>salesBy[s.product_id]=(salesBy[s.product_id]||0)+Number(s.qty_sold));for(const p of products){if(!closeMap.has(p.id)||!openMap.has(p.id))continue;const mov=movements.filter(m=>m.product_id===p.id&&new Date(m.created_at)>new Date(opening.completed_at)&&new Date(m.created_at)<=new Date(closing.completed_at)&&!(m.note||"").includes(closing.id));const adjustment=mov.reduce((s,m)=>s+Number(m.quantity_delta),0);const saleUnits=Number(pricing.get(p.id)?.sale_units_per_stock_unit||1);const sold=(salesBy[p.id]||0)/saleUnits;const theoretical=openMap.get(p.id)+adjustment-sold,actual=closeMap.get(p.id),variance=actual-theoretical,cost=pricing.get(p.id)?.cost_price;variances.push({name:p.name,category:p.category,opening:openMap.get(p.id),adjustments:adjustment,sold,theoretical,actual,variance,cost:cost==null?null:Number(cost),value:cost==null?null:variance*Number(cost),percent:theoretical?variance/theoretical*100:0});}}
 variances.sort((a,b)=>(a.value??0)-(b.value??0));
 const salesValue=sales.reduce((s,r)=>s+Number(r.net_value||0),0);
 const gpRows=[];
 if(tr.data?.length===2){const opening=tr.data[1],closing=tr.data[0],openMap=new Map(counts.filter(c=>c.stocktake_id===opening.id).map(c=>[c.product_id,Number(c.counted_qty)])),closeMap=new Map(counts.filter(c=>c.stocktake_id===closing.id&&c.counted_at).map(c=>[c.product_id,Number(c.counted_qty)]));for(const p of products){const price=pricing.get(p.id),soldSales=sales.filter(s=>s.product_id===p.id),revenue=soldSales.reduce((s,x)=>s+Number(x.net_value||0),0);if(!price||!openMap.has(p.id)||!closeMap.has(p.id)||!revenue)continue;const purchases=movements.filter(m=>m.product_id===p.id&&new Date(m.created_at)>new Date(opening.completed_at)&&new Date(m.created_at)<=new Date(closing.completed_at)&&Number(m.quantity_delta)>0&&m.movement_type==="delivery"&&!(m.note||"").includes(closing.id)).reduce((s,m)=>s+Number(m.quantity_delta),0);const cogs=(openMap.get(p.id)+purchases-closeMap.get(p.id))*Number(price.cost_price);gpRows.push({name:p.name,category:p.category,revenue,cogs,gp:revenue?((revenue-cogs)/revenue)*100:null});}}
 const gpByCategory={};gpRows.forEach(r=>{const k=r.category||"Uncategorised";gpByCategory[k]??={revenue:0,cogs:0};gpByCategory[k].revenue+=r.revenue;gpByCategory[k].cogs+=r.cogs;});
 stockValueReportData={rows,variances,gpRows};
 host.innerHTML=`<div class="metric-grid"><div class="metric-card"><span>Stock value</span><strong>${money(totalValue)}</strong><small>${missing.length} products with no cost set</small></div><div class="metric-card"><span>Sales value</span><strong>${money(salesValue)}</strong><small>${from} to ${to}</small></div><div class="metric-card"><span>GP%</span><strong>${gpRows.length?((gpRows.reduce((s,r)=>s+r.revenue-r.cogs,0)/Math.max(0.01,gpRows.reduce((s,r)=>s+r.revenue,0)))*100).toFixed(1)+"%":"—"}</strong><small>Requires two completed stocktakes</small></div></div>
 <div class="card"><h3>Stock value by category</h3>${Object.entries(byCategory).map(([k,v])=>`<div class="check-row"><span>${esc(k)}</span><strong>${money(v.value)} · ${v.missing} no cost</strong></div>`).join("")}</div><div class="card"><h3>Stock value by area</h3>${Object.entries(byArea).map(([k,v])=>`<div class="check-row"><span>${esc(k)}</span><strong>${money(v.value)} · ${v.missing} no cost</strong></div>`).join("")||'<p class="muted">No area assignments.</p>'}</div>
 <div class="card"><h3>Stocktake variance</h3>${variances.length?`<p class="muted small">Opening ${dateText(tr.data[1].completed_at)} → closing ${dateText(tr.data[0].completed_at)}</p><div class="table-wrap"><table><thead><tr><th>Product</th><th>Expected</th><th>Counted</th><th>Variance</th><th>£ impact</th><th>%</th></tr></thead><tbody>${variances.map(v=>`<tr><td>${esc(v.name)}</td><td>${v.theoretical.toFixed(2)}</td><td>${v.actual.toFixed(2)}</td><td>${v.variance.toFixed(2)}</td><td>${v.value===null?"No cost":money(v.value)}</td><td>${v.percent.toFixed(1)}%</td></tr>`).join("")}</tbody></table></div><strong>Net variance value: ${money(variances.reduce((s,v)=>s+(v.value||0),0))}</strong>`:'<div class="empty">Complete two stocktakes to calculate a variance comparison.</div>'}</div>
 <div class="card"><h3>Gross profit by product</h3>${gpRows.length?`<div class="table-wrap"><table><thead><tr><th>Product</th><th>Sales</th><th>COGS</th><th>GP%</th></tr></thead><tbody>${gpRows.map(v=>`<tr><td>${esc(v.name)}</td><td>${money(v.revenue)}</td><td>${money(v.cogs)}</td><td>${v.gp.toFixed(1)}%</td></tr>`).join("")}</tbody></table></div><h4>By category</h4>${Object.entries(gpByCategory).map(([k,v])=>`<div class="check-row"><span>${esc(k)}</span><strong>${((v.revenue-v.cogs)/Math.max(.01,v.revenue)*100).toFixed(1)}%</strong></div>`).join("")}`:'<div class="empty">Import sales and complete two stocktakes to calculate GP%.</div>'}</div>`;
}
function stocktakeAreasLabel(id){return stocktakeAreas?.find(a=>a.id===id)?.name||"Unassigned";}
function exportStockValueCsv(){const r=stockValueReportData.rows||[];downloadCsv("bar-stock-ai-stock-value.csv",[["Product","Category","Quantity","Cost per stock unit","Stock value"],...r.map(x=>[x.name,x.category,x.qty,x.cost??"No cost",x.value??"No cost"])]);}

async function loadDashboardStocktakeCard(){
 const host=$("pageContent");if(!host||!isManager())return;
 const {data,error}=await db.from("stocktakes").select("id,completed_at").eq("workspace_id",workspaceId).eq("status","completed").order("completed_at",{ascending:false}).limit(1);
 if(error||!data?.length)return;
 const session=data[0],{data:counts}=await db.from("stocktake_counts").select("product_id,expected_qty,counted_qty").eq("stocktake_id",session.id).not("counted_at","is",null);
 const {data:prices}=await db.from("product_pricing").select("product_id,cost_price").eq("workspace_id",workspaceId);
 const pmap=new Map((prices||[]).map(p=>[p.product_id,Number(p.cost_price)]));
 const variance=(counts||[]).reduce((sum,c)=>sum+(pmap.has(c.product_id)?(Number(c.counted_qty)-Number(c.expected_qty))*pmap.get(c.product_id):0),0);
 const card=document.createElement("section");card.className="card dashboard-stocktake-card";card.innerHTML='<div class="section-head"><div><h3>Last stocktake</h3><p class="muted small">'+esc(dateText(session.completed_at))+'</p></div><strong>'+money(variance)+'</strong></div><p class="muted small">Valued count variance · GP% available in Stock value & GP report.</p><button onclick="go(\'stock-value\')">View stock & GP reports</button>';
 host.appendChild(card);
}
