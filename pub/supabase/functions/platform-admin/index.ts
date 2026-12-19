// Retired: customer onboarding and billing are handled by tavernstack-billing.
Deno.serve((req: Request) => {
  const origin = req.headers.get("Origin") || "";
  const allowed = ["https://alljason.co.uk","https://www.alljason.co.uk","http://localhost:3000","http://127.0.0.1:3000"];
  const headers = new Headers({"Content-Type":"application/json","Vary":"Origin","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"});
  if (allowed.includes(origin)) headers.set("Access-Control-Allow-Origin",origin);
  if (req.method === "OPTIONS") return new Response("ok",{status:200,headers});
  return new Response(JSON.stringify({error:"This endpoint has been retired. Use tavernstack-billing."}),{status:410,headers});
});
