import { withSupabase } from "npm:@supabase/server@1.10.0";

function json(body: unknown, status=200) {
  return new Response(JSON.stringify(body), {status,headers:{"Content-Type":"application/json"}});
}
const handler=withSupabase({auth:"user"},async(req,ctx)=>{
  if(req.method!=="POST") return json({error:"Method not allowed."},405);
  try {
    const body=await req.json();
    const name=String(body.venue_name||"").trim();
    const email=String(body.owner_email||"").trim().toLowerCase();
    const planId=String(body.plan_id||"");
    const status=String(body.subscription_status||"trialing");
    const allowed=["trialing","active","comped"];
    if(name.length<2||name.length>120||!/^\S+@\S+\.\S+$/.test(email)||!planId||!allowed.includes(status))
      return json({error:"Enter a venue name, valid owner email, plan and supported status."},400);
    const {data:admin,error:adminError}=await ctx.supabase.from("platform_admins").select("role,is_active").eq("user_id",ctx.userClaims?.sub).maybeSingle();
    if(adminError||!admin?.is_active) return json({error:"Platform administrator access required."},403);
    const {data:plan,error:planError}=await ctx.supabaseAdmin.from("subscription_plans").select("id").eq("id",planId).eq("is_active",true).maybeSingle();
    if(planError||!plan) return json({error:"Choose an active subscription plan."},400);

    let owner:any=null;
    const {data:found,error:findError}=await ctx.supabaseAdmin.auth.admin.listUsers({page:1,perPage:1000});
    if(findError) throw findError;
    owner=found.users.find((u:any)=>String(u.email||"").toLowerCase()===email)||null;
    let invited=false;
    if(!owner){
      const {data:invite,error:inviteError}=await ctx.supabaseAdmin.auth.admin.inviteUserByEmail(email);
      if(inviteError) throw inviteError;
      owner=invite.user; invited=true;
    }
    if(!owner?.id) throw new Error("Could not identify the invited venue owner.");

    const base=name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,45)||"venue";
    let slug=base;
    for(let i=1;i<=20;i++){
      const {data:existing}=await ctx.supabaseAdmin.from("workspaces").select("id").eq("slug",slug).maybeSingle();
      if(!existing) break;
      slug=base+"-"+(i+1);
    }
    const {data:workspace,error:workspaceError}=await ctx.supabaseAdmin.from("workspaces").insert({name,slug,created_by:ctx.userClaims?.sub}).select("id,name,slug").single();
    if(workspaceError) throw workspaceError;
    const {error:memberError}=await ctx.supabaseAdmin.from("workspace_members").insert({workspace_id:workspace.id,user_id:owner.id,role:"owner",status:"active"});
    if(memberError) throw memberError;
    const now=new Date();
    const trialEnd=new Date(now.getTime()+14*86400000);
    const {error:subscriptionError}=await ctx.supabaseAdmin.from("workspace_subscriptions").insert({
      workspace_id:workspace.id,plan_id:planId,status,billing_provider:"manual",billing_email:email,
      started_at:now.toISOString(),trial_ends_at:status==="trialing"?trialEnd.toISOString():null,
      current_period_start:now.toISOString(),current_period_end:status==="trialing"?trialEnd.toISOString():null,
      created_by:ctx.userClaims?.sub,admin_notes:"Created from TavernStack platform admin."
    });
    if(subscriptionError) throw subscriptionError;
    await ctx.supabaseAdmin.from("platform_audit_log").insert({
      actor_user_id:ctx.userClaims?.sub,action:"customer_workspace_created",entity_type:"workspace",entity_id:workspace.id,
      details:{workspace_name:name,owner_email:email,plan_id:planId,status,invited}
    });
    return json({workspace,owner_email:email,invitation_sent:invited,owner_already_registered:!invited});
  }catch(error){
    console.error("platform-admin create customer failed",error instanceof Error?error.name:"UnknownError");
    return json({error:"Could not create the customer workspace. Check that the owner email is valid and try again."},500);
  }
});
Deno.serve(async req=>{
  const origin=req.headers.get("Origin")||"";
  const allowed=["https://alljason.co.uk","https://www.alljason.co.uk","http://localhost:3000","http://127.0.0.1:3000"];
  const headers=new Headers({"Content-Type":"application/json","Vary":"Origin","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"});
  if(allowed.includes(origin)) headers.set("Access-Control-Allow-Origin",origin);
  if(req.method==="OPTIONS") return new Response("ok",{status:200,headers});
  try{const res=await handler(req);const h=new Headers(res.headers);headers.forEach((v,k)=>{if(k.toLowerCase()!=="content-type")h.set(k,v)});return new Response(res.body,{status:res.status,headers:h});}
  catch(error){console.error("platform-admin wrapper failed",error instanceof Error?error.name:"UnknownError");return new Response(JSON.stringify({error:"Platform administration request failed."}),{status:500,headers});}
});
