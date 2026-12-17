import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.8";

const URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const allowedOrigins = ["https://alljason.co.uk","https://www.alljason.co.uk","https://mrjasondex.github.io","http://localhost:5500","http://127.0.0.1:5500"];
const headers = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.includes(origin) ? origin : "https://alljason.co.uk",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
});
const reply = (body: unknown, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), { status, headers: headers(origin) });

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: headers(origin) });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405, origin);

  try {
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) return reply({ error: "Sign in is required." }, 401, origin);

    const authClient = createClient(URL, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) return reply({ error: "Your session is invalid or expired." }, 401, origin);

    const admin = createClient(URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: actor, error: roleError } = await admin.from("psn_user_roles").select("role").eq("user_id", authData.user.id).maybeSingle();
    if (roleError || !actor || !["owner","admin","staff"].includes(actor.role)) {
      return reply({ error: "You do not have permission to access member administration." }, 403, origin);
    }

    const body = await req.json().catch(() => ({}));
    if (body.action === "list_members") {
      const [profiles, roles, subscriptions] = await Promise.all([
        admin.from("psn_profiles").select("user_id,username,created_at").order("created_at", { ascending: false }).limit(500),
        admin.from("psn_user_roles").select("user_id,role"),
        admin.from("psn_subscriptions").select("user_id,plan_key,status,current_period_end")
      ]);
      const error = profiles.error || roles.error || subscriptions.error;
      if (error) throw error;
      const roleMap = new Map((roles.data || []).map((r: any) => [r.user_id, r.role]));
      const subMap = new Map((subscriptions.data || []).map((s: any) => [s.user_id, s]));
      const members = (profiles.data || []).map((p: any) => {
        const sub: any = subMap.get(p.user_id) || {};
        return { user_id: p.user_id, username: p.username, created_at: p.created_at, role: roleMap.get(p.user_id) || "customer", plan_key: sub.plan_key || "free", status: sub.status || "free", current_period_end: sub.current_period_end || null };
      });
      return reply({ members }, 200, origin);
    }

    if (body.action === "set_role") {
      if (actor.role !== "owner") return reply({ error: "Only the owner can change staff roles." }, 403, origin);
      const userId = String(body.user_id || "");
      const role = String(body.role || "");
      if (!/^[0-9a-f-]{36}$/i.test(userId) || !["admin","staff","customer"].includes(role)) {
        return reply({ error: "Choose a valid member and role." }, 400, origin);
      }
      if (userId === authData.user.id) return reply({ error: "You cannot change your own owner access." }, 400, origin);
      const { data: target, error: targetError } = await admin.from("psn_user_roles").select("role").eq("user_id", userId).maybeSingle();
      if (targetError || !target) return reply({ error: "Member account was not found." }, 404, origin);
      if (target.role === "owner") return reply({ error: "Owner access cannot be changed here." }, 403, origin);
      const { error: updateError } = await admin.from("psn_user_roles").update({ role, updated_at: new Date().toISOString() }).eq("user_id", userId);
      if (updateError) throw updateError;
      return reply({ success: true, user_id: userId, role }, 200, origin);
    }
    return reply({ error: "Unknown administration action." }, 400, origin);
  } catch (error) {
    console.error("psn-admin error", error);
    return reply({ error: "The administration request could not be completed." }, 500, origin);
  }
});
