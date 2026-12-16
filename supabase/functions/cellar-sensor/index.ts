import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-sensor-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes)).map(x => x.toString(16).padStart(2, "0")).join("");

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "POST only" }, 405);

  const token = request.headers.get("x-sensor-token") || "";
  if (token.length < 48 || token.length > 128) return json({ error: "Invalid sensor token" }, 401);

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json({ error: "A JSON body is required" }, 400); }
  const temperature = Number(body.temperature_c);
  if (!Number.isFinite(temperature) || temperature < -50 || temperature > 100) {
    return json({ error: "temperature_c must be a number between -50 and 100" }, 400);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return json({ error: "Sensor service is not configured" }, 503);
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = hex(digest);

  const { data: sensor, error: lookupError } = await supabase
    .from("cellar_sensor_tokens")
    .select("id,workspace_id,venue_id,sensor_name,area,min_temp_c,max_temp_c,active,created_by")
    .eq("token_hash", tokenHash)
    .eq("active", true)
    .maybeSingle();
  if (lookupError || !sensor) return json({ error: "Invalid or disabled sensor token" }, 401);

  const now = new Date().toISOString();
  const { error: insertError } = await supabase.from("cellar_temperature_logs").insert({
    workspace_id: sensor.workspace_id,
    venue_id: sensor.venue_id,
    area: sensor.area,
    temperature_c: temperature,
    min_temp_c: sensor.min_temp_c,
    max_temp_c: sensor.max_temp_c,
    notes: "Sensor reading · " + sensor.sensor_name,
    recorded_by: sensor.created_by,
    sensor_id: sensor.id,
    recorded_at: now
  });
  if (insertError) return json({ error: "Temperature reading could not be saved" }, 503);

  await supabase.from("cellar_sensor_tokens").update({ last_used_at: now }).eq("id", sensor.id);
  return json({
    ok: true,
    sensor: sensor.sensor_name,
    area: sensor.area,
    temperature_c: temperature,
    in_range: temperature >= Number(sensor.min_temp_c) && temperature <= Number(sensor.max_temp_c),
    recorded_at: now
  });
});
