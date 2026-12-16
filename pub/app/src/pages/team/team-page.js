import { renderPageHeading } from "../../shared/page-heading.js";
import { renderTeamRow } from "./team-row.js";

const roleLabels = { owner:"Owner", admin:"Administrator", manager:"Manager", staff:"Staff" };
const dateLabel = value => new Intl.DateTimeFormat("en-GB", { day:"numeric", month:"short", year:"numeric" }).format(new Date(value));

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" })[char]);

async function sha256(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function renderTeamPage(container, client, companyId, currentUser, currentRole) {
  const canInvite = ["owner", "admin", "manager"].includes(currentRole);
  container.innerHTML = `
    ${renderPageHeading("People & access", "Manage the people who help run your venues.")}
    <div class="team-toolbar"><div><span class="section-kicker">YOUR ORGANISATION</span><h2 class="team-title">Team members</h2><p class="team-subtitle">Company access and venue responsibilities.</p></div><button class="team-invite-button" id="show-invite"><i class="bi bi-person-plus"></i> Invite a person</button></div>
    <div class="team-feedback" id="team-feedback" role="status" aria-live="polite"></div>
    <section class="team-panel">
      <div class="team-panel__header"><div><h3>People with access</h3><p>People who can access this company workspace.</p></div><span class="team-count" id="member-count">—</span></div>
      <div class="team-table-wrap"><table class="team-table"><thead><tr><th>Person</th><th>Access level</th><th>Status</th><th>Joined</th><th>Manage</th></tr></thead><tbody id="team-members"><tr><td colspan="5" class="team-empty">Loading team members…</td></tr></tbody></table></div>
    </section>
    <section class="team-panel" id="venue-access-section" hidden><div class="team-panel__header"><div><h3>Venue access</h3><p>Choose which pubs each manager or staff member can work in.</p></div></div><div id="venue-access-list"></div></section>
    <section class="team-panel team-invitations">
      <div class="team-panel__header"><div><h3>Pending invitations</h3><p>Invitations expire after seven days.</p></div></div>
      <div id="pending-invitations"><p class="team-empty">Loading invitations…</p></div>
    </section>
    <section class="team-panel" id="venue-code-section" hidden>
      <div class="team-panel__header"><div><h3>Venue access codes</h3><p>Create limited-use codes for people joining a specific pub.</p></div></div>
      <form id="venue-code-form" class="team-invite-form">
        <div class="auth-field"><label for="venue-code-venue">Venue</label><select id="venue-code-venue" name="venue" required></select></div>
        <div class="auth-field"><label for="venue-code-role">Access level</label><select id="venue-code-role" name="role"><option value="staff">Staff</option><option value="manager">Manager</option></select></div>
        <div class="auth-field"><label for="venue-code-uses">Maximum uses</label><input id="venue-code-uses" name="uses" type="number" min="1" max="500" value="1" required></div>
        <div class="auth-field"><label for="venue-code-expiry">Expires after</label><select id="venue-code-expiry" name="expiry"><option value="1">1 day</option><option value="7" selected>7 days</option><option value="14">14 days</option><option value="30">30 days</option><option value="90">90 days</option></select></div>
        <button class="team-invite-button" type="submit">Create venue code</button>
        <div id="venue-code-result" class="team-invite-result" hidden></div>
      </form>
    </section>
    <section class="team-invite-panel" id="invite-panel" hidden>
      <div class="team-panel__header"><div><h3>Invite someone to your team</h3><p>We'll create a secure invitation link for you to share.</p></div><button class="team-close" id="hide-invite" aria-label="Close invitation form"><i class="bi bi-x-lg"></i></button></div>
      <form id="invite-form" class="team-invite-form">
        <div class="auth-field"><label for="invite-email">Email address</label><input id="invite-email" name="email" type="email" required placeholder="colleague@example.com"></div>
        <div class="auth-field"><label for="invite-role">Access level</label><select id="invite-role" name="role"><option value="staff">Staff</option><option value="manager">Manager</option><option value="admin">Administrator</option></select></div>
        <p class="team-hint">Owners are assigned automatically when a company is created. You cannot invite another owner from this screen.</p>
        <button class="team-invite-button" id="create-invite" type="submit">Create invitation</button>
        <div class="team-invite-result" id="invite-result" hidden></div>
      </form>
    </section>`;

  const feedback = container.querySelector("#team-feedback");
  const membersEl = container.querySelector("#team-members");
  const invitationsEl = container.querySelector("#pending-invitations");
  const invitePanel = container.querySelector("#invite-panel");
  const inviteResult = container.querySelector("#invite-result");
  if (currentRole === "manager") { container.querySelector("#invite-role option[value=\"admin\"]")?.remove(); container.querySelector("#venue-code-role option[value=\"manager\"]")?.remove(); }
  const showInvite = () => { invitePanel.hidden = false; invitePanel.scrollIntoView({ behavior: "smooth", block: "nearest" }); };
  if (!canInvite) {
    container.querySelector("#show-invite").hidden = true;
    container.querySelector(".team-invitations").hidden = true;
    invitePanel.hidden = true;
  }
  container.querySelector("#show-invite").addEventListener("click", showInvite);
  container.querySelector("#hide-invite").addEventListener("click", () => { invitePanel.hidden = true; });

  const { data: members, error: memberError } = await client.from("company_memberships")
    .select("id,user_id,role,status,joined_at")
    .eq("company_id", companyId)
    .order("joined_at", { ascending: true });
  if (memberError) {
    membersEl.innerHTML = `<tr><td colspan="5" class="team-empty">We couldn't load your team. ${escapeHtml(memberError.message)}</td></tr>`;
  } else {
    const ids = [...new Set((members || []).map(member => member.user_id))];
    const { data: profiles, error: profileError } = ids.length
      ? await client.from("profiles").select("id,display_name,email").in("id", ids)
      : { data: [], error: null };
    if (profileError) feedback.textContent = "Some profile details could not be loaded: " + profileError.message;
    const profileMap = new Map((profiles || []).map(profile => [profile.id, profile]));
    container.querySelector("#member-count").textContent = String(members?.length || 0);
    membersEl.innerHTML = (members || []).map(member => renderTeamRow(member, profileMap.get(member.user_id) || {}, currentUser.id, currentRole)).join("") || '<tr><td colspan="5" class="team-empty">No team members yet.</td></tr>';
    membersEl.querySelectorAll("[data-save-role]").forEach(button => button.addEventListener("click", async () => {
      const userId = button.dataset.saveRole;
      const select = membersEl.querySelector('[data-role-select="' + userId + '"]');
      button.disabled = true;
      const { error } = await client.rpc("set_company_member_role", { p_company_id: companyId, p_member_user_id: userId, p_new_role: select.value });
      if (error) { feedback.textContent = error.message; button.disabled = false; return; }
      await renderTeamPage(container, client, companyId, currentUser, currentRole);
    }));
    membersEl.querySelectorAll("[data-member-status]").forEach(button => button.addEventListener("click", async () => {
      button.disabled = true;
      const { error } = await client.rpc("set_company_member_status", { p_company_id: companyId, p_member_user_id: button.dataset.memberStatus, p_new_status: button.dataset.nextStatus });
      if (error) { feedback.textContent = error.message; button.disabled = false; return; }
      await renderTeamPage(container, client, companyId, currentUser, currentRole);
    }));
  }

  if (canInvite) {
    const accessSection = container.querySelector("#venue-access-section");
    const accessList = container.querySelector("#venue-access-list");
    const [{ data: venues, error: venueError }, { data: assignments, error: assignmentError }] = await Promise.all([
      client.from("venues").select("id,name").eq("company_id", companyId).eq("status", "active").order("name"),
      client.from("venue_memberships").select("venue_id,user_id").eq("company_id", companyId)
    ]);
    if (venueError || assignmentError) {
      feedback.textContent = "Venue access could not be loaded: " + (venueError || assignmentError).message;
    } else {
      const venueRows = venues || [];
      const assigned = new Map();
      (assignments || []).forEach(item => {
        if (!assigned.has(item.user_id)) assigned.set(item.user_id, new Set());
        assigned.get(item.user_id).add(item.venue_id);
      });
      const manageable = (members || []).filter(member =>
        ["manager", "staff"].includes(member.role) && member.user_id !== currentUser.id &&
        (["owner", "admin"].includes(currentRole) || (currentRole === "manager" && member.role === "staff"))
      );
      if (manageable.length) {
        accessSection.hidden = false;
        accessList.innerHTML = manageable.map(member => {
          const profile = profileMap.get(member.user_id) || {};
          const name = profile.display_name || profile.email || "Team member";
          const selected = assigned.get(member.user_id) || new Set();
          return '<div class="venue-access-person"><div class="venue-access-person__heading"><strong>' + escapeHtml(name) + '</strong><span>' + roleLabels[member.role] + '</span></div>' +
            (venueRows.length ? '<div class="venue-access-checks">' + venueRows.map(venue =>
              '<label><input type="checkbox" data-access-user="' + member.user_id + '" value="' + venue.id + '" ' + (selected.has(venue.id) ? "checked" : "") + '> ' + escapeHtml(venue.name) + '</label>'
            ).join("") + '</div><div class="venue-access-footer"><small>Only selected venues will appear in this person’s workspace.</small><button type="button" class="team-action-button" data-save-access="' + member.user_id + '">Save access</button></div>' :
            '<p class="team-empty">Add an active venue before assigning access.</p>') + '</div>';
        }).join("");
        accessList.querySelectorAll("[data-save-access]").forEach(button => button.addEventListener("click", async () => {
          const userId = button.dataset.saveAccess;
          const checks = [...accessList.querySelectorAll('[data-access-user="' + userId + '"]')];
          const previous = assigned.get(userId) || new Set();
          button.disabled = true;
          feedback.textContent = "";
          try {
            for (const check of checks) {
              if (check.checked === previous.has(check.value)) continue;
              const { error } = await client.rpc("set_venue_member_assignment", {
                p_company_id: companyId, p_venue_id: check.value, p_member_user_id: userId, p_assigned: check.checked
              });
              if (error) throw error;
            }
            await renderTeamPage(container, client, companyId, currentUser, currentRole);
          } catch (error) {
            feedback.textContent = error.message || "Venue access could not be saved.";
            button.disabled = false;
          }
        }));
      }
    }
  }

  if (!canInvite) return;
  const codeSection = container.querySelector("#venue-code-section");
  const codeForm = container.querySelector("#venue-code-form");
  const codeVenue = container.querySelector("#venue-code-venue");
  const codeResult = container.querySelector("#venue-code-result");
  const { data: codeVenues, error: codeVenueError } = await client.from("venues").select("id,name").eq("company_id",companyId).eq("status","active").order("name");
  if (codeVenueError) feedback.textContent = "Venue codes could not be loaded: " + codeVenueError.message;
  else if (codeVenues?.length) {
    codeSection.hidden = false;
    codeVenue.innerHTML = codeVenues.map(item => '<option value="' + item.id + '">' + escapeHtml(item.name) + '</option>').join("");
    codeForm.addEventListener("submit", async event => {
      event.preventDefault();
      const button = codeForm.querySelector('button[type="submit"]');
      button.disabled = true;
      codeResult.hidden = true;
      try {
        const { data: code, error } = await client.rpc("create_venue_access_code", {
          p_company_id: companyId,
          p_venue_id: codeForm.elements.venue.value,
          p_granted_role: codeForm.elements.role.value,
          p_max_uses: Number(codeForm.elements.uses.value),
          p_expires_in_days: Number(codeForm.elements.expiry.value)
        });
        if (error) throw error;
        codeResult.hidden = false;
        codeResult.innerHTML = '<strong>Venue code created</strong><p>Share this code with the person joining. It can only grant manager or staff access and will expire automatically.</p><div class="invite-link-row"><input aria-label="Venue access code" readonly value="' + escapeHtml(code) + '"><button type="button" id="copy-venue-code"><i class="bi bi-copy"></i> Copy code</button></div>';
        codeResult.querySelector("#copy-venue-code").addEventListener("click", async () => {
          const copyButton = codeResult.querySelector("#copy-venue-code");
          try { await navigator.clipboard.writeText(code); copyButton.innerHTML = '<i class="bi bi-check2"></i> Copied'; }
          catch { const input=codeResult.querySelector("input"); input.select(); feedback.textContent="Select and copy the venue code."; }
        });
      } catch (error) { feedback.textContent = error.message || "We couldn't create the venue code."; }
      finally { button.disabled = false; }
    });
  }

  const { data: invitations, error: inviteError } = await client.from("company_invitations")
    .select("id,email,role,expires_at,created_at")
    .eq("company_id", companyId)
    .is("accepted_at", null)
    .order("created_at", { ascending: false });
  if (inviteError) {
    invitationsEl.innerHTML = `<p class="team-empty">Pending invitations are unavailable. ${escapeHtml(inviteError.message)}</p>`;
  } else {
    const pending = (invitations || []).filter(item => new Date(item.expires_at) > new Date());
    invitationsEl.innerHTML = pending.length ? pending.map(item => `
      <div class="invitation-row"><span class="invitation-icon"><i class="bi bi-envelope"></i></span><span class="invitation-detail"><strong>${escapeHtml(item.email)}</strong><small>${roleLabels[item.role]} · Expires ${dateLabel(item.expires_at)}</small></span><span class="member-status member-status--pending">Pending</span></div>`).join("") : '<p class="team-empty">No pending invitations.</p>';
  }

  container.querySelector("#invite-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = container.querySelector("#create-invite");
    const email = event.currentTarget.elements.email.value.trim().toLowerCase();
    const role = event.currentTarget.elements.role.value;
    button.disabled = true;
    inviteResult.hidden = true;
    feedback.textContent = "";
    try {
      const token = newToken();
      const tokenHash = await sha256(token);
      const { error } = await client.from("company_invitations").insert({
        company_id: companyId, email, role, token_hash: tokenHash, invited_by: currentUser.id
      });
      if (error) throw error;
      const link = new URL(location.href);
      link.searchParams.set("invite", token);
      link.hash = "";
      inviteResult.hidden = false;
      inviteResult.innerHTML = `<strong>Invitation created</strong><p>Share this link with ${escapeHtml(email)}. They'll need to sign in using that email address.</p><div class="invite-link-row"><input aria-label="Invitation link" readonly value="${escapeHtml(link.href)}"><button type="button" id="copy-invite-link"><i class="bi bi-copy"></i> Copy link</button></div>`;
      inviteResult.querySelector("#copy-invite-link").addEventListener("click", async () => {
        const copyButton = inviteResult.querySelector("#copy-invite-link");
        try { await navigator.clipboard.writeText(link.href); copyButton.innerHTML = '<i class="bi bi-check2"></i> Copied'; }
        catch { const input = inviteResult.querySelector("input"); input.select(); feedback.textContent = "Select and copy the invitation link."; }
      });
      event.currentTarget.reset();
      const { data: refreshed } = await client.from("company_invitations").select("id,email,role,expires_at,created_at").eq("company_id",companyId).is("accepted_at",null).order("created_at",{ascending:false});
      const valid = (refreshed || []).filter(item => new Date(item.expires_at) > new Date());
      invitationsEl.innerHTML = valid.length ? valid.map(item => `<div class="invitation-row"><span class="invitation-icon"><i class="bi bi-envelope"></i></span><span class="invitation-detail"><strong>${escapeHtml(item.email)}</strong><small>${roleLabels[item.role]} · Expires ${dateLabel(item.expires_at)}</small></span><span class="member-status member-status--pending">Pending</span></div>`).join("") : '<p class="team-empty">No pending invitations.</p>';
    } catch (error) {
      feedback.textContent = error.message || "We couldn't create the invitation.";
    } finally { button.disabled = false; }
  });
}
