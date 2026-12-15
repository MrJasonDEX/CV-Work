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
const validUsername = (value: string) => /^[a-z0-9._-]{3,24}$/.test(value);
const validUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const validEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const roles = ["owner", "admin", "manager", "staff"];

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed." });

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !secret) return reply(500, { error: "Service configuration is incomplete." });

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return reply(401, { error: "Sign in required." });

  const auth = createClient(url, anon, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: ud, error: ue } = await auth.auth.getUser(token);
  if (ue || !ud.user) return reply(401, { error: "Invalid session." });

  let body: {
    action?: string;
    workspace_id?: string;
    email?: string;
    role?: string;
    user_id?: string;
    username?: string;
  };
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: "Invalid request." });
  }

  const workspaceId = String(body.workspace_id ?? "");
  if (!validUuid(workspaceId)) return reply(400, { error: "A valid workspace_id is required." });

  const db = createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  // Resolve the caller's current role in the exact requested workspace on every request.
  const { data: membership, error: membershipError } = await db.from("workspace_members")
    .select("workspace_id,user_id,role,email")
    .eq("workspace_id", workspaceId)
    .eq("user_id", ud.user.id)
    .maybeSingle();

  if (membershipError) return reply(500, { error: "Could not verify workspace permissions." });
  if (!membership || !["owner", "admin"].includes(membership.role)) {
    return reply(403, { error: "Owner or admin access required in the selected workspace." });
  }

  const actor = membership.role as string;
  const audit = async (
    action: string,
    entityType: string,
    entityId: string | null,
    details: Record<string, unknown>
  ) => {
    const { data, error } = await auth.rpc("record_audit_event", {
      p_workspace_id: workspaceId,
      p_action: action,
      p_entity_type: entityType,
      p_entity_id: entityId,
      p_details: details
    });
    return { ok: !error && Boolean(data), message: error?.message ?? "Audit entry was not confirmed." };
  };

  if (body.action === "list") {
    const { data: team, error: teamError } = await db.from("workspace_members")
      .select("workspace_id,user_id,role,email,created_at")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: true });
    if (teamError) return reply(500, { error: "Could not load team members." });

    const ids = (team ?? []).map((m: { user_id: string }) => m.user_id);
    const { data: names, error: namesError } = ids.length
      ? await db.from("usernames").select("user_id,username").in("user_id", ids)
      : { data: [], error: null };
    if (namesError) return reply(500, { error: "Could not load usernames." });

    const logged = await audit("team_list_viewed", "workspace", workspaceId, { member_count: team?.length ?? 0 });
    if (!logged.ok) return reply(500, { error: "Team list was not returned because its audit entry failed." });
    return reply(200, { success: true, members: team ?? [], usernames: names ?? [] });
  }

  if (body.action === "invite") {
    const email = (body.email ?? "").trim().toLowerCase();
    const role = body.role ?? "staff";
    const username = (body.username ?? "").trim().toLowerCase();
    if (!validEmail(email)) return reply(400, { error: "Enter a valid email." });
    if (!roles.includes(role)) return reply(400, { error: "Invalid role." });
    if (["admin", "owner"].includes(role) && actor !== "owner") {
      return reply(403, { error: "Only the owner can invite admins or owners." });
    }
    if (!validUsername(username)) {
      return reply(400, { error: "Username is required and must be 3–24 characters using letters, numbers, dots, hyphens or underscores." });
    }

    if (username) {
      const { data: existing, error: lookupError } = await db.from("usernames")
        .select("user_id").eq("username", username).maybeSingle();
      if (lookupError) return reply(500, { error: "Could not check username availability." });
      if (existing) return reply(409, { error: "That username is already taken." });
    }

    const { error: allowlistError } = await db.from("auth_signup_allowlist").upsert({
      email, invited_by: ud.user.id, source: "admin_users",
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    });
    if (allowlistError) return reply(500, { error: "Secure invitation authorisation could not be created." });
    const redirectTo = "https://mrjasondex.github.io/CV-Work/pub/app.html?setup_password=1&username=" + encodeURIComponent(username);
    const { data: invited, error: inviteError } = await db.auth.admin.inviteUserByEmail(
      email, { redirectTo, data: { bar_stock_invite: true, username } }
    );
    if (inviteError || !invited.user) {
      await db.from("auth_signup_allowlist").delete().eq("email", email);
      return reply(400, { error: inviteError?.message ?? "Invitation failed." });
    }

    const newUserId = invited.user.id;
    const { error: memberError } = await db.from("workspace_members")
      .insert({ workspace_id: workspaceId, user_id: newUserId, role, email });
    if (memberError) {
      await db.auth.admin.deleteUser(newUserId);
      await db.from("auth_signup_allowlist").delete().eq("email", email);
      return reply(500, { error: "Invitation could not be added to the selected workspace." });
    }

    if (username) {
      const { error: usernameError } = await db.from("usernames")
        .insert({ user_id: newUserId, username });
      if (usernameError) {
        await db.auth.admin.deleteUser(newUserId);
        await db.from("auth_signup_allowlist").delete().eq("email", email);
        return reply(409, { error: "That username could not be reserved. Please try another." });
      }
    }

    const logged = await audit("user_invited", "user", newUserId, { email, role, username: username || null });
    if (!logged.ok) {
      await db.auth.admin.deleteUser(newUserId);
      await db.from("auth_signup_allowlist").delete().eq("email", email);
      return reply(500, { error: "Invitation was rolled back because its audit entry failed." });
    }
    return reply(200, { success: true, message: "Invitation sent to " + email + ".", username: username || null });
  }

  if (body.action === "set_username") {
    const id = body.user_id ?? "";
    const username = (body.username ?? "").trim().toLowerCase();
    if (!validUuid(id) || !validUsername(username)) {
      return reply(400, { error: "Choose a valid team member and username (3–24 letters, numbers, dots, hyphens or underscores)." });
    }

    const { data: member, error: memberError } = await db.from("workspace_members")
      .select("email,role").eq("workspace_id", workspaceId).eq("user_id", id).maybeSingle();
    if (memberError) return reply(500, { error: "Could not verify the team member." });
    if (!member) return reply(404, { error: "Team member not found in this workspace." });

    const { data: collision, error: collisionError } = await db.from("usernames")
      .select("user_id").eq("username", username).maybeSingle();
    if (collisionError) return reply(500, { error: "Could not check username availability." });
    if (collision && collision.user_id !== id) return reply(409, { error: "That username is already taken." });

    const { data: previous, error: previousError } = await db.from("usernames")
      .select("username").eq("user_id", id).maybeSingle();
    if (previousError) return reply(500, { error: "Could not read the existing username." });

    const { error: saveError } = await db.from("usernames")
      .upsert({ user_id: id, username }, { onConflict: "user_id" });
    if (saveError) return reply(409, { error: "Username could not be saved. Try another." });

    const logged = await audit("username_assigned", "user", id, { username, email: member.email });
    if (!logged.ok) {
      if (previous?.username) {
        await db.from("usernames").upsert({ user_id: id, username: previous.username }, { onConflict: "user_id" });
      } else {
        await db.from("usernames").delete().eq("user_id", id);
      }
      return reply(500, { error: "Username change was rolled back because its audit entry failed." });
    }
    return reply(200, { success: true, message: "Username saved." });
  }

  if (body.action === "update_role") {
    const id = body.user_id ?? "";
    const role = body.role ?? "";
    if (!validUuid(id) || !roles.includes(role)) return reply(400, { error: "User and valid role required." });
    if (id === ud.user.id) return reply(400, { error: "You cannot change your own role." });
    if (["admin", "owner"].includes(role) && actor !== "owner") {
      return reply(403, { error: "Only the owner can assign admins or owners." });
    }

    const { data: target, error: targetError } = await db.from("workspace_members")
      .select("role,email").eq("workspace_id", workspaceId).eq("user_id", id).maybeSingle();
    if (targetError) return reply(500, { error: "Could not verify the team member." });
    if (!target) return reply(404, { error: "Team member not found in this workspace." });
    if (target.role === "owner" || (target.role === "admin" && actor !== "owner")) {
      return reply(403, { error: "Insufficient permission for this member." });
    }

    const { error: updateError } = await db.from("workspace_members")
      .update({ role }).eq("workspace_id", workspaceId).eq("user_id", id);
    if (updateError) return reply(500, { error: "Role could not be updated." });

    const logged = await audit("user_role_changed", "user", id, {
      email: target.email, old_role: target.role, new_role: role
    });
    if (!logged.ok) {
      await db.from("workspace_members").update({ role: target.role })
        .eq("workspace_id", workspaceId).eq("user_id", id);
      return reply(500, { error: "Role change was rolled back because its audit entry failed." });
    }
    return reply(200, { success: true, message: "Role updated." });
  }

  if (body.action === "remove_member") {
    const id = body.user_id ?? "";
    if (!validUuid(id) || id === ud.user.id) return reply(400, { error: "Choose another team member." });

    const { data: target, error: targetError } = await db.from("workspace_members")
      .select("role,email").eq("workspace_id", workspaceId).eq("user_id", id).maybeSingle();
    if (targetError) return reply(500, { error: "Could not verify the team member." });
    if (!target) return reply(404, { error: "Team member not found in this workspace." });
    if (target.role === "owner" || (target.role === "admin" && actor !== "owner")) {
      return reply(403, { error: "Insufficient permission to remove this member." });
    }

    const { data: usernameRow } = await db.from("usernames").select("username").eq("user_id", id).maybeSingle();
    const { error: removeError } = await db.from("workspace_members")
      .delete().eq("workspace_id", workspaceId).eq("user_id", id);
    if (removeError) return reply(500, { error: "Member access could not be removed." });

    const { count: remaining, error: remainingError } = await db.from("workspace_members")
      .select("user_id", { count: "exact", head: true }).eq("user_id", id);
    if (remainingError) {
      await db.from("workspace_members").insert({ workspace_id: workspaceId, user_id: id, role: target.role, email: target.email });
      return reply(500, { error: "Could not verify the member's remaining venue access." });
    }

    let usernameRemoved = false;
    if ((remaining ?? 0) === 0) {
      const { error: usernameDeleteError } = await db.from("usernames").delete().eq("user_id", id);
      if (usernameDeleteError) {
        await db.from("workspace_members").insert({ workspace_id: workspaceId, user_id: id, role: target.role, email: target.email });
        return reply(500, { error: "Member access was restored because username cleanup failed." });
      }
      usernameRemoved = true;
    }

    const logged = await audit("user_removed", "user", id, {
      email: target.email, role: target.role, username: usernameRow?.username ?? null
    });
    if (!logged.ok) {
      await db.from("workspace_members").insert({ workspace_id: workspaceId, user_id: id, role: target.role, email: target.email });
      if (usernameRemoved && usernameRow?.username) {
        await db.from("usernames").upsert({ user_id: id, username: usernameRow.username }, { onConflict: "user_id" });
      }
      return reply(500, { error: "Member removal was rolled back because its audit entry failed." });
    }
    return reply(200, { success: true, message: "Member access removed from this workspace." });
  }

  return reply(400, { error: "Unknown action." });
});
