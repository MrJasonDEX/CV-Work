import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
const hash=async(v:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v)))).map(x=>x.toString(16).padStart(2,"0")).join("");
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"POST required."},405);
 const url=Deno.env.get("SUPABASE_URL")||"",key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
 if(!url||!key)return json({error:"Request service is not configured."},503);
 const body=await req.json().catch(()=>null);
 if(!body||typeof body!=="object")return json({error:"Check the form and try again."},400);
 if(String(body.website||"").trim())return json({ok:true});
 const name=String(body.contact_name||"").trim(),email=String(body.email||"").trim().toLowerCase(),company=String(body.company_name||"").trim(),message=String(body.message||"").trim(),count=Number(body.venue_count||1);
 if(name.length<2||name.length>120||company.length<2||company.length>160||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!Number.isInteger(count)||count<1||count>1000||message.length>2000)return json({error:"Please check your details. Name, company, a valid email and venue count are required."},400);
 const forwarded=req.headers.get("x-forwarded-for")||req.headers.get("cf-connecting-ip")||"unknown";
 const ipHash=await hash(forwarded.split(",")[0].trim()+"|tavernstack-access-v1");
 const now=new Date(),windowStart=new Date(Math.floor(now.getTime()/3600000)*3600000).toISOString();
 const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:existing,error:readError}=await admin.from("platform_access_request_limits").select("id,request_count").eq("ip_hash",ipHash).eq("window_started_at",windowStart).maybeSingle();
 if(readError)return json({error:"Could not submit your request. Please try again."},503);
 if((existing?.request_count||0)>=3)return json({error:"Too many requests from this connection. Please try again later."},429);
 const limitResult=existing
  ?await admin.from("platform_access_request_limits").update({request_count:existing.request_count+1}).eq("id",existing.id)
  :await admin.from("platform_access_request_limits").insert({ip_hash:ipHash,window_started_at:windowStart,request_count:1});
 if(limitResult.error)return json({error:"Could not submit your request. Please try again."},503);
 const {error}=await admin.from("platform_access_requests").insert({contact_name:name,email,company_name:company,venue_count:count,message:message||null,source:"marketing_website",status:"new"});
 if(error)return json({error:"We could not submit your request. Please try again shortly."},503);
 await admin.from("platform_access_request_limits").delete().lt("window_started_at",new Date(now.getTime()-48*3600000).toISOString());
 return json({ok:true});
});