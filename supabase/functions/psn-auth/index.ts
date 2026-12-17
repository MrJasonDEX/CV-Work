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
    const body = await req.json();
    const username = String(body?.username || "").trim();
    const password = String(body?.password || "");
    if (!/^[A-Za-z0-9_]{3,24}$/.test(username) || password.length < 1 || password.length > 256) {
      return reply({ error: "Invalid username or password." }, 400, origin);
    }
    const admin = createClient(URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    // Escape underscores so they are matched literally by Postgres ILIKE.
    const pattern = username.replaceAll("_", "\\_");
    const { data: profile, error: lookupError } = await admin
      .from("psn_profiles").select("user_id").ilike("username", pattern).maybeSingle();
    if (lookupError || !profile) return reply({ error: "Invalid username or password." }, 401, origin);
    const { data: account, error: accountError } = await admin.auth.admin.getUserById(profile.user_id);
    const email = account?.user?.email;
    if (accountError || !email) return reply({ error: "Invalid username or password." }, 401, origin);
    const { data, error } = await createClient(URL, ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    }).auth.signInWithPassword({ email, password });
    if (error || !data.user || data.user.id !== profile.user_id || !data.session) {
      return reply({ error: "Invalid username or password." }, 401, origin);
    }
    return reply({ access_token: data.session.access_token, refresh_token: data.session.refresh_token }, 200, origin);
  } catch (error) {
    console.error("psn-auth error", error instanceof Error ? error.message : "unknown");
    return reply({ error: "Unable to sign in right now." }, 500, origin);
  }
});
