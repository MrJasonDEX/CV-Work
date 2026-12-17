import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.8";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const origins = ["https://alljason.co.uk","https://www.alljason.co.uk","https://mrjasondex.github.io","http://localhost:5500","http://127.0.0.1:5500"];
const cors = (origin:string|null) => ({
  "Access-Control-Allow-Origin": origin && origins.includes(origin) ? origin : "https://alljason.co.uk",
  "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods":"POST, OPTIONS",
  "Vary":"Origin"
});
const response = (body:unknown,status=200,origin:string|null=null) => new Response(JSON.stringify(body),{status,headers:{...cors(origin),"Content-Type":"application/json","Cache-Control":"no-store"}});
const admin = createClient(SUPABASE_URL,SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const sonyAuth = "https://ca.account.sony.com/api/authz/v3/oauth";
const clientId = "09515159-7237-4370-9b40-3806e67c0891";
const basic = "Basic MDk1MTUxNTktNzIzNy00MzcwLTliNDAtMzgwNmU2N2MwODkxOnVjUGprYTV0bnRCMktxc1A=";

function base64(bytes:Uint8Array){let s="";for(const b of bytes)s+=String.fromCharCode(b);return btoa(s);}
function unbase64(s:string){return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
async function cryptoKey(){const secret=Deno.env.get("PSN_CREDENTIALS_KEY");if(!secret||secret.length<32)throw new Error("Server credential encryption is not configured. Set PSN_CREDENTIALS_KEY (32+ characters) in Supabase Edge Function secrets.");const raw=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret));return crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"]);}
async function encrypt(value:string){const iv=crypto.getRandomValues(new Uint8Array(12));const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv},await cryptoKey(),new TextEncoder().encode(value));return base64(new Uint8Array([...iv,...new Uint8Array(encrypted)]));}
async function decrypt(value:string){const packed=unbase64(value),iv=packed.slice(0,12),cipher=packed.slice(12);const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv},await cryptoKey(),cipher);return new TextDecoder().decode(plain);}
async function currentUser(req:Request){const header=req.headers.get("Authorization")||"";const jwt=header.replace(/^Bearer\s+/i,"");if(!jwt)throw new Error("Sign in before using PSN Unfriender.");const client=createClient(SUPABASE_URL,ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:"Bearer "+jwt}}});const {data,error}=await client.auth.getUser(jwt);if(error||!data.user)throw new Error("Your sign-in session is invalid or expired.");return data.user;}
async function request(method:string,url:string,options:RequestInit={},attempt=0):Promise<Response>{const res=await fetch(url,{...options,method,signal:AbortSignal.timeout(30000)});if([429,500,502,503,504].includes(res.status)&&attempt<3){const retry=Number(res.headers.get("Retry-After"))||Math.min(1.5**attempt+Math.random()*.4,15);await new Promise(r=>setTimeout(r,Math.min(retry,20)*1000));return request(method,url,options,attempt+1);}if(res.status>=300&&res.status<400&&res.headers.get("location"))return res;if(!res.ok)throw new Error("PlayStation returned "+res.status+" for a request. "+(res.status===401?"Your NPSSO token may have expired.":res.status===429?"Rate limited; try again shortly.":"Please try again later."));return res;}
async function authCode(npsso:string){const url=new URL(sonyAuth+"/v3/oauth/authorize");url.search=new URLSearchParams({access_type:"offline",client_id:clientId,scope:"psn:mobile.v2.core psn:clientapp",redirect_uri:"com.scee.psxandroid.scecompcall://redirect",response_type:"code"}).toString();const res=await request("GET",url.toString(),{headers:{Cookie:"npsso="+npsso},redirect:"manual"});const location=res.headers.get("location");if(!location)throw new Error("PlayStation did not return an authorization redirect. Check the token and try again.");const code=new URL(location).searchParams.get("code");if(!code)throw new Error("PlayStation authorization code was missing.");return code;}
async function accessToken(npsso:string){const code=await authCode(npsso);const body=new URLSearchParams({code,grant_type:"authorization_code",redirect_uri:"com.scee.psxandroid.scecompcall://redirect",scope:"psn:mobile.v2.core psn:clientapp",token_format:"jwt"});const res=await request("POST",sonyAuth+"/v3/oauth/token",{headers:{Authorization:basic,"Content-Type":"application/x-www-form-urlencoded"},body});const data=await res.json();if(!data.access_token)throw new Error("PlayStation did not issue an access token.");return data.access_token as string;}
function psnHeaders(jwt:string){return {"Content-Type":"application/json","accept-language":"en-US","user-agent":"okhttp/4.9.2","Authorization":"Bearer "+jwt};}
async function getFriends(jwt:string){const res=await request("GET","https://m.np.playstation.com/api/userProfile/v1/internal/users/me/friends?limit=1000",{headers:psnHeaders(jwt)});const data=await res.json();return (data.friends||[]).map((f:any)=>typeof f==="string"?f:(f.accountId||f.profileId||f.id)).filter(Boolean) as string[];}
async function getProfiles(jwt:string,ids:string[]){const out:any[]=[];for(let i=0;i<ids.length;i+=100){const q=encodeURIComponent(ids.slice(i,i+100).join(","));const res=await request("GET","https://m.np.playstation.com/api/userProfile/v1/internal/users/profiles?accountIds="+q,{headers:psnHeaders(jwt)});const data=await res.json();out.push(...(data.profiles||[]));}return out;}
async function getCredential(userId:string){const {data,error}=await admin.from("psn_credentials").select("encrypted_npsso").eq("user_id",userId).maybeSingle();if(error)throw error;if(!data)throw new Error("No PlayStation account is connected. Connect your account first.");return decrypt(data.encrypted_npsso);}
async function record(userId:string,type:string,message:string,metadata:Record<string,unknown>={}){await admin.from("psn_activity").insert({user_id:userId,event_type:type,message,metadata});}
async function sync(userId:string,npsso:string){const jwt=await accessToken(npsso);const ids=await getFriends(jwt);const profiles=await getProfiles(jwt,ids);const byId=new Map(profiles.map(p=>[p.accountId,p]));const rows=ids.map(id=>{const p=byId.get(id)||{};const avatar=p.avatars?.[0]?.url||p.avatarUrls?.[0]?.url||null;return {user_id:userId,profile_id:id,online_id:p.onlineId||id,display_name:p.onlineId||id,avatar_url:avatar,last_seen_at:new Date().toISOString(),removed_at:null,updated_at:new Date().toISOString()};});for(let i=0;i<rows.length;i+=100){const {error}=await admin.from("psn_friends").upsert(rows.slice(i,i+100),{onConflict:"user_id,profile_id"});if(error)throw error;}const {data:settings}=await admin.from("psn_settings").select("whitelist_patterns").eq("user_id",userId).maybeSingle();const patterns=(settings?.whitelist_patterns||[]).map((p:string)=>{try{return new RegExp(p,"i");}catch{return null;}}).filter(Boolean) as RegExp[];for(const row of rows){if(patterns.some(pattern=>pattern.test(row.online_id))){await admin.from("psn_friends").update({is_kept:true,updated_at:new Date().toISOString()}).eq("user_id",userId).eq("profile_id",row.profile_id);}}return {count:ids.length};}
async function removeOne(jwt:string,id:string){const url="https://m.np.playstation.com/api/userProfile/v1/internal/users/me/friends/"+encodeURIComponent(id);await request("DELETE",url,{headers:psnHeaders(jwt)});}
Deno.serve(async(req:Request)=>{
  const origin=req.headers.get("Origin");
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors(origin)});
  if(req.method!=="POST")return response({error:"Method not allowed."},405,origin);
  try{
    const user=await currentUser(req);const body=await req.json();const action=String(body.action||"");
    if(action==="status"){
      const {data,error}=await admin.from("psn_credentials").select("user_id").eq("user_id",user.id).maybeSingle();if(error)throw error;return response({connected:!!data},200,origin);
    }
    if(action==="connect"){
      const npsso=String(body.npsso||"").trim();if(npsso.length<20||npsso.length>500)throw new Error("That NPSSO token does not look valid.");const jwt=await accessToken(npsso);const ids=await getFriends(jwt);const encrypted=await encrypt(npsso);const {error}=await admin.from("psn_credentials").upsert({user_id:user.id,encrypted_npsso:encrypted,updated_at:new Date().toISOString()},{onConflict:"user_id"});if(error)throw error;await record(user.id,"connected","Connected a PlayStation Network account");return response({connected:true,friend_count:ids.length},200,origin);
    }
    if(action==="load"){
      const npsso=await getCredential(user.id);const result=await sync(user.id,npsso);await record(user.id,"synced","Synced "+result.count+" PlayStation friends",{count:result.count});return response(result,200,origin);
    }
    if(action==="remove"){
      if(body.confirm!==true)throw new Error("Explicit confirmation is required.");const ids=Array.isArray(body.profile_ids)?body.profile_ids.map(String):[];if(!ids.length||ids.length>10)throw new Error("Remove between 1 and 10 friends per batch.");const {data:rows,error}=await admin.from("psn_friends").select("profile_id,is_kept,removed_at").eq("user_id",user.id).in("profile_id",ids);if(error)throw error;const allowed=new Set((rows||[]).filter(r=>!r.is_kept&&!r.removed_at).map(r=>r.profile_id));if(ids.some(id=>!allowed.has(id)))throw new Error("One or more selected friends are protected, already removed or not in your saved list.");const npsso=await getCredential(user.id);const jwt=await accessToken(npsso);const removed:string[]=[];const failures:{profile_id:string;error:string}[]=[];for(let i=0;i<ids.length;i++){const id=ids[i];try{await removeOne(jwt,id);removed.push(id);await admin.from("psn_friends").update({removed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("user_id",user.id).eq("profile_id",id);}catch(e){failures.push({profile_id:id,error:e instanceof Error?e.message:"Unknown error"});}if(i+1<ids.length)await new Promise(r=>setTimeout(r,350));}
      if(removed.length)await record(user.id,"friend_removed","Removed "+removed.length+" PlayStation friend(s)",{removed:removed.length,failed:failures.length});return response({removed,failures},200,origin);
    }
    if(action==="disconnect"){
      const {error}=await admin.from("psn_credentials").delete().eq("user_id",user.id);if(error)throw error;return response({disconnected:true},200,origin);
    }
    return response({error:"Unknown action."},400,origin);
  }catch(error){const message=error instanceof Error?error.message:"Unexpected server error.";return response({error:message},400,origin);}
});