const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);

export function renderTopbar(config, user, role) {
  const label = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Account";
  const initials = label.split(/[\s@._-]+/).filter(Boolean).slice(0,2).map(part => part[0]).join("").toUpperCase();
  const roleLabel = ({owner:"Owner",admin:"Administrator",manager:"Manager",staff:"Staff"})[role] || "Team member";
  return \`
    <header class="topbar">
      <div class="topbar-context"><span class="eyebrow">MANAGEMENT PANEL</span><strong>Your workspace</strong></div>
      <div class="topbar-actions">
        <span class="topbar-role">\${roleLabel}</span>
        <div class="profile-menu">
          <span class="profile-avatar">\${escapeHtml(initials || "T")}</span>
          <span class="profile-identity"><strong>\${escapeHtml(label)}</strong><small>\${escapeHtml(user?.email || "")}</small></span>
          <button class="icon-button" id="sign-out" type="button" aria-label="Sign out" title="Sign out"><i class="bi bi-box-arrow-right"></i></button>
        </div>
      </div>
    </header>\`;
}
