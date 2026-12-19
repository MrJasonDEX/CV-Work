import { withSupabase } from "npm:@supabase/server@1.10.0";

const ORIGINS = [
  "https://alljason.co.uk",
  "https://www.alljason.co.uk",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
];

function cors(req: Request) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  });
  const origin = req.headers.get("Origin");
  const allowed = (Deno.env.get("ALLOWED_ORIGINS") ?? ORIGINS.join(","))
    .split(",").map((value) => value.trim());
  if (origin && allowed.includes(origin)) headers.set("Access-Control-Allow-Origin", origin);
  return headers;
}

function response(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: cors(req) });
}

function addBillingPeriod(start: Date, interval: string) {
  const end = new Date(start);
  const day = end.getUTCDate();
  end.setUTCDate(1);
  if (interval === "year") end.setUTCFullYear(end.getUTCFullYear() + 1);
  else end.setUTCMonth(end.getUTCMonth() + 1);
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(day, lastDay));
  return end;
}

const handler = withSupabase({ auth: "user" }, async (req, ctx) => {
  if (req.method !== "POST") return response(req, { error: "Method not allowed." }, 405);

  try {
    const body = await req.json();
    const action = String(body.action || "");
    const userId = String(ctx.userClaims?.sub || "");
    if (!userId) return response(req, { error: "Sign in is required." }, 401);

    const { data: platformAdmin } = await ctx.supabase
      .from("platform_admins")
      .select("is_active")
      .eq("user_id", userId)
      .maybeSingle();
    const isPlatformAdmin = !!platformAdmin?.is_active;

    if (action === "invite-customer") {
      if (!isPlatformAdmin) return response(req, { error: "Platform owner access is required." }, 403);
      const email = String(body.email || "").trim().toLowerCase();
      const venueName = String(body.venue_name || "").trim();
      const planId = String(body.plan_id || "");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || venueName.length < 2 || venueName.length > 120 || !planId) {
        return response(req, { error: "Enter a valid customer email, venue name and plan." }, 400);
      }

      let customer: any = null;
      for (let page = 1; page <= 100; page++) {
        const { data, error } = await ctx.supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) throw error;
        customer = data.users.find((u: any) => u.email?.toLowerCase() === email) || null;
        if (customer || data.users.length < 1000) break;
      }

      let invited = false;
      if (!customer) {
        const { data, error } = await ctx.supabaseAdmin.auth.admin.inviteUserByEmail(email, {
          redirectTo: "https://alljason.co.uk/pub/update-password.html",
          data: { display_name: venueName },
        });
        if (error) throw new Error("Could not send the customer invitation. Check whether the email is already registered.");
        customer = data.user;
        invited = true;
      }
      if (!customer?.id) throw new Error("Could not resolve the customer account.");

      const base = venueName.toLowerCase().normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "").slice(0, 80) || "venue";
      const slug = base + "-" + crypto.randomUUID().slice(0, 6);
      const { data: workspaceId, error } = await ctx.supabaseAdmin.rpc("create_platform_customer_workspace", {
        p_user_id: customer.id,
        p_name: venueName,
        p_slug: slug,
        p_plan_id: planId,
        p_billing_email: email,
        p_created_by: userId,
      });
      if (error) throw error;
      return response(req, {
        success: true,
        workspace_id: workspaceId,
        email,
        invited,
        message: invited ? "Invitation sent and trial workspace created." : "Existing account linked to a new trial workspace.",
      });
    }

    if (action === "create-payment-request") {
      const workspaceId = String(body.workspace_id || "");
      const planId = String(body.plan_id || "");
      if (!workspaceId || !planId) return response(req, { error: "Choose a venue and plan." }, 400);

      const { data: membership } = await ctx.supabase
        .from("workspace_members")
        .select("role,status")
        .eq("workspace_id", workspaceId)
        .eq("user_id", userId)
        .maybeSingle();
      if (!isPlatformAdmin && (!membership || membership.status !== "active" || !["owner", "admin"].includes(membership.role))) {
        return response(req, { error: "Only a venue owner or admin can request a payment." }, 403);
      }

      const { data: plan, error: planError } = await ctx.supabase
        .from("subscription_plans")
        .select("id,name,price_amount,currency,billing_interval,is_active")
        .eq("id", planId)
        .eq("is_active", true)
        .single();
      if (planError || !plan) return response(req, { error: "The selected plan is unavailable." }, 404);
      if (String(plan.currency).toLowerCase() !== "gbp" || !["month", "year"].includes(plan.billing_interval)) {
        return response(req, { error: "Only monthly and annual GBP plans are currently supported." }, 400);
      }

      const { data: existingPending, error: pendingError } = await ctx.supabaseAdmin
        .from("workspace_payment_requests")
        .select("id,plan_id,amount_pence,currency,payment_reference,status,billing_period_end,created_at")
        .eq("workspace_id", workspaceId)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (pendingError) throw pendingError;
      if (existingPending && existingPending.billing_period_end && new Date(existingPending.billing_period_end) <= new Date()) {
        const { error: expireError } = await ctx.supabaseAdmin
          .from("workspace_payment_requests")
          .update({ status: "expired", updated_at: new Date().toISOString() })
          .eq("id", existingPending.id)
          .eq("status", "pending");
        if (expireError) throw expireError;
      } else if (existingPending) {
        if (existingPending.plan_id !== planId) {
          return response(req, { error: "There is already an unpaid payment request for this venue. Pay or ask the platform administrator to cancel it before changing plans." }, 409);
        }
        return response(req, { success: true, payment: existingPending, plan_name: plan.name, reused: true });
      }

      const { data: subscription } = await ctx.supabaseAdmin
        .from("workspace_subscriptions")
        .select("current_period_end")
        .eq("workspace_id", workspaceId)
        .maybeSingle();
      const now = new Date();
      const previousEnd = subscription?.current_period_end ? new Date(subscription.current_period_end) : null;
      const periodStart = previousEnd && previousEnd > now ? previousEnd : now;
      const periodEnd = addBillingPeriod(periodStart, plan.billing_interval);
      const suffix = workspaceId.replace(/-/g, "").slice(-6).toUpperCase();
      const reference = "TS-" + suffix + "-" + crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();

      const { data: requestRow, error: insertError } = await ctx.supabaseAdmin
        .from("workspace_payment_requests")
        .insert({
          workspace_id: workspaceId,
          plan_id: plan.id,
          amount_pence: plan.price_amount,
          currency: "gbp",
          payment_reference: reference,
          status: "pending",
          billing_period_start: periodStart.toISOString(),
          billing_period_end: periodEnd.toISOString(),
          created_by: userId,
        })
        .select("id,amount_pence,currency,payment_reference,status,billing_period_end,created_at")
        .single();
      if (insertError?.code === "23505") return response(req, { error: "A payment request was just created for this venue. Refresh the billing page to see its reference." }, 409);
      if (insertError) throw insertError;

      const { error: providerError } = await ctx.supabaseAdmin
        .from("workspace_subscriptions")
        .update({ billing_provider: "revolut", updated_at: now.toISOString() })
        .eq("workspace_id", workspaceId);
      if (providerError) throw providerError;

      return response(req, { success: true, payment: requestRow, plan_name: plan.name });
    }

    if (action === "confirm-payment") {
      if (!isPlatformAdmin) return response(req, { error: "Platform owner access is required." }, 403);
      const requestId = String(body.payment_request_id || "");
      if (!requestId) return response(req, { error: "Payment request is required." }, 400);
      const { data: workspaceId, error } = await ctx.supabaseAdmin.rpc("confirm_revolut_payment", {
        p_request_id: requestId,
        p_admin_id: userId,
      });
      if (error) {
        console.error("Revolut payment confirmation failed", error.code || "unknown");
        return response(req, { error: "Could not confirm this payment. It may already have been processed." }, 409);
      }
      return response(req, { success: true, workspace_id: workspaceId, message: "Transfer confirmed and subscription activated." });
    }

    if (action === "extend-trial") {
      if (!isPlatformAdmin) return response(req, { error: "Platform owner access is required." }, 403);
      const workspaceId = String(body.workspace_id || "");
      const dateValue = String(body.trial_end || "");
      const end = new Date(dateValue + "T23:59:59Z");
      const now = Date.now();
      if (!workspaceId || !/^\d{4}-\d{2}-\d{2}$/.test(dateValue) || Number.isNaN(end.getTime()) ||
          end.getTime() < now + 48 * 60 * 60 * 1000 || end.getTime() > now + 366 * 24 * 60 * 60 * 1000) {
        return response(req, { error: "Choose a trial end date at least 48 hours away and within the next year." }, 400);
      }
      const { data: subscription, error: readError } = await ctx.supabaseAdmin
        .from("workspace_subscriptions").select("status").eq("workspace_id", workspaceId).maybeSingle();
      if (readError || !subscription || subscription.status !== "trialing") {
        return response(req, { error: "Only an existing trial can be extended." }, 409);
      }
      const { error } = await ctx.supabaseAdmin
        .from("workspace_subscriptions")
        .update({ trial_ends_at: end.toISOString(), updated_at: new Date().toISOString() })
        .eq("workspace_id", workspaceId);
      if (error) throw error;
      return response(req, { success: true, trial_ends_at: end.toISOString() });
    }

    return response(req, { error: "Unsupported billing action." }, 400);
  } catch (error) {
    console.error("TavernStack Revolut billing failure", error instanceof Error ? error.name : "UnknownError");
    return response(req, { error: "Billing request failed. Check the venue and payment details, then try again." }, 500);
  }
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return response(req, { ok: true });
  try {
    return await handler(req);
  } catch (error) {
    console.error("TavernStack billing wrapper failure", error instanceof Error ? error.name : "UnknownError");
    return response(req, { error: "Billing request failed." }, 500);
  }
});
