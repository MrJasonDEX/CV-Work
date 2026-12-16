import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.95.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return new Response(JSON.stringify({ error: "Use POST for sensor readings." }), { status: 405, headers: corsHeaders });

  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token || token === authorization) return new Response(JSON.stringify({ error: "A signed-in Supabase user token is required." }), { status: 401, headers: corsHeaders });

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return new Response(JSON.stringify({ error: "Send a valid JSON body." }), { status: 400, headers: corsHeaders }); }

  const companyId = String(body.company_id || "");
  const venueId = String(body.venue_id || "");
  const area = String(body.area || "");
  const temperature = Number(body.temperature_c);
  const sensorId = String(body.sensor_id || "").slice(0, 100);
  const notes = String(body.notes || "").slice(0, 500);
  if (!/^[0-9a-f-]{36}$/i.test(companyId) || !/^[0-9a-f-]{36}$/i.test(venueId)) return new Response(JSON.stringify({ error: "A valid company_id and venue_id are required." }), { status: 400, headers: corsHeaders });
  if (!["cellar", "fridge", "freezer"].includes(area)) return new Response(JSON.stringify({ error: "Area must be cellar, fridge or freezer." }), { status: 400, headers: corsHeaders });
  if (!Number.isFinite(temperature) || temperature < -40 || temperature > 60) return new Response(JSON.stringify({ error: "Temperature must be between -40°C and 60°C." }), { status: 400, headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKeys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  let apiKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY") || "";
  if (publishableKeys) {
    try {
      const parsed = JSON.parse(publishableKeys);
      apiKey = parsed.default || Object.values(parsed)[0] || apiKey;
    } catch { /* keep the standard environment key */ }
  }
  if (!supabaseUrl || !apiKey) return new Response(JSON.stringify({ error: "Supabase function environment is not configured." }), { status: 500, headers: corsHeaders });

  const client = createClient(supabaseUrl, apiKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userData, error: authError } = await client.auth.getUser(token);
  if (authError || !userData.user) return new Response(JSON.stringify({ error: "The supplied user token is invalid or expired." }), { status: 401, headers: corsHeaders });

  const { data, error } = await client.rpc("record_cellar_temperature", {
    p_company_id: companyId,
    p_venue_id: venueId,
    p_area: area,
    p_temperature_c: temperature,
    p_source: "sensor",
    p_sensor_id: sensorId || null,
    p_notes: notes || null,
  });
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 403, headers: corsHeaders });
  return new Response(JSON.stringify({ success: true, reading_id: data }), { status: 201, headers: corsHeaders });
});
