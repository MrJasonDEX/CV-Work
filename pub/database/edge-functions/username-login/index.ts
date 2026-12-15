import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: cors });
const genericError = "Incorrect username or password.";
const attempts = new Map<string, { count: number; expiresAt: number }>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;

function rateKey(req: Request, username: string) {
  const ip = req.headers.get("cf-connecting-ip")
    ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? "unknown";
  return ip + "|" + username;
}
function isRateLimited(key: string, now: number) {
  const current = attempts.get(key);
  if (!current || current.expiresAt <= now) {
    attempts.delete(key);
    return false;
  }
  return current.count >= MAX_ATTEMPTS;
}
function recordFailure(key: string, now: number) {
  const current = attempts.get(key);
  if (!current || current.expiresAt <= now) {
    attempts.set(key, { count: 1, expiresAt: now + WINDOW_MS });
  } else {
    current.count += 1;
    attempts.set(key, current);
  }
  if (attempts.size > 5000) {
    for (const [entry, value] of attempts) {
      if (value.expiresAt <= now) attempts.delete(entry);
      if (attempts.size <= 4000) break;
    }
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed." });

  let rawUsername: unknown;
  let password: unknown;
  try {
    const body = await req.json();
    rawUsername = body?.username;
    password = body?.password;
  } catch {
    return reply(401, { error: genericError });
  }

  const username = String(rawUsername ?? "").trim().toLowerCase();
  const key = rateKey(req, username || "invalid");
  const now = Date.now();
  if (isRateLimited(key, now)) return reply(429, { error: genericError });

  if (!/^[a-z0-9._-]{3,24}$/.test(username)
      || typeof password !== "string" || password.length < 1 || password.length > 128) {
    recordFailure(key, now);
    return reply(401, { error: genericError });
  }

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !secret) return reply(500, { error: "Service configuration is incomplete." });

  const admin = createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: mapping, error: lookupError } = await admin.from("usernames")
    .select("user_id").eq("username", username).maybeSingle();
  if (lookupError || !mapping?.user_id) {
    recordFailure(key, now);
    return reply(401, { error: genericError });
  }

  const { data: member, error: memberError } = await admin.from("workspace_members")
    .select("user_id").eq("user_id", mapping.user_id).limit(1).maybeSingle();
  if (memberError) {
    recordFailure(key, now);
    return reply(401, { error: genericError });
  }
  let hasAccess = !!member;
  if (!hasAccess) {
    const { data: organisationMember, error: organisationError } = await admin.from("organisation_members")
      .select("user_id").eq("user_id", mapping.user_id).eq("status", "active").limit(1).maybeSingle();
    if (organisationError || !organisationMember) {
      recordFailure(key, now);
      return reply(401, { error: genericError });
    }
    hasAccess = true;
  }
  if (!hasAccess) {
    recordFailure(key, now);
    return reply(401, { error: genericError });
  }

  const { data: userData, error: userError } = await admin.auth.admin.getUserById(mapping.user_id);
  const email = userData?.user?.email;
  if (userError || !email) {
    recordFailure(key, now);
    return reply(401, { error: genericError });
  }

  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    recordFailure(key, now);
    return reply(401, { error: genericError });
  }

  attempts.delete(key);
  return reply(200, { session: data.session });
});
