import { renderPageHeading } from "../../shared/page-heading.js";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const gbp=v=>new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(Number(v||0));
export async function renderReportsPage(root,client,companyId,venue,role){
 if(!venue){root.innerHTML=renderPageHeading("Reports","Understand performance and operational health.")+'<div class="reports-empty">No active venue is assigned.</div>';return;}
 let days=30,records={},chart=null;
 const dateFrom=()=>{const d=new Date();d.setDate(d.getDate()-days);return d.toISOString();};
 const dateOnly=()=>dateFrom().slice(0,10);
 const escText=v=>esc(v);
 const queries=[
  ["sales",()=>client.from("sales_imports").select("id,source_label,period_start,period_end,status,row_count,total_gross_sales,imported_at").eq("company_id",companyId).eq("venue_id",venue.id).gte("period_end",dateOnly()).order("period_end",{ascending:false})],
  ["waste",()=>client.from("waste_records").select("id,product_id,quantity,value_ex_vat,reason,recorded_at").eq("company_id",companyId).eq("venue_id",venue.id).gte("recorded_at",dateFrom()).order("recorded_at",{ascending:false})],
  ["movements",()=>client.from("stock_movements").select("id,product_id,movement_type,quantity_change,quantity_after,created_at").eq("company_id",companyId).eq("venue_id",venue.id).gte("created_at",dateFrom()).order("created_at",{ascending:false})],
  ["orders",()=>client.from("purchase_orders").select("id,reference,status,order_date,expected_delivery_date,purchase_order_lines(ordered_quantity,received_quantity,unit_cost_ex_vat)").eq("company_id",companyId).eq("venue_id",venue.id).gte("order_date",dateOnly()).order("order_date",{ascending:false})],
  ["cash",()=>client.from("cashup_records").select("business_date,till_total,cash_counted,card_total,variance,status").eq("company_id",companyId).eq("venue_id",venue.id).gte("business_date",dateOnly()).order("business_date",{ascending:false})],
  ["rota",()=>client.from("rota_shifts").select("id,starts_at,ends_at,break_minutes,status").eq("company_id",companyId).eq("venue_id",venue.id).gte("starts_at",dateFrom()).order("starts_at",{ascending:false})],
  ["checks",()=>client.from("compliance_checks").select("id,check_type,result,checked_at,next_due_on").eq("company_id",companyId).eq("venue_id",venue.id).gte("checked_at",dateFrom()).order("checked_at",{ascending:false})],
  ["tasks",()=>client.from("operational_tasks").select("id,status,priority,created_at,completed_at").eq("company_id",companyId).eq("venue_id",venue.id).gte("created_at",dateFrom())],
  ["temps",()=>client.from("temperature_logs").select("id,within_range,recorded_at").eq("company_id",companyId).eq("venue_id",venue.id).gte("recorded_at",dateFrom())]
 ];
 async function load(){
  const results=await Promise.all(queries.map(([,fn])=>fn()));
  results.forEach((r,i)=>{if(r.error)throw new Error(queries[i][0]+": "+r.error.message);records[queries[i][0]]=r.data||[];});
 }
 const dailySales=()=>{const map=new Map();for(const x of records.sales||[]){const d=x.period_end||x.period_start;if(!d)continue;map.set(d,(map.get(d)||0)+Number(x.total_gross_sales||0));}return [...map].sort((a,b)=>a[0].localeCompare(b[0])).slice(-14);};
 function exportCsv(){
  const sections=[["Sales imports",records.sales||[]],["Waste",records.waste||[]],["Stock movements",records.movements||[]],["Purchase orders",records.orders||[]],["Cash-ups",records.cash||[]],["Rota shifts",records.rota||[]],["Compliance checks",records.checks||[]],["Tasks",records.tasks||[]],["Temperature logs",records.temps||[]]];
  const lines=[];
  for(const [name,rows] of sections){lines.push([name]);if(!rows.length){lines.push(["No records"]);continue;}const cols=[...new Set(rows.flatMap(x=>Object.keys(x)))];lines.push(cols);for(const row of rows)lines.push(cols.map(k=>typeof row[k]==="object"?JSON.stringify(row[k]):row[k]??""));}
  const csv=lines.map(row=>row.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="tavernstack-venue-report-"+new Date().toISOString().slice(0,10)+".csv";a.click();URL.revokeObjectURL(url);
 }
 function drawChart(){
  const canvas=root.querySelector("#reports-sales-chart");if(!canvas)return;
  const values=dailySales(),labels=values.map(x=>new Date(x[0]+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short"}));
  if(window.Chart){if(chart)chart.destroy();chart=new window.Chart(canvas,{type:"bar",data:{labels,datasets:[{label:"Gross sales",data:values.map(x=>x[1]),backgroundColor:"#8c70d5",borderRadius:6}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,ticks:{callback:v=>"£"+v}},x:{grid:{display:false}}}}});}
  else canvas.insertAdjacentHTML("afterend",'<p class="reports-chart-fallback">Sales chart unavailable; CSV export is still available.</p>');
 }
 function draw(){
  const sales=(records.sales||[]).reduce((n,x)=>n+Number(x.total_gross_sales||0),0),waste=(records.waste||[]).reduce((n,x)=>n+Number(x.value_ex_vat||0),0),orders=(records.orders||[]).length,openOrders=(records.orders||[]).filter(x=>!["received","cancelled"].includes(x.status)).length;
  const variance=(records.cash||[]).reduce((n,x)=>n+Number(x.variance||0),0),checks=records.checks||[],fail=checks.filter(x=>x.result==="issue_found").length,temps=(records.temps||[]).filter(x=>!x.within_range).length,shifts=records.rota||[],hours=shifts.reduce((n,x)=>n+Math.max(0,(new Date(x.ends_at)-new Date(x.starts_at))/3600000-Number(x.break_minutes||0)/60),0),tasks=records.tasks||[],done=tasks.filter(x=>x.status==="completed").length;
  root.innerHTML=renderPageHeading("Reports & insights","A practical picture of sales, stock, labour and venue operations.")+
   '<div class="reports-toolbar"><label>Reporting period<select id="reports-period"><option value="7" '+(days===7?"selected":"")+'>Last 7 days</option><option value="30" '+(days===30?"selected":"")+'>Last 30 days</option><option value="90" '+(days===90?"selected":"")+'>Last 90 days</option></select></label><button class="reports-button" id="reports-export">Export report CSV</button><button class="reports-button reports-button--light" id="reports-refresh">Refresh</button></div>'+
   '<div class="reports-metrics"><article><span>Imported gross sales</span><strong>'+gbp(sales)+'</strong><small>'+records.sales.length+' sales import(s)</small></article><article><span>Recorded waste</span><strong>'+gbp(waste)+'</strong><small>Ex VAT</small></article><article><span>Purchase orders</span><strong>'+orders+'</strong><small>'+openOrders+' still open</small></article><article><span>Cash variance</span><strong>'+gbp(variance)+'</strong><small>Across '+records.cash.length+' cash-ups</small></article><article><span>Rota hours</span><strong>'+hours.toFixed(1)+'</strong><small>'+shifts.length+' shifts</small></article><article><span>Tasks completed</span><strong>'+done+'/'+tasks.length+'</strong><small>'+fail+' compliance issues · '+temps+' temperature exceptions</small></article></div>'+
   '<div class="reports-grid"><section class="reports-panel"><h2>Imported sales trend</h2><p>Gross sales from EPOS imports by period end date.</p><div class="reports-chart-wrap"><canvas id="reports-sales-chart" aria-label="Imported sales chart"></canvas></div></section><section class="reports-panel"><h2>Operational health</h2><div class="reports-health-row"><span>Compliance checks passed</span><strong>'+((checks.length-fail)+' / '+checks.length)+'</strong></div><div class="reports-health-row"><span>Temperature exceptions</span><strong>'+temps+'</strong></div><div class="reports-health-row"><span>Tasks completed</span><strong>'+done+' / '+tasks.length+'</strong></div><div class="reports-health-row"><span>Open purchase orders</span><strong>'+openOrders+'</strong></div></section></div>'+
   '<section class="reports-panel"><h2>Recent activity</h2><div class="reports-activity-list">'+(records.movements||[]).slice(0,8).map(x=>'<article><span>'+escText(x.movement_type)+'</span><small>'+new Date(x.created_at).toLocaleString("en-GB")+'</small><strong>'+Number(x.quantity_change)>0?'+':''+Number(x.quantity_change)+'</strong></article>').join("")+'</div></section>';
  drawChart();
 }
 root.addEventListener("change",async e=>{if(e.target.id==="reports-period"){days=Number(e.target.value);try{await load();draw();}catch(err){root.innerHTML='<div class="reports-empty">'+esc(err.message)+'</div>';}}});
 root.addEventListener("click",async e=>{if(e.target.closest("#reports-export"))exportCsv();if(e.target.closest("#reports-refresh")){const b=e.target.closest("#reports-refresh");b.disabled=true;try{await load();draw();}catch(err){root.innerHTML='<div class="reports-empty">'+esc(err.message)+'</div>';}}});
 try{await load();draw();}catch(err){root.innerHTML=renderPageHeading("Reports & insights","A practical picture of venue performance.")+'<div class="reports-empty">Could not load reports: '+esc(err.message)+'</div>';}
}
