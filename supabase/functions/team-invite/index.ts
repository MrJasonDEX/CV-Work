import { withSupabase } from "npm:@supabase/server";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const handler = withSupabase({ auth: "user" }, async (req, ctx) => {
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });
  try {
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const role = String(body.role ?? "staff");
    const workspaceId = String(body.workspace_id ?? "");
    const callerId = String(ctx.userClaims?.id ?? "");
    if (!callerId || !workspaceId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ error: "Enter a valid email address." }, { status: 400, headers: corsHeaders });
    }
    if (!["staff", "manager"].includes(role)) {
      return Response.json({ error: "Invalid team role." }, { status: 400, headers: corsHeaders });
    }
    const { data: membership } = await ctx.supabase.from("workspace_members").select("role")
      .eq("workspace_id", workspaceId).eq("user_id", callerId).maybeSingle();
    if (!membership || !["owner", "manager"].includes(membership.role)) {
      return Response.json({ error: "Only workspace owners and managers can invite staff." }, { status: 403, headers: corsHeaders });
    }
    if (role === "manager" && membership.role !== "owner") {
      return Response.json({ error: "Only the workspace owner can invite managers." }, { status: 403, headers: corsHeaders });
    }
    const { data: account, error: accountError } = await ctx.supabaseAdmin.from("subscription_accounts")
      .select("plan_code,lifecycle_status,trial_ends_at").eq("workspace_id", workspaceId).maybeSingle();
    if (accountError) return Response.json({ error: "Could not check workspace access." }, { status: 500, headers: corsHeaders });
    if (account && (["paused", "cancelled"].includes(account.lifecycle_status) ||
      (account.lifecycle_status === "trial" && (!account.trial_ends_at || new Date(account.trial_ends_at) <= new Date())))) {
      return Response.json({ error: "This workspace is read-only. Contact TavernStack to continue." }, { status: 403, headers: corsHeaders });
    }
    const { data: plan, error: planError } = await ctx.supabaseAdmin.from("subscription_plans")
      .select("staff_limit").eq("code", account?.plan_code ?? "").maybeSingle();
    if (planError) return Response.json({ error: "Could not check the staff allowance." }, { status: 500, headers: corsHeaders });
    const { count: staffCount, error: countError } = await ctx.supabaseAdmin.from("workspace_members")
      .select("user_id", { count: "exact", head: true }).eq("workspace_id", workspaceId).neq("role", "owner");
    if (countError) return Response.json({ error: "Could not check the staff allowance." }, { status: 500, headers: corsHeaders });
    if (plan && (staffCount ?? 0) >= plan.staff_limit) {
      return Response.json({ error: "Your staff allowance has been reached. Contact us to upgrade your plan." }, { status: 403, headers: corsHeaders });
    }
    const { data: existingMember } = await ctx.supabaseAdmin.from("workspace_members").select("user_id")
      .eq("workspace_id", workspaceId).eq("email", email).maybeSingle();
    if (existingMember) return Response.json({ error: "That email address is already in this workspace." }, { status: 409, headers: corsHeaders });
    const { data: invited, error: inviteError } = await ctx.supabaseAdmin.auth.admin.inviteUserByEmail(email, {
      redirectTo: "https://alljason.co.uk/pub/app/", data: { invited_to_workspace: workspaceId },
    });
    if (inviteError || !invited.user) {
      return Response.json({ error: inviteError?.message ?? "The invitation could not be created." }, { status: 400, headers: corsHeaders });
    }
    const { error: memberError } = await ctx.supabaseAdmin.from("workspace_members").upsert({
      workspace_id: workspaceId, user_id: invited.user.id, email, role,
    }, { onConflict: "workspace_id,user_id" });
    if (memberError) {
      await ctx.supabaseAdmin.auth.admin.deleteUser(invited.user.id);
      return Response.json({ error: "Could not save workspace access: " + memberError.message }, { status: 500, headers: corsHeaders });
    }
    return Response.json({ success: true, message: "Invitation sent to " + email + "." }, { headers: corsHeaders });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unexpected invitation error." }, { status: 500, headers: corsHeaders });
  }
});
Deno.serve(req => req.method === "OPTIONS" ? new Response("ok", { headers: corsHeaders }) : handler(req));
