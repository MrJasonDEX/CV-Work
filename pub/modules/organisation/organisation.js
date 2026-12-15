(() => {
  const api = async (action, payload = {}) => {
    const { data, error } = await db.functions.invoke("organisation-access", { body: { action, ...payload } });
    if (error) throw new Error(error.message || "Organisation request failed.");
    if (data?.error) throw new Error(data.error);
    return data || {};
  };
  const orgId = () => organisationId;
  const date = value => value ? new Date(value).toLocaleDateString("en-GB") : "—";
  const statusPill = value => `<span class="org-status ${esc(value)}">${esc(String(value).replaceAll("_"," "))}</span>`;
  const selected = (id) => id === workspaceId ? "selected" : "";

  async function render() {
    try { return await renderContent(); }
    catch (error) { return `<div class="notice error">${esc(error.message || "Organisation data could not be loaded.")}<button class="secondary" onclick="go('organisation')">Try again</button></div>`; }
  }

  async function renderContent() {
    if (!orgId()) return '<div class="notice warning">This venue is not linked to an organisation.</div>';
    const [orgResult, memberResult, venueResult, codeResult, inviteResult, requestResult, platformAdminResult] = await Promise.all([
      db.from("organisations").select("id,name,status,owner_user_id").eq("id", orgId()).maybeSingle(),
      db.from("organisation_members").select("role,status").eq("organisation_id", orgId()).eq("user_id", user.id).maybeSingle(),
      api("list_venues", { organisation_id: orgId() }),
      api("list_join_codes", { organisation_id: orgId() }),
      api("list_invitations", { organisation_id: orgId() }),
      api("list_join_requests", { organisation_id: orgId() }),
      db.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle()
    ]);
    if (orgResult.error) return `<div class="notice error">${esc(orgResult.error.message)}</div>`;
    const org = orgResult.data;
    if (!org || !["owner","admin"].includes(memberResult.data?.role || "")) return '<div class="notice warning">Organisation owner or admin access is required.</div>';
    const venues = venueResult.venues || [];
    const codes = codeResult.join_codes || [];
    const invites = inviteResult.invitations || [];
    const requests = requestResult.join_requests || [];
    const platformAdmin = !!platformAdminResult.data;
    const platformInvites = platformAdmin ? (await api("list_platform_invitations")).platform_invitations || [] : [];
    const venueOptions = venues.map(v => `<option value="${esc(v.id)}" ${selected(v.id)}>${esc(v.name)}</option>`).join("");
    return `
      <section class="org-hero">
        <div><div class="eyebrow">COMPANY CONTROL CENTRE</div><h2>${esc(org.name)}</h2><p>Manage your organisation, venues and controlled staff access from one place.</p></div>
        <div class="org-hero-meta"><span class="org-status active">${esc(memberResult.data.role.toUpperCase())}</span><span class="muted small">Organisation ${esc(org.status)}</span></div>
      </section>
      ${platformAdmin ? `
      <section class="card org-panel org-platform-panel">
        <div class="section-head"><div><div class="eyebrow">PLATFORM OPERATIONS</div><h3>Onboard a new customer</h3></div><span class="org-status active">PLATFORM ADMIN</span></div>
        <p class="muted small">Invite a pub owner to create a separate organisation and first venue. Their data and team will be isolated from this pilot.</p>
        <form class="org-form" onsubmit="organisationModule.inviteNewOrganisation(event)">
          <div class="org-field-row"><div><label for="platformOwnerEmail">Owner email</label><input id="platformOwnerEmail" type="email" placeholder="owner@pub.co.uk" required></div><div><label for="platformOwnerUsername">Owner username</label><input id="platformOwnerUsername" maxlength="24" pattern="[A-Za-z0-9._-]{3,24}" placeholder="e.g. riversideowner" required></div></div>
          <label for="platformOrganisationName">Organisation name</label><input id="platformOrganisationName" maxlength="120" placeholder="The Riverside Group" required>
          <label for="platformFirstVenue">First venue name</label><input id="platformFirstVenue" maxlength="100" placeholder="The Riverside Bar" required>
          <button class="primary" type="submit">Send new customer invitation</button>
          <small>The invitation is email-bound, single-use and expires after seven days. The customer becomes owner of their own organisation.</small>
        </form>
        <div class="org-record-list">
          ${platformInvites.map(i=>`<div class="org-record"><div><strong>${esc(i.organisation_name)}</strong><small>${esc(i.email)} · First venue: ${esc(i.first_workspace_name)} · ${date(i.created_at)}</small></div><div class="org-record-actions">${i.accepted_at?statusPill("accepted"):i.revoked_at?statusPill("revoked"):new Date(i.expires_at)<=new Date()?statusPill("expired"):`<button class="danger" onclick="organisationModule.revokePlatformInvitation('${esc(i.id)}')">Revoke</button>`}</div></div>`).join("") || '<div class="empty">No customer invitations sent yet.</div>'}
        </div>
      </section>` : ""}
      <div class="org-stat-grid">
        <div class="org-stat"><span>VENUES</span><strong>${venues.length}</strong><small>Linked to this organisation</small></div>
        <div class="org-stat"><span>OPEN INVITATIONS</span><strong>${invites.filter(x=>!x.accepted_at&&!x.revoked_at&&new Date(x.expires_at)>new Date()).length}</strong><small>Awaiting acceptance</small></div>
        <div class="org-stat"><span>ACTIVE JOIN CODES</span><strong>${codes.filter(x=>!x.revoked_at&&new Date(x.expires_at)>new Date()&&x.uses_count<x.max_uses).length}</strong><small>Not expired or exhausted</small></div>
        <div class="org-stat"><span>PENDING REQUESTS</span><strong>${requests.filter(x=>x.status==="pending").length}</strong><small>Need a decision</small></div>
      </div>
      <div class="org-layout">
        <section class="card org-panel">
          <div class="section-head"><div><div class="eyebrow">YOUR COMPANY</div><h3>Venues</h3></div></div>
          <div class="org-venue-list">${venues.map(v=>`<div class="org-venue"><span class="org-venue-icon"><i class="bi bi-shop-window"></i></span><span><strong>${esc(v.name)}</strong><small>Created ${date(v.created_at)}</small></span><button class="secondary" onclick="switchWorkspace('${esc(v.id)}')">Open venue</button></div>`).join("") || '<div class="empty">No venues found.</div>'}</div>
          <form class="org-form" onsubmit="organisationModule.createVenue(event)">
            <label for="orgVenueName">Add another venue</label>
            <div class="org-inline-form"><input id="orgVenueName" maxlength="100" placeholder="e.g. The Riverside Bar" required><button class="primary" type="submit">Create venue</button></div>
            <small>A new empty venue workspace will be created. Existing venue records stay separate.</small>
          </form>
        </section>
        <section class="card org-panel">
          <div class="section-head"><div><div class="eyebrow">TEAM ACCESS</div><h3>Invite someone</h3></div></div>
          <form class="org-form" onsubmit="organisationModule.invite(event)">
            <label for="orgInviteEmail">Email address</label><input id="orgInviteEmail" type="email" autocomplete="email" placeholder="person@example.com" required>
            <label for="orgInviteUsername">Username</label><input id="orgInviteUsername" maxlength="24" pattern="[A-Za-z0-9._-]{3,24}" autocomplete="username" placeholder="e.g. johnsmith" required>
            <label for="orgInviteRole">Access level</label>
            <select id="orgInviteRole"><option value="staff">Venue staff</option><option value="manager">Venue manager</option><option value="admin">Organisation admin</option></select>
            <label for="orgInviteVenue">Venue</label>
            <select id="orgInviteVenue"><option value="">Organisation-wide (admin only)</option>${venueOptions}</select>
            <button class="primary" type="submit">Send secure invitation</button>
            <small>Invitations are email-bound, single-use and expire after seven days. Admin invitations are owner-only.</small>
          </form>
        </section>
      </div>
      <div class="org-layout">
        <section class="card org-panel">
          <div class="section-head"><div><div class="eyebrow">SELF-SERVICE ACCESS</div><h3>Create a join code</h3></div></div>
          <form class="org-form" onsubmit="organisationModule.createCode(event)">
            <label for="orgCodeVenue">Venue</label><select id="orgCodeVenue" required>${venueOptions}</select>
            <label for="orgCodeLabel">Code label</label><input id="orgCodeLabel" maxlength="80" value="Staff access">
            <div class="org-field-row"><div><label for="orgCodeUses">Maximum uses</label><input id="orgCodeUses" type="number" min="1" max="10000" value="25"></div><div><label for="orgCodeDays">Expires in days</label><input id="orgCodeDays" type="number" min="1" max="90" value="14"></div></div>
            <label class="org-check"><input id="orgCodeApproval" type="checkbox" checked> Require manager approval before access is granted</label>
            <button class="primary" type="submit">Generate join code</button>
            <div id="orgNewCode" class="org-new-code hidden"></div>
            <small>Join codes can only grant staff access. They never grant manager, admin or owner privileges.</small>
          </form>
        </section>
        <section class="card org-panel">
          <div class="section-head"><div><div class="eyebrow">ACCESS REQUESTS</div><h3>Staff waiting to join</h3></div><button class="secondary" onclick="go('organisation')">Refresh</button></div>
          <div class="org-record-list">${requests.filter(x=>x.status==="pending").map(r=>`<div class="org-record"><div><strong>Staff access request</strong><small>User ${esc(r.user_id.slice(0,8))}… · ${date(r.created_at)}</small></div><div class="org-record-actions"><button class="primary" onclick="organisationModule.review('${esc(r.id)}',true)">Approve</button><button class="danger" onclick="organisationModule.review('${esc(r.id)}',false)">Decline</button></div></div>`).join("") || '<div class="empty">No pending join requests.</div>'}</div>
        </section>
      </div>
      <section class="card org-panel">
        <div class="section-head"><div><div class="eyebrow">SECURITY & ACCESS</div><h3>Join codes</h3></div></div>
        <div class="org-table-wrap"><table class="org-table"><thead><tr><th>Label</th><th>Approval</th><th>Uses</th><th>Expires</th><th>Status</th><th></th></tr></thead><tbody>
        ${codes.map(c=>`<tr><td>${esc(c.label)}</td><td>${c.approval_required?"Required":"Instant staff"}</td><td>${c.uses_count}/${c.max_uses}</td><td>${date(c.expires_at)}</td><td>${c.revoked_at?statusPill("revoked"):new Date(c.expires_at)<=new Date()?statusPill("expired"):c.uses_count>=c.max_uses?statusPill("exhausted"):statusPill("active")}</td><td>${!c.revoked_at&&new Date(c.expires_at)>new Date()&&c.uses_count<c.max_uses?`<button class="danger" onclick="organisationModule.revokeCode('${esc(c.id)}')">Revoke</button>`:"—"}</td></tr>`).join("") || '<tr><td colspan="6" class="muted">No join codes created yet.</td></tr>'}
        </tbody></table></div>
      </section>
      <section class="card org-panel">
        <div class="section-head"><div><div class="eyebrow">EMAIL ACCESS</div><h3>Invitations</h3></div></div>
        <div class="org-table-wrap"><table class="org-table"><thead><tr><th>Email</th><th>Role</th><th>Expires</th><th>Status</th><th></th></tr></thead><tbody>
        ${invites.map(i=>`<tr><td>${esc(i.email)}</td><td>${esc(i.role)}</td><td>${date(i.expires_at)}</td><td>${i.accepted_at?statusPill("accepted"):i.revoked_at?statusPill("revoked"):new Date(i.expires_at)<=new Date()?statusPill("expired"):statusPill("pending")}</td><td>${!i.accepted_at&&!i.revoked_at&&new Date(i.expires_at)>new Date()?`<button class="danger" onclick="organisationModule.revokeInvitation('${esc(i.id)}')">Revoke</button>`:"—"}</td></tr>`).join("") || '<tr><td colspan="5" class="muted">No invitations created yet.</td></tr>'}
        </tbody></table></div>
      </section>
    `;
  }

  async function refresh() { await go("organisation"); }
  async function inviteNewOrganisation(event) {
    event.preventDefault();
    const email = $("platformOwnerEmail").value.trim();
    const username = $("platformOwnerUsername").value.trim().toLowerCase();
    const organisationName = $("platformOrganisationName").value.trim();
    const firstWorkspaceName = $("platformFirstVenue").value.trim();
    try {
      await api("invite_new_organisation_owner", { email, username, organisation_name: organisationName, first_workspace_name: firstWorkspaceName });
      toast("New customer owner invitation sent");
      await refresh();
    } catch (error) { toast(error.message); }
  }
  async function revokePlatformInvitation(id) {
    if (!confirm("Revoke this new customer invitation?")) return;
    try {
      await api("revoke_platform_invitation", { invitation_id: id });
      toast("Customer invitation revoked");
      await refresh();
    } catch (error) { toast(error.message); }
  }

  async function createVenue(event) {
    event.preventDefault();
    const name = $("orgVenueName").value.trim();
    try {
      const result = await api("create_venue", { organisation_id: orgId(), name });
      toast("Venue created");
      $("orgVenueName").value = "";
      const { data } = await db.from("workspace_members").select("workspace_id,role,email").eq("user_id", user.id);
      const ids = [...new Set((data || []).map(m => m.workspace_id))];
      const { data: workspaces } = await db.from("workspaces").select("id,name,organisation_id").in("id", ids);
      workspaceMemberships = (data || []).map(m => ({ ...m, ...(workspaces || []).find(w => w.id === m.workspace_id) })).filter(m => m.id);
      if (result.venue?.id) {
        workspaceMemberships.push({ workspace_id: result.venue.id, id: result.venue.id, name: result.venue.name, organisation_id: orgId(), role: organisationRole === "owner" ? "owner" : "admin" });
        await activateWorkspace(result.venue.id);
      } else await refresh();
    } catch (error) { toast(error.message); }
  }
  async function invite(event) {
    event.preventDefault();
    const email = $("orgInviteEmail").value.trim();
    const username = $("orgInviteUsername").value.trim().toLowerCase();
    const role = $("orgInviteRole").value;
    const venue = $("orgInviteVenue").value;
    if (role !== "admin" && !venue) return toast("Choose a venue for this invitation.");
    try {
      await api("invite", { organisation_id: orgId(), workspace_id: venue || null, email, username, role });
      toast("Invitation email sent");
      await refresh();
    } catch (error) { toast(error.message); }
  }
  async function createCode(event) {
    event.preventDefault();
    try {
      const result = await api("create_join_code", {
        organisation_id: orgId(), workspace_id: $("orgCodeVenue").value,
        label: $("orgCodeLabel").value, max_uses: Number($("orgCodeUses").value),
        expires_in_days: Number($("orgCodeDays").value), approval_required: $("orgCodeApproval").checked
      });
      const host = $("orgNewCode");
      host.classList.remove("hidden");
      host.innerHTML = `<div><small>NEW JOIN CODE — COPY IT NOW</small><strong>${esc(result.code)}</strong><span>${result.join_code.approval_required?"Approval required":"Instant staff access"}</span></div><button class="secondary" onclick="navigator.clipboard.writeText('${esc(result.code)}').then(()=>toast('Code copied'))"><i class="bi bi-copy"></i> Copy</button>`;
      toast("Join code created");
      await refresh();
      const refreshed = $("orgNewCode");
      if (refreshed) { refreshed.classList.remove("hidden"); refreshed.innerHTML = `<div><small>NEW JOIN CODE — COPY IT NOW</small><strong>${esc(result.code)}</strong><span>${result.join_code.approval_required?"Approval required":"Instant staff access"}</span></div><button class="secondary" onclick="navigator.clipboard.writeText('${esc(result.code)}').then(()=>toast('Code copied'))"><i class="bi bi-copy"></i> Copy</button>`; }
    } catch (error) { toast(error.message); }
  }
  async function revokeCode(id) {
    if (!confirm("Revoke this join code? Anyone who has not used it will be unable to join.")) return;
    try { await api("revoke_join_code", { organisation_id: orgId(), join_code_id: id }); toast("Join code revoked"); await refresh(); }
    catch (error) { toast(error.message); }
  }
  async function revokeInvitation(id) {
    if (!confirm("Revoke this invitation?")) return;
    try { await api("revoke_invitation", { organisation_id: orgId(), invitation_id: id }); toast("Invitation revoked"); await refresh(); }
    catch (error) { toast(error.message); }
  }
  async function review(id, approve) {
    try {
      await api("review_join_request", { request_id: id, approve, note: "" });
      toast(approve ? "Staff access approved" : "Request declined");
      await refresh();
    } catch (error) { toast(error.message); }
  }
  async function requestJoin() {
    const input = $("joinCodeInput");
    const code = input?.value?.trim() || "";
    if (!code) return message("Enter the join code from your manager.", "error");
    const { data, error } = await db.functions.invoke("organisation-access", { body: { action: "request_join", code } });
    if (error || data?.error) return message(data?.error || error.message || "Could not use this join code.", "error");
    if (data.status === "joined" || data.status === "already_member") {
      message("Venue access added. Loading your workspace…");
      await startApp(user);
    } else if (data.status === "pending") {
      message("Your request has been sent. An organisation owner or admin must approve it.");
    } else message("Your join code was processed.");
  }

  window.organisationModule = { render, createVenue, invite, createCode, revokeCode, revokeInvitation, review, requestJoin, inviteNewOrganisation, revokePlatformInvitation };
})();