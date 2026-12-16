import { renderPageHeading } from "../../shared/page-heading.js";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export async function renderNotificationsPage(root,client,companyId,venue,user){
 if(!venue){root.innerHTML=renderPageHeading("Notifications","Your alerts and delivery preferences.")+'<div class="notify-empty">No active venue assigned.</div>';return;}
 let items=[],prefs={in_app_enabled:true,quiet_hours_enabled:false,quiet_hours_start:"22:00",quiet_hours_end:"08:00",alert_stock_low:true,alert_waste:true,alert_temperature:true,alert_compliance:true,alert_tasks:true,alert_orders:true};
 const escDate=v=>new Date(v).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"});
 async function load(){
  const [n,p]=await Promise.all([
   client.from("in_app_notifications").select("*").eq("company_id",companyId).eq("venue_id",venue.id).eq("user_id",user.id).order("created_at",{ascending:false}).limit(100),
   client.from("user_notification_preferences").select("*").eq("company_id",companyId).eq("venue_id",venue.id).eq("user_id",user.id).maybeSingle()
  ]);
  if(n.error)throw n.error;if(p.error)throw p.error;items=n.data||[];prefs={...prefs,...(p.data||{})};
 }
 function draw(){
  const unread=items.filter(x=>!x.read_at).length;
  root.innerHTML=renderPageHeading("Notifications","Your venue alerts, quiet hours and personal delivery settings.")+
   '<div class="notify-summary"><div><span>Unread alerts</span><strong>'+unread+'</strong></div><div><span>Total in inbox</span><strong>'+items.length+'</strong></div><button class="notify-button notify-button--light" id="notify-read-all">Mark all as read</button></div>'+
   '<div class="notify-grid"><section class="notify-panel"><div class="notify-head"><div><h2>Your inbox</h2><p>Alerts for this venue, visible only to your account.</p></div></div><div class="notify-list">'+(items.length?items.map(x=>'<article class="'+(x.read_at?"is-read":"is-unread")+'"><div><span class="notify-category">'+esc(x.category)+'</span><strong>'+esc(x.title)+'</strong><p>'+esc(x.body)+'</p><small>'+escDate(x.created_at)+'</small></div>'+(x.read_at?"":'<button type="button" data-read="'+x.id+'">Mark read</button>')+'</article>').join(""):'<div class="notify-empty">You are all caught up. New venue alerts will appear here.</div>')+'</div></section>'+
   '<section class="notify-panel"><h2>Alert preferences</h2><p>Choose which venue events should create notifications for you.</p><form id="notify-preferences-form"><label class="notify-toggle"><input type="checkbox" name="in_app_enabled" '+(prefs.in_app_enabled?"checked":"")+'> In-app notifications</label><div class="notify-preference-list">'+[["alert_stock_low","Low stock"],["alert_waste","Waste recorded"],["alert_temperature","Temperature exceptions"],["alert_compliance","Compliance issues"],["alert_tasks","Tasks and reminders"],["alert_orders","Purchase order updates"]].map(([k,t])=>'<label class="notify-toggle"><input type="checkbox" name="'+k+'" '+(prefs[k]?"checked":"")+'> '+t+'</label>').join("")+'</div><hr><label class="notify-toggle"><input type="checkbox" name="quiet_hours_enabled" '+(prefs.quiet_hours_enabled?"checked":"")+'> Enable quiet hours</label><div class="notify-time-grid"><label>Quiet hours start<input type="time" name="quiet_hours_start" value="'+esc(String(prefs.quiet_hours_start||"22:00").slice(0,5))+'"></label><label>Quiet hours end<input type="time" name="quiet_hours_end" value="'+esc(String(prefs.quiet_hours_end||"08:00").slice(0,5))+'"></label></div><button class="notify-button">Save preferences</button></form></section></div>';
 }
 root.addEventListener("click",async e=>{
  const b=e.target.closest("[data-read]");if(b){const {error}=await client.from("in_app_notifications").update({read_at:new Date().toISOString()}).eq("id",b.dataset.read).eq("user_id",user.id);if(error){alert(error.message);return;}await load();draw();return;}
  if(e.target.closest("#notify-read-all")){const {error}=await client.from("in_app_notifications").update({read_at:new Date().toISOString()}).eq("company_id",companyId).eq("venue_id",venue.id).eq("user_id",user.id).is("read_at",null);if(error){alert(error.message);return;}await load();draw();}
 });
 root.addEventListener("submit",async e=>{if(e.target.id!=="notify-preferences-form")return;e.preventDefault();const fd=new FormData(e.target),payload={company_id:companyId,venue_id:venue.id,user_id:user.id,in_app_enabled:fd.get("in_app_enabled")==="on",quiet_hours_enabled:fd.get("quiet_hours_enabled")==="on",quiet_hours_start:fd.get("quiet_hours_start")||"22:00",quiet_hours_end:fd.get("quiet_hours_end")||"08:00",updated_at:new Date().toISOString()};for(const k of ["alert_stock_low","alert_waste","alert_temperature","alert_compliance","alert_tasks","alert_orders"])payload[k]=fd.get(k)==="on";const {error}=await client.from("user_notification_preferences").upsert(payload,{onConflict:"company_id,venue_id,user_id"});if(error){alert(error.message);return;}await load();draw();});
 try{await load();draw();}catch(err){root.innerHTML=renderPageHeading("Notifications","Your alerts and preferences.")+'<div class="notify-empty">'+esc(err.message)+'</div>';}
}
