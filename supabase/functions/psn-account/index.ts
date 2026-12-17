import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.8";

const URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const allowedOrigins = ["https://alljason.co.uk","https://www.alljason.co.uk","https://mrjasondex.github.io","http://localhost:5500","http://127.0.0.1:5500"];
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.includes(origin) ? origin : "https://alljason.co.uk",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin", "Content-Type": "application/json", "Cache-Control": "no-store"
});
const reply = (body: unknown, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), { status, headers: cors(origin) });

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405, origin);
  try {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return reply({ error: "Sign in is required." }, 401, origin);
    const auth = createClient(URL, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await auth.auth.getUser(token);
    if (error || !data.user) return reply({ error: "Your session is invalid or expired." }, 401, origin);
    const body = await req.json().catch(() => ({}));
    if (body.confirm !== "DELETE") return reply({ error: "Explicit account deletion confirmation is required." }, 400, origin);

    const admin = createClient(URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: subscription, error: subscriptionError } = await admin
      .from("psn_subscriptions").select("plan_key,status").eq("user_id", data.user.id).maybeSingle();
    if (subscriptionError) throw subscriptionError;
    if (subscription && subscription.plan_key !== "free" && ["active","past_due","pending"].includes(subscription.status)) {
      return reply({ error: "Your paid membership must be cancelled before the account can be deleted." }, 409, origin);
    }

    const { error: deleteError } = await admin.auth.admin.deleteUser(data.user.id);
    if (deleteError) throw deleteError;
    return reply({ success: true }, 200, origin);
  } catch (error) {
    console.error("psn-account deletion error", error instanceof Error ? error.message : "unknown");
    return reply({ error: "The account could not be deleted. Please try again or contact support." }, 500, origin);
  }
});
