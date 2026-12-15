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
const validUuid = (v: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const validUsername = (v: string) => /^[a-z0-9._-]{3,24}$/.test(v);
const normaliseCode = (v: string) => v.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
async function hash(value: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  return [...bytes].map(v => v.toString(16).padStart(2, "0")).join("");
}
function makeCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  const raw = [...bytes].map(v => alphabet[v % alphabet.length]).join("");
  return "BS-" + raw.slice(0, 5) + "-" + raw.slice(5);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed." });

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !secret) return reply(500, { error: "Service configuration is incomplete." });
  const bearer = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!bearer) return reply(401, { error: "Sign in required." });

  const auth = createClient(url, anon, {
    global: { headers: { Authorization: "Bearer " + bearer } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: authData, error: authError } = await auth.auth.getUser(bearer);
  if (authError || !authData.user) return reply(401, { error: "Invalid session." });
  const actor = authData.user;
  const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply(400, { error: "Invalid request." }); }
  const action = String(body.action ?? "");

  const orgRole = async (organisationId: string) => {
    const { data, error } = await db.from("organisation_members")
      .select("role,status").eq("organisation_id", organisationId).eq("user_id", actor.id).maybeSingle();
    if (error) throw new Error("Could not verify organisation permissions.");
    return data?.status === "active" ? data.role : null;
  };
  const isPlatformAdmin = async () => {
    const { data, error } = await db.from("platform_admins").select("user_id")
      .eq("user_id", actor.id).maybeSingle();
    if (error) throw new Error("Could not verify platform permissions.");
    return !!data;
  };

  const workspaceAllowed = async (workspaceId: string, organisationId: string) => {
    const { data: ws, error: wsError } = await db.from("workspaces")
      .select("id,organisation_id").eq("id", workspaceId).maybeSingle();
    if (wsError || !ws || ws.organisation_id !== organisationId) return false;
    const role = await orgRole(organisationId);
    if (role === "owner" || role === "admin") return true;
    const { data: member, error } = await db.from("workspace_members")
      .select("role").eq("workspace_id", workspaceId).eq("user_id", actor.id).maybeSingle();
    if (error) throw new Error("Could not verify venue permissions.");
    return ["owner", "admin"].includes(member?.role ?? "");
  };

  try {

    if (action === "accept_platform_invitation") {
      const token = String(body.token ?? "");
      if (token.length < 40 || token.length > 256) return reply(400, { error: "Invalid owner invitation link." });
      const { data, error } = await auth.rpc("accept_platform_invitation", { p_token_hash: await hash(token) });
      if (error) return reply(400, { error: error.message });
      return reply(200, { success: true, ...data });
    }

    if (action === "invite_new_organisation_owner") {
      if (!await isPlatformAdmin()) return reply(403, { error: "Platform administrator access required." });
      const email = String(body.email ?? "").trim().toLowerCase();
      const username = String(body.username ?? "").trim().toLowerCase();
      const organisationName = String(body.organisation_name ?? "").trim();
      const workspaceName = String(body.first_workspace_name ?? "").trim();
      if (!validEmail(email) || !validUsername(username) || organisationName.length < 2 || organisationName.length > 120 ||
          workspaceName.length < 2 || workspaceName.length > 100)
        return reply(400, { error: "Enter a valid email, username, organisation name and first venue name." });
      const { data: usernameOwner, error: usernameLookupError } = await db.from("usernames")
        .select("user_id").eq("username", username).maybeSingle();
      if (usernameLookupError) return reply(500, { error: "Could not check username availability." });
      if (usernameOwner) {
        const { data: existingUser, error: existingUserError } = await db.auth.admin.getUserById(usernameOwner.user_id);
        if (existingUserError || existingUser.user?.email?.toLowerCase() !== email)
          return reply(409, { error: "That username is already in use. Choose another." });
      }
      const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
      const token = [...tokenBytes].map(v => v.toString(16).padStart(2, "0")).join("");
      const { data: row, error: insertError } = await db.from("platform_invitations").insert({
        email, organisation_name: organisationName, first_workspace_name: workspaceName,
        token_hash: await hash(token), invited_by: actor.id,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      }).select("id").single();
      if (insertError || !row) return reply(500, { error: "Customer invitation could not be created." });
      const redirectTo = "https://mrjasondex.github.io/CV-Work/pub/app.html?owner_invite=" + encodeURIComponent(token) + "&username=" + encodeURIComponent(username) + "&setup_password=1";
      const { error: allowlistError } = await db.from("auth_signup_allowlist").upsert({
        email, invited_by: actor.id, source: "platform_onboarding",
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      });
      if (allowlistError) {
        await db.from("platform_invitations").delete().eq("id", row.id);
        return reply(500, { error: "Secure invitation authorisation could not be created." });
      }
      const { data: invited, error: inviteError } = await db.auth.admin.inviteUserByEmail(email, {
        redirectTo, data: { bar_stock_invite: true, bar_stock_owner_invite: true, username }
      });
      if (inviteError || !invited.user) {
        await db.from("auth_signup_allowlist").delete().eq("email", email);
        await db.from("platform_invitations").delete().eq("id", row.id);
        return reply(400, { error: inviteError?.message ?? "Owner invitation email could not be sent." });
      }
      const { data: currentUsername, error: currentUsernameError } = await db.from("usernames")
        .select("username").eq("user_id", invited.user.id).maybeSingle();
      if (currentUsernameError || (currentUsername && currentUsername.username !== username)) {
        await db.from("platform_invitations").update({ revoked_at: new Date().toISOString() }).eq("id", row.id);
        await db.from("auth_signup_allowlist").delete().eq("email", email);
        return reply(409, { error: "This account already has a different username. Use its existing username or invite a new account." });
      }
      if (!currentUsername) {
        const { error: usernameInsertError } = await db.from("usernames").insert({ user_id: invited.user.id, username });
        if (usernameInsertError) {
          await db.from("platform_invitations").update({ revoked_at: new Date().toISOString() }).eq("id", row.id);
          await db.from("auth_signup_allowlist").delete().eq("email", email);
          return reply(409, { error: "Username could not be reserved. Choose another and retry." });
        }
      }
      const { error: auditError } = await db.from("platform_audit_log").insert({
        actor_user_id: actor.id, action: "customer_owner_invited", entity_type: "platform_invitation",
        entity_id: row.id, details: { email, organisation_name: organisationName, first_workspace_name: workspaceName }
      });
      if (auditError) {
        await db.from("platform_invitations").update({ revoked_at: new Date().toISOString() }).eq("id", row.id);
        return reply(500, { error: "Owner invitation was revoked because its audit record could not be written." });
      }
      return reply(200, { success: true, invitation_id: row.id, message: "New customer owner invitation sent. It expires in seven days." });
    }

    if (action === "list_platform_invitations" || action === "revoke_platform_invitation") {
      if (!await isPlatformAdmin()) return reply(403, { error: "Platform administrator access required." });
      if (action === "list_platform_invitations") {
        const { data, error } = await db.from("platform_invitations")
          .select("id,email,organisation_name,first_workspace_name,expires_at,accepted_at,accepted_by,organisation_id,workspace_id,revoked_at,created_at")
          .order("created_at", { ascending: false });
        if (error) return reply(500, { error: "Could not load customer invitations." });
        return reply(200, { success: true, platform_invitations: data ?? [] });
      }
      const invitationId = String(body.invitation_id ?? "");
      if (!validUuid(invitationId)) return reply(400, { error: "Invalid customer invitation." });
      const { data, error } = await db.from("platform_invitations")
        .update({ revoked_at: new Date().toISOString() }).eq("id", invitationId)
        .is("accepted_at", null).is("revoked_at", null).select("id,email").maybeSingle();
      if (error || !data) return reply(404, { error: "Customer invitation not found or already completed." });
      await db.from("auth_signup_allowlist").delete().eq("email", data.email);
      const { error: auditError } = await db.from("platform_audit_log").insert({
        actor_user_id: actor.id, action: "customer_owner_invitation_revoked",
        entity_type: "platform_invitation", entity_id: invitationId, details: {}
      });
      if (auditError) return reply(500, { error: "Invitation was revoked, but the platform audit record could not be written." });
      return reply(200, { success: true });
    }

    if (action === "accept_invitation") {
      const token = String(body.token ?? "");
      if (token.length < 40 || token.length > 256) return reply(400, { error: "Invalid invitation link." });
      const { data, error } = await auth.rpc("accept_invitation", { p_token_hash: await hash(token) });
      if (error) return reply(400, { error: error.message });
      return reply(200, { success: true, ...data });
    }

    if (action === "request_join") {
      const code = normaliseCode(String(body.code ?? ""));
      if (code.length < 10 || code.length > 32) return reply(400, { error: "Enter a valid join code." });
      const { data, error } = await auth.rpc("consume_join_code", { p_code_hash: await hash(code) });
      if (error) return reply(400, { error: error.message });
      return reply(200, { success: true, ...data });
    }

    if (action === "invite") {
      const organisationId = String(body.organisation_id ?? "");
      const workspaceId = String(body.workspace_id ?? "");
      const email = String(body.email ?? "").trim().toLowerCase();
      const username = String(body.username ?? "").trim().toLowerCase();
      const role = String(body.role ?? "staff");
      if (!validUuid(organisationId) || !validEmail(email) || !validUsername(username) || !["admin", "manager", "staff"].includes(role))
        return reply(400, { error: "Check the organisation, email, username and role." });
      const { data: usernameOwner, error: usernameLookupError } = await db.from("usernames")
        .select("user_id").eq("username", username).maybeSingle();
      if (usernameLookupError) return reply(500, { error: "Could not check username availability." });
      if (usernameOwner) {
        const { data: existingUser, error: existingUserError } = await db.auth.admin.getUserById(usernameOwner.user_id);
        if (existingUserError || existingUser.user?.email?.toLowerCase() !== email)
          return reply(409, { error: "That username is already in use. Choose another." });
      }
      const orgRoleValue = await orgRole(organisationId);
      const permitted = orgRoleValue === "owner" || orgRoleValue === "admin" ||
        (validUuid(workspaceId) && await workspaceAllowed(workspaceId, organisationId));
      if (!permitted) return reply(403, { error: "Organisation owner/admin or venue owner/admin access required." });
      if (role === "admin" && orgRoleValue !== "owner")
        return reply(403, { error: "Only the organisation owner can invite an organisation admin." });
      if (role !== "admin" && !validUuid(workspaceId))
        return reply(400, { error: "Select a venue for this invitation." });

      const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
      const token = [...tokenBytes].map(v => v.toString(16).padStart(2, "0")).join("");
      const redirectTo = "https://mrjasondex.github.io/CV-Work/pub/app.html?invite=" + encodeURIComponent(token) + "&username=" + encodeURIComponent(username) + "&setup_password=1";
      const { data: row, error: insertError } = await db.from("invitations").insert({
        organisation_id: organisationId, workspace_id: workspaceId || null, email, role,
        token_hash: await hash(token), invited_by: actor.id,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      }).select("id").single();
      if (insertError || !row) return reply(500, { error: "Secure invitation record could not be created." });
      const { error: allowlistError } = await db.from("auth_signup_allowlist").upsert({
        email, invited_by: actor.id, source: "organisation_access",
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      });
      if (allowlistError) {
        await db.from("invitations").delete().eq("id", row.id);
        return reply(500, { error: "Secure invitation authorisation could not be created." });
      }
      const { data: invited, error: inviteError } = await db.auth.admin.inviteUserByEmail(email, {
        redirectTo, data: { bar_stock_invite: true, organisation_id: organisationId, username }
      });
      if (inviteError || !invited.user) {
        await db.from("auth_signup_allowlist").delete().eq("email", email);
        await db.from("invitations").delete().eq("id", row.id);
        return reply(400, { error: inviteError?.message ?? "Invitation email could not be sent." });
      }
      const { data: currentUsername, error: currentUsernameError } = await db.from("usernames")
        .select("username").eq("user_id", invited.user.id).maybeSingle();
      if (currentUsernameError || (currentUsername && currentUsername.username !== username)) {
        await db.from("invitations").update({ revoked_at: new Date().toISOString() }).eq("id", row.id);
        await db.from("auth_signup_allowlist").delete().eq("email", email);
        return reply(409, { error: "This account already has a different username. Use its existing username or invite a new account." });
      }
      if (!currentUsername) {
        const { error: usernameInsertError } = await db.from("usernames").insert({ user_id: invited.user.id, username });
        if (usernameInsertError) {
          await db.from("invitations").update({ revoked_at: new Date().toISOString() }).eq("id", row.id);
          await db.from("auth_signup_allowlist").delete().eq("email", email);
          return reply(409, { error: "Username could not be reserved. Choose another and retry." });
        }
      }
      const { error: auditError } = await db.from("organisation_audit_log").insert({
        organisation_id: organisationId, actor_user_id: actor.id, action: "invitation_created",
        entity_type: "invitation", entity_id: row.id, details: { role, workspace_id: workspaceId || null }
      });
      if (auditError) {
        await db.from("invitations").update({ revoked_at: new Date().toISOString() }).eq("id", row.id);
        await db.from("auth_signup_allowlist").delete().eq("email", email);
        return reply(500, { error: "Invitation was revoked because its audit record could not be written." });
      }
      return reply(200, { success: true, invitation_id: row.id, message: "Invitation sent. It expires in seven days." });
    }

    if (action === "create_join_code") {
      const organisationId = String(body.organisation_id ?? "");
      const workspaceId = String(body.workspace_id ?? "");
      const label = String(body.label ?? "Staff access").trim().slice(0, 80) || "Staff access";
      const maxUses = Math.max(1, Math.min(10000, Number(body.max_uses ?? 25)));
      const days = Math.max(1, Math.min(90, Number(body.expires_in_days ?? 14)));
      if (!validUuid(organisationId) || !validUuid(workspaceId)) return reply(400, { error: "Select a valid organisation and venue." });
      if (!await workspaceAllowed(workspaceId, organisationId)) return reply(403, { error: "Venue owner/admin access required." });
      const approvalRequired = body.approval_required !== false;
      const code = makeCode();
      const { data: row, error } = await db.from("join_codes").insert({
        organisation_id: organisationId, workspace_id: workspaceId, code_hash: await hash(normaliseCode(code)),
        label, approval_required: approvalRequired, max_uses: maxUses,
        expires_at: new Date(Date.now() + days * 86400000).toISOString(), created_by: actor.id
      }).select("id,label,approval_required,max_uses,expires_at").single();
      if (error) return reply(500, { error: "Join code could not be created." });
      const { error: auditError } = await db.from("organisation_audit_log").insert({
        organisation_id: organisationId, actor_user_id: actor.id, action: "join_code_created",
        entity_type: "join_code", entity_id: row.id, details: { workspace_id: workspaceId, approval_required: approvalRequired }
      });
      if (auditError) {
        await db.from("join_codes").update({ revoked_at: new Date().toISOString() }).eq("id", row.id);
        return reply(500, { error: "Join code was revoked because its audit record failed." });
      }
      return reply(200, { success: true, code, join_code: row, warning: "Copy this code now. It cannot be retrieved later." });
    }


    if (action === "list_venues" || action === "create_venue") {
      const organisationId = String(body.organisation_id ?? "");
      const role = validUuid(organisationId) ? await orgRole(organisationId) : null;
      if (!["owner", "admin"].includes(role ?? "")) return reply(403, { error: "Organisation owner/admin access required." });
      if (action === "list_venues") {
        const { data, error } = await db.from("workspaces").select("id,name,created_at")
          .eq("organisation_id", organisationId).order("created_at", { ascending: true });
        if (error) return reply(500, { error: "Could not load venues." });
        return reply(200, { success: true, venues: data ?? [] });
      }
      const name = String(body.name ?? "").trim();
      if (name.length < 2 || name.length > 100) return reply(400, { error: "Venue name must be between 2 and 100 characters." });
      const { data: venue, error } = await db.from("workspaces")
        .insert({ name, organisation_id: organisationId }).select("id,name").single();
      if (error || !venue) return reply(500, { error: "Venue could not be created." });
      const venueRole = role === "owner" ? "owner" : "admin";
      const { error: memberError } = await db.from("workspace_members").insert({
        workspace_id: venue.id, user_id: actor.id, role: venueRole, email: actor.email ?? null
      });
      if (memberError) {
        await db.from("workspaces").delete().eq("id", venue.id);
        return reply(500, { error: "Venue membership could not be created." });
      }
      const { error: auditError } = await db.from("organisation_audit_log").insert({
        organisation_id: organisationId, actor_user_id: actor.id, action: "venue_created",
        entity_type: "workspace", entity_id: venue.id, details: { name }
      });
      if (auditError) {
        await db.from("workspace_members").delete().eq("workspace_id", venue.id).eq("user_id", actor.id);
        await db.from("workspaces").delete().eq("id", venue.id);
        return reply(500, { error: "Venue creation was rolled back because its audit record failed." });
      }
      return reply(200, { success: true, venue });
    }

    if (action === "list_invitations" || action === "revoke_invitation") {
      const organisationId = String(body.organisation_id ?? "");
      if (!validUuid(organisationId) || !["owner", "admin"].includes(await orgRole(organisationId) ?? ""))
        return reply(403, { error: "Organisation owner/admin access required." });
      if (action === "list_invitations") {
        const { data, error } = await db.from("invitations")
          .select("id,workspace_id,email,role,expires_at,accepted_at,revoked_at,created_at")
          .eq("organisation_id", organisationId).order("created_at", { ascending: false });
        if (error) return reply(500, { error: "Could not load invitations." });
        return reply(200, { success: true, invitations: data ?? [] });
      }
      const invitationId = String(body.invitation_id ?? "");
      if (!validUuid(invitationId)) return reply(400, { error: "Invalid invitation." });
      const { data, error } = await db.from("invitations")
        .update({ revoked_at: new Date().toISOString() }).eq("id", invitationId)
        .eq("organisation_id", organisationId).is("accepted_at", null).is("revoked_at", null)
        .select("id,email").maybeSingle();
      if (error || !data) return reply(404, { error: "Invitation not found or already completed." });
      await db.from("auth_signup_allowlist").delete().eq("email", data.email);
      await db.from("organisation_audit_log").insert({
        organisation_id: organisationId, actor_user_id: actor.id, action: "invitation_revoked",
        entity_type: "invitation", entity_id: invitationId, details: {}
      });
      return reply(200, { success: true });
    }

    if (action === "list_join_codes" || action === "list_join_requests") {
      const organisationId = String(body.organisation_id ?? "");
      if (!validUuid(organisationId) || !["owner", "admin"].includes(await orgRole(organisationId) ?? ""))
        return reply(403, { error: "Organisation owner/admin access required." });
      if (action === "list_join_codes") {
        const { data, error } = await db.from("join_codes")
          .select("id,workspace_id,label,approval_required,max_uses,uses_count,expires_at,revoked_at,created_at")
          .eq("organisation_id", organisationId).order("created_at", { ascending: false });
        if (error) return reply(500, { error: "Could not load join codes." });
        return reply(200, { success: true, join_codes: data ?? [] });
      }
      const { data, error } = await db.from("join_requests")
        .select("id,workspace_id,user_id,status,review_note,created_at,reviewed_at")
        .eq("organisation_id", organisationId).order("created_at", { ascending: false });
      if (error) return reply(500, { error: "Could not load join requests." });
      return reply(200, { success: true, join_requests: data ?? [] });
    }

    if (action === "revoke_join_code") {
      const organisationId = String(body.organisation_id ?? "");
      const codeId = String(body.join_code_id ?? "");
      if (!validUuid(organisationId) || !validUuid(codeId) || !["owner", "admin"].includes(await orgRole(organisationId) ?? ""))
        return reply(403, { error: "Organisation owner/admin access required." });
      const { data, error } = await db.from("join_codes").update({ revoked_at: new Date().toISOString() })
        .eq("id", codeId).eq("organisation_id", organisationId).is("revoked_at", null)
        .select("id").maybeSingle();
      if (error || !data) return reply(404, { error: "Join code not found or already revoked." });
      await db.from("organisation_audit_log").insert({
        organisation_id: organisationId, actor_user_id: actor.id, action: "join_code_revoked",
        entity_type: "join_code", entity_id: codeId, details: {}
      });
      return reply(200, { success: true });
    }

    if (action === "review_join_request") {
      const requestId = String(body.request_id ?? "");
      if (!validUuid(requestId)) return reply(400, { error: "Invalid join request." });
      const { data, error } = await auth.rpc("review_join_request", {
        p_request_id: requestId, p_approve: body.approve === true,
        p_note: String(body.note ?? "").slice(0, 500) || null
      });
      if (error) return reply(403, { error: error.message });
      return reply(200, { success: true, ...data });
    }

    return reply(400, { error: "Unknown organisation access action." });
  } catch (error) {
    return reply(500, { error: error instanceof Error ? error.message : "Unexpected error." });
  }
});
