import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-telegram-bot-api-secret-token", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });
const hex = (bytes: Uint8Array) => [...bytes].map(x => x.toString(16).padStart(2, "0")).join("");
const digest = async (value: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
const randomToken = () => { const bytes = crypto.getRandomValues(new Uint8Array(32)); return hex(bytes); };
const api = (token: string, method: string) => "https://api.telegram.org/bot" + token + "/" + method;
const londonTime = () => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST required." }, 405);
  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN") || "";
  const webhookSecret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") || "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !serviceKey) return json({ error: "Supabase function secrets are unavailable." }, 500);
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const url = new URL(req.url);

  if (url.searchParams.get("webhook") === "1") {
    if (!botToken || !webhookSecret || req.headers.get("x-telegram-bot-api-secret-token") !== webhookSecret) return json({ error: "Webhook authentication failed." }, 401);
    const update = await req.json().catch(() => ({}));
    const message = update.message;
    const text = String(message?.text || "");
    const match = text.match(/^\/start\s+([a-f0-9]{64})$/i);
    if (!match || !message?.chat?.id) return json({ ok: true });
    const tokenHash = await digest(match[1]);
    const { data: linkToken } = await admin.from("telegram_link_tokens").select("*").eq("token_hash", tokenHash).is("consumed_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
    if (!linkToken) {
      await fetch(api(botToken, "sendMessage"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: message.chat.id, text: "That TavernStack link has expired or has already been used. Generate a new link from your TavernStack notification settings." }) });
      return json({ ok: true });
    }
    const { error: linkError } = await admin.from("telegram_user_links").upsert({
      company_id: linkToken.company_id, venue_id: linkToken.venue_id, user_id: linkToken.user_id,
      telegram_chat_id: String(message.chat.id), telegram_username: message.from?.username || null,
      linked_at: new Date().toISOString(), is_active: true
    }, { onConflict: "company_id,venue_id,user_id" });
    if (linkError) return json({ error: "Could not save Telegram link." }, 500);
    await admin.from("telegram_link_tokens").update({ consumed_at: new Date().toISOString() }).eq("id", linkToken.id);
    await fetch(api(botToken, "sendMessage"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: message.chat.id, text: "TavernStack is now linked to this Telegram account. You can manage alerts in your venue notification settings." }) });
    return json({ ok: true });
  }

  if (!botToken) return json({ error: "Telegram is not configured yet. Add TELEGRAM_BOT_TOKEN in Supabase Edge Function secrets." }, 503);
  const authHeader = req.headers.get("Authorization") || "";
  const jwt = authHeader.replace(/^Bearer\s+/i, "");
  if (!jwt) return json({ error: "Sign in to continue." }, 401);
  const { data: authData, error: authError } = await admin.auth.getUser(jwt);
  const user = authData?.user;
  if (authError || !user) return json({ error: "Your session is not valid. Sign in again." }, 401);
  const body = await req.json().catch(() => ({}));
  const companyId = String(body.company_id || "");
  const venueId = String(body.venue_id || "");
  if (!companyId || !venueId) return json({ error: "Company and venue are required." }, 400);
  const { data: membership } = await admin.from("company_memberships").select("role,status").eq("company_id", companyId).eq("user_id", user.id).maybeSingle();
  if (!membership || membership.status !== "active") return json({ error: "You do not have access to this company." }, 403);
  if (!["owner","admin"].includes(membership.role)) {
    const { data: venueMembership } = await admin.from("venue_memberships").select("id").eq("company_id", companyId).eq("venue_id", venueId).eq("user_id", user.id).maybeSingle();
    if (!venueMembership) return json({ error: "You do not have access to this venue." }, 403);
  }
  if (body.action === "link") {
    const raw = randomToken();
    const tokenHash = await digest(raw);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const { error } = await admin.from("telegram_link_tokens").insert({ company_id: companyId, venue_id: venueId, user_id: user.id, token_hash: tokenHash, expires_at: expiresAt });
    if (error) return json({ error: "Could not create a secure Telegram link." }, 500);
    const me = await fetch(api(botToken, "getMe")).then(r => r.json());
    if (!me.ok || !me.result?.username) return json({ error: "Telegram bot token is invalid or the bot is unavailable." }, 502);
    if (!webhookSecret) return json({ error: "Add TELEGRAM_WEBHOOK_SECRET in Supabase Edge Function secrets." }, 503);
    const webhookUrl = supabaseUrl + "/functions/v1/tavernstack-telegram?webhook=1";
    const setHook = await fetch(api(botToken, "setWebhook"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: webhookUrl, secret_token: webhookSecret, allowed_updates: ["message"], drop_pending_updates: false }) }).then(r => r.json());
    if (!setHook.ok) return json({ error: "Telegram webhook setup failed. Check the bot token and webhook secret." }, 502);
    return json({ url: "https://t.me/" + me.result.username + "?start=" + raw, expires_at: expiresAt });
  }
  if (body.action === "test") {
    const { data: pref } = await admin.from("user_notification_preferences").select("*").eq("company_id", companyId).eq("venue_id", venueId).eq("user_id", user.id).maybeSingle();
    if (!pref?.telegram_enabled) return json({ error: "Enable Telegram alerts in your preferences first." }, 400);
    const now = londonTime();
    if (pref.quiet_hours_enabled) {
      const start = String(pref.quiet_hours_start).slice(0,5), end = String(pref.quiet_hours_end).slice(0,5);
      const quiet = start < end ? now >= start && now < end : now >= start || now < end;
      if (quiet) return json({ error: "Quiet hours are active. Try again later." }, 429);
    }
    const { data: link } = await admin.from("telegram_user_links").select("telegram_chat_id").eq("company_id", companyId).eq("venue_id", venueId).eq("user_id", user.id).eq("is_active", true).maybeSingle();
    if (!link) return json({ error: "Link your Telegram account first." }, 400);
    const sent = await fetch(api(botToken, "sendMessage"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: link.telegram_chat_id, text: "TavernStack test alert: Telegram notifications are connected for this venue." }) }).then(r => r.json());
    if (!sent.ok) return json({ error: "Telegram could not deliver the test message." }, 502);
    return json({ ok: true });
  }
  return json({ error: "Unknown action." }, 400);
});