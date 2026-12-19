const headers = (origin: string | null) => {
  const allowed = new Set(["https://alljason.co.uk", "http://localhost:3000", "http://127.0.0.1:3000"]);
  return {
    "Content-Type": "application/json",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    ...(origin && allowed.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  };
};
Deno.serve((req: Request) => {
  const h = headers(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  return new Response(JSON.stringify({
    error: "This payment endpoint has been retired. TavernStack currently accepts manual GBP bank transfers to Revolut Pro.",
  }), { status: 410, headers: h });
});
