
/* TavernStack staff self-service module */
function applyRoleNavigation(){
 const allowed=new Set(["dashboard","stocktake","mywork","rota","cashup","operations","handovers","maintenance","reports","ai_tools","cellar","training","tips","allergens","notifications"]);
 document.querySelectorAll(".nav [data-page]").forEach(b=>{b.hidden=!manager()&&!allowed.has(b.dataset.page)});
 document.querySelectorAll(".nav-label").forEach(l=>{let n=l.nextElementSibling,visible=false;while(n&&!n.classList.contains("nav-label")){if(n.matches("button")&&!n.hidden)visible=true;n=n.nextElementSibling}l.hidden=!visible});
}
async function staffDashboard(){
 const [cr,sr,ar]=await Promise.all([
 db.from("staff_clockings").select("*").eq("workspace_id",workspace).eq("venue_id",venue.id).eq("user_id",user.id).is("clock_out",null).maybeSingle(),
 db.from("rota_shifts").select("*").eq("workspace_id",workspace).eq("venue_id",venue.id).eq("member_user_id",user.id).eq("status","published").gte("shift_date",today()).order("shift_date").order("starts_at").limit(5),
 db.from("staff_announcements").select("*").eq("workspace_id",workspace).eq("published",true).or("venue_id.is.null,venue_id.eq."+venue.id).order("created_at",{ascending:false}).limit(5)
 ]);
 const current=cr.data,upcoming=sr.data||[],news=ar.data||[];
 return "<div class='welcome-panel'><div><div class='eyebrow'>YOUR STAFF SPACE · "+esc(venue?.name||"VENUE")+"</div><h2>Welcome back, "+esc((user.email||"team member").split("@")[0])+"</h2><p>Your shifts, time clock and updates in one place.</p></div><span class='welcome-mark'>TS</span></div>"+
 "<div class='grid dashboard-stats'><div class='card stat-card'><div class='stat-label'>TIME CLOCK</div><div class='stat'>"+(current?"On shift":"Off shift")+"</div><div class='small muted'>"+(current?"Started "+new Date(current.clock_in).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"}):"Remember to clock in when you arrive")+"</div><button class='primary' onclick='"+(current?"clockOut()":"clockIn()")+"'>"+(current?"Clock out":"Clock in")+"</button></div><div class='card stat-card'><div class='stat-label'>UPCOMING SHIFTS</div><div class='stat'>"+upcoming.length+"</div><div class='small muted'>Your published shifts</div><button class='text-action' onclick='go(\"rota\")'>View rota →</button></div><div class='card stat-card'><div class='stat-label'>STAFF UPDATES</div><div class='stat'>"+news.length+"</div><div class='small muted'>Latest announcements</div><button class='text-action' onclick='go(\"mywork\")'>Read updates →</button></div><div class='card stat-card'><div class='stat-label'>SHIFT CASH-UP</div><div class='stat'>£</div><div class='small muted'>Submit end-of-shift figures</div><button class='text-action' onclick='go(\"cashup\")'>Open cash-up →</button><button class='text-action' onclick='go(\"reports\")'>Record gross sales →</button></div></div>"+
 "<div class='grid two dashboard-bottom'><div><div class='section'><h2>My next shifts</h2><button class='text-action' onclick='go(\"rota\")'>Full rota →</button></div><div class='card'>"+(upcoming.map(x=>"<div class='row'><div><b>"+new Date(x.shift_date+"T12:00:00").toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"short"})+"</b><div class='small muted'>"+esc(x.role_title)+"</div></div><strong>"+x.starts_at.slice(0,5)+" – "+x.ends_at.slice(0,5)+"</strong></div>").join("")||"<div class='empty'>No upcoming published shifts yet.</div>")+"</div></div><div><div class='section'><h2>Latest updates</h2></div><div class='card'>"+(news.map(x=>"<div class='announcement "+esc(x.priority)+"'><span class='pill'>"+esc(x.priority)+"</span><b>"+esc(x.title)+"</b><p>"+esc(x.body)+"</p><small class='muted'>"+new Date(x.created_at).toLocaleDateString("en-GB")+"</small></div>").join("")||"<div class='empty'>No announcements at the moment.</div>")+"</div></div></div>";
}
async function myWorkPage(){
 const [r,c,a,reads]=await Promise.all([
 db.from("rota_shifts").select("*").eq("workspace_id",workspace).eq("venue_id",venue.id).eq("member_user_id",user.id).eq("status","published").gte("shift_date",today()).order("shift_date").order("starts_at").limit(30),
 db.from("staff_clockings").select("*").eq("workspace_id",workspace).eq("venue_id",venue.id).eq("user_id",user.id).order("clock_in",{ascending:false}).limit(20),
 db.from("staff_announcements").select("*").eq("workspace_id",workspace).eq("published",true).or("venue_id.is.null,venue_id.eq."+venue.id).order("created_at",{ascending:false}).limit(30),
 db.from("staff_announcement_reads").select("announcement_id").eq("workspace_id",workspace).eq("user_id",user.id)
 ]);
 if(r.error)return "<div class='notice error'>"+esc(r.error.message)+"</div>";
 const readSet=new Set((reads.data||[]).map(x=>x.announcement_id));
 return "<div class='section'><div><div class='eyebrow'>EMPLOYEE SELF-SERVICE</div><h2>My work</h2><p class='muted'>Your shifts, time records and pub updates.</p></div></div>"+
 "<div class='rota-toolbar'><button class='primary' onclick='go(\"rota\")'>View rota</button><button onclick='rotaRequest()'>Request time off</button><button onclick='go(\"cashup\")'>Submit cash-up</button></div>"+
 "<div class='section'><h2>My published shifts</h2></div><div class='card'>"+((r.data||[]).map(x=>"<div class='row'><div><b>"+new Date(x.shift_date+"T12:00:00").toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"})+"</b><div class='small muted'>"+esc(x.role_title)+" · "+esc(x.notes||"")+"</div></div><strong>"+x.starts_at.slice(0,5)+" – "+x.ends_at.slice(0,5)+"</strong></div>").join("")||"<div class='empty'>No published shifts assigned to you.</div>")+"</div>"+
 "<div class='section'><h2>Staff announcements</h2></div><div class='card'>"+((a.data||[]).map(x=>"<article class='announcement "+esc(x.priority)+"'><div class='row'><b>"+esc(x.title)+"</b><span class='pill'>"+esc(x.priority)+"</span></div><p>"+esc(x.body)+"</p><div class='row'><small class='muted'>"+new Date(x.created_at).toLocaleString("en-GB")+"</small>"+(readSet.has(x.id)?"<span class='pill green'>Acknowledged</span>":"<button class='soft' onclick='ackAnnouncement(\""+x.id+"\")'>Mark as read</button>")+"</div></article>").join("")||"<div class='empty'>No announcements have been published.</div>")+"</div>"+
 "<div class='section'><h2>My clocking history</h2></div><div class='table-wrap'><table><thead><tr><th>Clocked in</th><th>Clocked out</th><th>Break</th><th>Hours</th></tr></thead><tbody>"+((c.data||[]).map(x=>{const hrs=x.clock_out?(new Date(x.clock_out)-new Date(x.clock_in))/3600000-(x.break_minutes||0)/60:null;return "<tr><td>"+new Date(x.clock_in).toLocaleString("en-GB")+"</td><td>"+(x.clock_out?new Date(x.clock_out).toLocaleString("en-GB"):"<span class='pill green'>On shift</span>")+"</td><td>"+(x.break_minutes||0)+" min</td><td>"+(hrs===null?"—":hrs.toFixed(2))+"</td></tr>"}).join("")||"<tr><td colspan='4' class='empty'>No clocking records yet.</td></tr>")+"</tbody></table></div>";
}
async function clockIn(){
 const {data:open,error:check}=await db.from("staff_clockings").select("id").eq("workspace_id",workspace).eq("user_id",user.id).is("clock_out",null).maybeSingle();
 if(check)return toast(check.message);if(open)return toast("You are already clocked in at another venue or shift.");
 const note=prompt("Optional note for your clock-in:")||null;
 const {error}=await db.from("staff_clockings").insert({workspace_id:workspace,venue_id:venue.id,user_id:user.id,clock_in:new Date().toISOString(),clock_in_note:note});
 if(error)return toast(error.message);await render();toast("Clocked in successfully");
}
async function clockOut(){
 const {data:open,error:check}=await db.from("staff_clockings").select("id,clock_in,venue_id").eq("workspace_id",workspace).eq("user_id",user.id).is("clock_out",null).maybeSingle();
 if(check)return toast(check.message);if(!open)return toast("No open clocking found");
 const note=prompt("Optional shift handover note:")||null;const rawBreak=Number(prompt("Unpaid break minutes (0 if none):","0")||0);const breakMinutes=Number.isFinite(rawBreak)?Math.min(480,Math.max(0,Math.round(rawBreak))):0;
 const {error}=await db.from("staff_clockings").update({clock_out:new Date().toISOString(),clock_out_note:note,break_minutes:breakMinutes}).eq("id",open.id);
 if(error)return toast(error.message);await render();toast("Clocked out. Thanks for your shift.");
}
async function ackAnnouncement(id){
 const {error}=await db.from("staff_announcement_reads").insert({announcement_id:id,workspace_id:workspace,user_id:user.id});
 if(error&&error.code!=="23505")return toast(error.message);await render();toast("Announcement acknowledged");
}
async function cashupPage(){
 const {data,error}=await db.from("shift_cashups").select("*").eq("workspace_id",workspace).eq("venue_id",venue.id).order("trading_date",{ascending:false}).limit(50);
 if(error)return "<div class='notice error'>"+esc(error.message)+"</div>";const list=data||[];const memberRows=manager()?(await db.from("workspace_members").select("user_id,email").eq("workspace_id",workspace)).data||[]:[];const memberNames=new Map(memberRows.map(m=>[m.user_id,m.email||"Team member"]));
 return "<div class='section'><div><div class='eyebrow'>END OF SHIFT</div><h2>Shift cash-up</h2><p class='muted'>Record the figures from the till and cash count. Management can review discrepancies later.</p></div></div>"+
 "<div class='card'><h3>Submit shift figures</h3><div class='form-grid'><div><label>Trading date</label><input id='cuDate' type='date' value='"+today()+"'></div><div><label>Shift label</label><select id='cuLabel'><option>Day</option><option selected>Close</option><option>Late</option></select></div><div><label>Gross sales (£)</label><input id='cuGross' type='number' min='0' step='.01' value='0'></div><div><label>Refunds (£)</label><input id='cuRefunds' type='number' min='0' step='.01' value='0'></div><div><label>Expected cash (£)</label><input id='cuExpected' type='number' min='0' step='.01' value='0'></div><div><label>Counted cash (£)</label><input id='cuCounted' type='number' min='0' step='.01' value='0'></div><div><label>Card total (£)</label><input id='cuCard' type='number' min='0' step='.01' value='0'></div><div><label>Paid-outs (£)</label><input id='cuPaid' type='number' min='0' step='.01' value='0'></div><div class='full'><label>Notes / explanation for any difference</label><textarea id='cuNotes' placeholder='Explain any cash difference, refunds or issues...'></textarea></div></div><div class='notice' id='cashVariance'>Cash variance: £0.00</div><button class='primary' onclick='saveCashup()'>Submit cash-up</button></div>"+
 "<div class='section'><h2>"+(manager()?"Venue cash-up records":"My submitted cash-ups")+"</h2></div><div class='table-wrap'><table><thead><tr><th>Date</th><th>Shift</th><th>Gross</th><th>Expected cash</th><th>Counted</th><th>Variance</th><th>Status</th><th></th></tr></thead><tbody>"+(list.map(x=>{const v=Number(x.cash_counted)-Number(x.cash_expected);return "<tr><td>"+esc(x.trading_date)+"</td><td>"+esc(x.shift_label)+(manager()?"<div class='small muted'>"+esc(memberNames.get(x.recorded_by)||"Team member")+"</div>":"")+"</td><td>"+money(x.gross_sales)+"</td><td>"+money(x.cash_expected)+"</td><td>"+money(x.cash_counted)+"</td><td class='"+(Math.abs(v)>0.01?"negative":"positive")+"'>"+money(v)+"</td><td><span class='pill "+(x.status==="reviewed"?"green":"amber")+"'>"+esc(x.status)+"</span></td><td>"+(manager()&&x.status!=="reviewed"?"<button onclick='reviewCashup(\""+x.id+"\")'>Mark reviewed</button>":"")+"</td></tr>"}).join("")||"<tr><td colspan='8' class='empty'>No cash-ups recorded yet.</td></tr>")+"</tbody></table></div>";
}
function updateCashVariance(){const v=Number($("cuCounted")?.value||0)-Number($("cuExpected")?.value||0);if($("cashVariance"))$("cashVariance").textContent="Cash variance: "+money(v)}
async function saveCashup(){
 const v={workspace_id:workspace,venue_id:venue.id,trading_date:$("cuDate").value,shift_label:$("cuLabel").value,gross_sales:Number($("cuGross").value||0),refunds:Number($("cuRefunds").value||0),cash_expected:Number($("cuExpected").value||0),cash_counted:Number($("cuCounted").value||0),card_total:Number($("cuCard").value||0),paid_outs:Number($("cuPaid").value||0),notes:$("cuNotes").value,recorded_by:user.id,status:"submitted"};
 if(!v.trading_date)return toast("Choose a trading date");if([v.gross_sales,v.refunds,v.cash_expected,v.cash_counted,v.card_total,v.paid_outs].some(x=>x<0))return toast("Figures cannot be negative");
 const {error}=await db.from("shift_cashups").upsert(v,{onConflict:"workspace_id,venue_id,trading_date,shift_label,recorded_by"});if(error)return toast(error.message);await render();toast("Cash-up submitted to management");
}
async function reviewCashup(id){if(!manager()||!confirm("Mark this cash-up as reviewed?"))return;const status="reviewed";const {error}=await db.from("shift_cashups").update({status,reviewed_by:user.id,reviewed_at:new Date().toISOString()}).eq("id",id);if(error)return toast(error.message);await render();toast("Cash-up "+status)}
async function peoplePage(){
 if(!manager())return myWorkPage();
 const from=new Date();from.setDate(from.getDate()-14);
 const [clock,membersData,news]=await Promise.all([
 db.from("staff_clockings").select("*").eq("workspace_id",workspace).eq("venue_id",venue.id).gte("clock_in",from.toISOString()).order("clock_in",{ascending:false}).limit(200),
 db.from("workspace_members").select("user_id,email,role").eq("workspace_id",workspace),
 db.from("staff_announcements").select("*").eq("workspace_id",workspace).order("created_at",{ascending:false}).limit(20)
 ]);
 if(clock.error)return "<div class='notice error'>"+esc(clock.error.message)+"</div>";
 const names=new Map((membersData.data||[]).map(x=>[x.user_id,x.email||"Team member"]));
 return "<div class='section'><div><div class='eyebrow'>TEAM MANAGEMENT</div><h2>People & timesheets</h2><p class='muted'>Review clockings and publish updates to your team.</p></div></div>"+
 "<div class='card'><h3>Publish staff announcement</h3><label>Title</label><input id='annTitle' placeholder='e.g. Staff meeting on Thursday'><label>Message</label><textarea id='annBody' placeholder='Write the update for your team...'></textarea><div class='form-grid'><div><label>Priority</label><select id='annPriority'><option value='normal'>Normal</option><option value='important'>Important</option><option value='urgent'>Urgent</option></select></div><div><label>Audience</label><select id='annVenue'><option value='venue'>This venue</option><option value='all'>All venues</option></select></div></div><button class='primary' onclick='publishAnnouncement()'>Publish announcement</button></div>"+
 "<div class='section'><h2>Clockings · last 14 days</h2><button onclick='exportTimesheets()'>Export timesheets CSV</button></div><div class='table-wrap'><table><thead><tr><th>Team member</th><th>Clock in</th><th>Clock out</th><th>Break</th><th>Hours</th></tr></thead><tbody>"+((clock.data||[]).map(x=>{const h=x.clock_out?(new Date(x.clock_out)-new Date(x.clock_in))/3600000-(x.break_minutes||0)/60:null;return "<tr><td>"+esc(names.get(x.user_id)||"Team member")+"</td><td>"+new Date(x.clock_in).toLocaleString("en-GB")+"</td><td>"+(x.clock_out?new Date(x.clock_out).toLocaleString("en-GB"):"<span class='pill green'>Currently clocked in</span>")+"</td><td>"+x.break_minutes+"</td><td>"+(h===null?"—":h.toFixed(2))+"</td></tr>"}).join("")||"<tr><td colspan='5' class='empty'>No staff clockings in this period.</td></tr>")+"</tbody></table></div>"+
 "<div class='section'><h2>Recent announcements</h2></div><div class='card'>"+((news.data||[]).map(x=>"<div class='announcement'><b>"+esc(x.title)+"</b><p>"+esc(x.body)+"</p><span class='pill'>"+esc(x.priority)+"</span></div>").join("")||"<div class='empty'>No announcements yet.</div>")+"</div>";
}
async function publishAnnouncement(){
 if(!manager())return;const title=$("annTitle").value.trim(),body=$("annBody").value.trim();if(!title||!body)return toast("Enter a title and message");
 const {error}=await db.from("staff_announcements").insert({workspace_id:workspace,venue_id:$("annVenue").value==="all"?null:venue.id,title,body,priority:$("annPriority").value,published:true,created_by:user.id});
 if(error)return toast(error.message);await render();toast("Announcement published");
}
async function exportTimesheets(){
 if(!manager())return;const {data,error}=await db.from("staff_clockings").select("*").eq("workspace_id",workspace).eq("venue_id",venue.id).order("clock_in",{ascending:false}).limit(1000);if(error)return toast(error.message);
 const rows=[["User ID","Clock in","Clock out","Break minutes","Hours"],...(data||[]).map(x=>[x.user_id,x.clock_in,x.clock_out||"",x.break_minutes,x.clock_out?((new Date(x.clock_out)-new Date(x.clock_in))/3600000-(x.break_minutes||0)/60).toFixed(2):"OPEN"])];
 const csv=rows.map(r=>r.map(v=>"\""+String(v??"").replace(/"/g,"\"\"")+"\"").join(",")).join("\n");const a=document.createElement("a"),u=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.href=u;a.download="tavernstack-timesheets.csv";a.click();URL.revokeObjectURL(u);
}

async function staffSalesPage(){
 const {data,error}=await db.from("daily_sales").select("*").eq("workspace_id",workspace).eq("venue_id",venue.id).eq("sales_date",today()).maybeSingle();
 if(error)return "<div class='notice error'>"+esc(error.message)+"</div>";const x=data||{};
 return "<div class='section'><div><div class='eyebrow'>SHIFT CLOSE · STAFF ENTRY</div><h2>Record today's gross sales</h2><p class='muted'>Enter the till/Z-read figures before handing over. Management can review the full sales history and reports.</p></div></div>"+
 "<div class='card'><div class='form-grid'><div><label>Trading date</label><input id='saleDate' type='date' value='"+today()+"'></div><div><label>Gross sales (£)</label><input id='saleGross' type='number' min='0' step='.01' value='"+Number(x.gross_sales||0)+"'></div><div><label>Refunds (£)</label><input id='saleRefunds' type='number' min='0' step='.01' value='"+Number(x.refunds||0)+"'></div><div><label>Discounts (£)</label><input id='saleDiscounts' type='number' min='0' step='.01' value='"+Number(x.discounts||0)+"'></div><div><label>Cost of sales (£)</label><input id='saleCost' type='number' min='0' step='.01' value='"+Number(x.cost_of_sales||0)+"'></div><div><label>Cash total (£)</label><input id='saleCash' type='number' min='0' step='.01' value='"+Number(x.cash_total||0)+"'></div><div><label>Card total (£)</label><input id='saleCard' type='number' min='0' step='.01' value='"+Number(x.card_total||0)+"'></div><div class='full'><label>Notes for management</label><textarea id='saleNotes'>"+esc(x.notes||"")+"</textarea></div></div><button class='primary' style='margin-top:14px' onclick='saveSales()'>Save daily figures</button><div class='small muted' style='margin-top:10px'>"+(x.id?"Today's figures have already been entered. Saving will update the existing daily record.":"No figures have been submitted for today yet.")+"</div></div>";
}
function render(){
 if(typeof applyRoleNavigation==='function')applyRoleNavigation();
 const f={dashboard:dashboard,mywork:myWorkPage,cashup:cashupPage,people:peoplePage,inventory:inventory,stocktake:stocktake,movements:movementPage,orders:ordersPage,suppliers:supplierPage,rota:rotaPage,operations:operationsPage,handovers:handoverPage,maintenance:maintenancePage,compliance:compliancePage,venues:venuesPage,reports:reportsPage,team:teamPage};
 const selected=manager()?(f[page]||dashboard):(page==="dashboard"?staffDashboard():page==="reports"?staffSalesPage():f[page]);
 Promise.resolve(selected).then(out=>{if(typeof out==="function")return out();return out}).then(out=>{if(typeof out==="string")$("content").innerHTML=out;if(page==="operations")renderShiftArea();if(page==="cashup")for(const id of ["cuExpected","cuCounted"])$(id)?.addEventListener("input",updateCashVariance)}).catch(e=>{$("content").innerHTML="<div class='notice error'>Unable to load this section: "+esc(e.message)+"</div>"});
}

window.addEventListener('load',()=>{if(user&&typeof render==='function'){applyRoleNavigation();render()}});
