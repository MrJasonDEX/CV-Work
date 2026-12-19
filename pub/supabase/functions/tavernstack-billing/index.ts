import { withSupabase } from "npm:@supabase/server@1.10.0";
const ORIGINS=["https://alljason.co.uk","https://www.alljason.co.uk","http://localhost:3000","http://127.0.0.1:3000"];
function cors(req:Request){const h=new Headers({"Content-Type":"application/json","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"});const o=req.headers.get("Origin");const allow=(Deno.env.get("ALLOWED_ORIGINS")??ORIGINS.join(",")).split(",").map(x=>x.trim());if(o&&allow.includes(o))h.set("Access-Control-Allow-Origin",o);return h}
function response(req:Request,body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:cors(req)})}
async function stripeRequest(path:string,params?:URLSearchParams,method="POST"){const key=Deno.env.get("STRIPE_SECRET_KEY");if(!key)throw new Error("Stripe is not connected. Add STRIPE_SECRET_KEY in Supabase Edge Function secrets.");const res=await fetch("https://api.stripe.com/v1/"+path,{method,headers:{Authorization:"Bearer "+key,"Content-Type":"application/x-www-form-urlencoded"},body:method==="GET"?undefined:params});const data=await res.json();if(!res.ok){console.error("Stripe API error",res.status,data?.error?.type||"unknown");throw new Error("Stripe could not complete the billing request.");}return data}
const handler=withSupabase({auth:"user"},async(req,ctx)=>{if(req.method!=="POST")return response(req,{error:"Method not allowed."},405);try{const body=await req.json(),action=String(body.action||""),userId=String(ctx.userClaims?.sub||"");if(!userId)return response(req,{error:"Sign in is required."},401);const {data:pa}=await ctx.supabase.from("platform_admins").select("is_active").eq("user_id",userId).maybeSingle();const isAdmin=!!pa?.is_active;
if(action==="test-connection"){if(!isAdmin)return response(req,{error:"Platform owner access is required."},403);const account=await stripeRequest("account",undefined,"GET");return response(req,{success:true,account_id:account.id,country:account.country||null,business_name:account.business_profile?.name||account.settings?.dashboard?.display_name||null,livemode:String(Deno.env.get("STRIPE_SECRET_KEY")||"").startsWith("sk_live_")});}
if(action==="invite-customer"){
 if(!isAdmin)return response(req,{error:"Platform owner access is required."},403);
 const email=String(body.email||"").trim().toLowerCase(),venueName=String(body.venue_name||"").trim(),planId=String(body.plan_id||"");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||venueName.length<2||venueName.length>120||!planId)return response(req,{error:"Enter a valid customer email, venue name and plan."},400);
 let customer:any=null;
 for(let page=1;page<=100;page++){
  const {data:listed,error:listError}=await ctx.supabaseAdmin.auth.admin.listUsers({page,perPage:1000});
  if(listError)throw listError;
  customer=listed.users.find((u:any)=>u.email?.toLowerCase()===email)||null;
  if(customer||listed.users.length<1000)break;
 }
 let invited=false;
 if(!customer){
  const {data:invite,error:inviteError}=await ctx.supabaseAdmin.auth.admin.inviteUserByEmail(email,{redirectTo:"https://alljason.co.uk/pub/update-password.html",data:{display_name:venueName}});
  if(inviteError)throw new Error("Could not send the customer invitation. Check whether the email is already registered.");
  customer=invite.user;invited=true;
 }
 if(!customer?.id)throw new Error("Could not resolve the customer account.");
 const base=venueName.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,80)||"venue";
 const slug=base+"-"+crypto.randomUUID().slice(0,6);
 const {data:workspaceId,error:createError}=await ctx.supabaseAdmin.rpc("create_platform_customer_workspace",{p_user_id:customer.id,p_name:venueName,p_slug:slug,p_plan_id:planId,p_billing_email:email,p_created_by:userId});
 if(createError)throw createError;
 return response(req,{success:true,workspace_id:workspaceId,email,invited,message:invited?"Invitation sent and trial workspace created.":"Existing account linked to a new trial workspace."});
}
if(action==="sync-plan"){if(!isAdmin)return response(req,{error:"Platform owner access is required."},403);const {data:plan,error}=await ctx.supabase.from("subscription_plans").select("*").eq("id",body.plan_id).single();if(error||!plan)return response(req,{error:"Plan not found."},404);const previousPriceId=plan.stripe_price_id;let productId=plan.stripe_product_id;if(!productId){const p=new URLSearchParams({name:"TavernStack · "+plan.name,description:plan.description||"TavernStack venue subscription","metadata[tavernstack_plan_id]":plan.id});const product=await stripeRequest("products",p);productId=product.id;}const priceParams=new URLSearchParams({product:productId,currency:plan.currency||"gbp",unit_amount:String(plan.price_amount),"metadata[tavernstack_plan_id]":plan.id});if(plan.billing_interval==="month"||plan.billing_interval==="year")priceParams.set("recurring[interval]",plan.billing_interval);const price=await stripeRequest("prices",priceParams);await stripeRequest("products/"+productId,new URLSearchParams({default_price:price.id}));const {error:ue}=await ctx.supabase.from("subscription_plans").update({stripe_product_id:productId,stripe_price_id:price.id,updated_at:new Date().toISOString()}).eq("id",plan.id);if(ue)throw ue;if(previousPriceId&&previousPriceId!==price.id){try{await stripeRequest("prices/"+previousPriceId,new URLSearchParams({active:"false"}));}catch(error){console.error("Old Stripe price deactivation failed",error instanceof Error?error.name:"UnknownError");}}return response(req,{success:true,product_id:productId,price_id:price.id,previous_price_deactivated:!!previousPriceId&&previousPriceId!==price.id});}
if(action==="create-portal"){
 const workspaceId=String(body.workspace_id||"");
 if(!workspaceId)return response(req,{error:"Choose a venue."},400);
 if(!isAdmin){const {data:m}=await ctx.supabase.from("workspace_members").select("role,status").eq("workspace_id",workspaceId).eq("user_id",userId).maybeSingle();if(!m||m.status!=="active"||!["owner","admin"].includes(m.role))return response(req,{error:"Only a venue owner or admin can manage billing."},403);}
 const {data:sub,error}=await ctx.supabase.from("workspace_subscriptions").select("stripe_customer_id").eq("workspace_id",workspaceId).maybeSingle();
 if(error||!sub?.stripe_customer_id)return response(req,{error:"This venue has no Stripe customer record yet."},404);
 const params=new URLSearchParams({customer:sub.stripe_customer_id,return_url:"https://alljason.co.uk/pub/app/"});
 const session=await stripeRequest("billing_portal/sessions",params);
 return response(req,{success:true,url:session.url});
}
if(action==="cancel-subscription"){
 if(!isAdmin)return response(req,{error:"Platform owner access is required."},403);
 const workspaceId=String(body.workspace_id||"");
 const {data:sub,error}=await ctx.supabase.from("workspace_subscriptions").select("stripe_subscription_id").eq("workspace_id",workspaceId).maybeSingle();
 if(error||!sub?.stripe_subscription_id)return response(req,{error:"No Stripe subscription is attached to this venue."},404);
 const result=await stripeRequest("subscriptions/"+sub.stripe_subscription_id,new URLSearchParams({cancel_at_period_end:"true"}));
 return response(req,{success:true,cancel_at_period_end:!!result.cancel_at_period_end});
}
if(action==="create-checkout"){const workspaceId=String(body.workspace_id||""),planId=String(body.plan_id||"");if(!workspaceId||!planId)return response(req,{error:"Choose a venue and plan."},400);if(!isAdmin){const {data:m}=await ctx.supabase.from("workspace_members").select("role,status").eq("workspace_id",workspaceId).eq("user_id",userId).maybeSingle();if(!m||m.status!=="active"||!["owner","admin"].includes(m.role))return response(req,{error:"Only a venue owner or admin can start billing."},403);}const [{data:plan,error:pe},{data:w,error:we},{data:s}]=await Promise.all([ctx.supabase.from("subscription_plans").select("*").eq("id",planId).eq("is_active",true).single(),ctx.supabase.from("workspaces").select("id,name").eq("id",workspaceId).single(),ctx.supabase.from("workspace_subscriptions").select("billing_email,status,trial_ends_at,stripe_subscription_id").eq("workspace_id",workspaceId).maybeSingle()]);if(pe||!plan||we||!w)return response(req,{error:"Venue or plan not found."},404);if(s?.stripe_subscription_id&&!["cancelled","expired"].includes(s.status))return response(req,{error:"This venue already has a Stripe subscription. Use its billing portal instead of creating another checkout."},409);if(!plan.stripe_price_id)return response(req,{error:"This plan has not been synced to Stripe by the platform owner yet."},409);const params=new URLSearchParams({mode:plan.billing_interval==="one_time"?"payment":"subscription",success_url:"https://alljason.co.uk/pub/app/?billing=success",cancel_url:"https://alljason.co.uk/pub/app/?billing=cancelled",client_reference_id:workspaceId,"line_items[0][price]":plan.stripe_price_id,"line_items[0][quantity]":"1","metadata[workspace_id]":workspaceId,"metadata[plan_id]":plan.id,"metadata[created_by]":userId});if(s?.billing_email)params.set("customer_email",s.billing_email);if(plan.billing_interval!=="one_time"){params.set("subscription_data[metadata][workspace_id]",workspaceId);params.set("subscription_data[metadata][plan_id]",plan.id);const existingTrialEnd=s?.status==="trialing"&&s.trial_ends_at?Math.floor(new Date(s.trial_ends_at).getTime()/1000):0;if(existingTrialEnd>Math.floor(Date.now()/1000)+172800)params.set("subscription_data[trial_end]",String(existingTrialEnd));else if(!s&&Number(plan.trial_days)>0)params.set("subscription_data[trial_period_days]",String(plan.trial_days));}const session=await stripeRequest("checkout/sessions",params);return response(req,{success:true,url:session.url,session_id:session.id});}
return response(req,{error:"Unsupported billing action."},400);}catch(e){console.error("tavernstack-billing failure",e instanceof Error?e.name:"UnknownError");return response(req,{error:"Billing request failed. Check the venue, plan and Stripe configuration, then try again."},500)}});
Deno.serve(async req=>{if(req.method==="OPTIONS")return response(req,{ok:true});try{return await handler(req)}catch(e){console.error("tavernstack-billing wrapper failure",e instanceof Error?e.name:"UnknownError");return response(req,{error:"Billing request failed."},500)}});
