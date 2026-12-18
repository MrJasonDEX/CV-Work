const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);

export function renderTopbar(config, user, role, companies = [], selectedCompanyId = "") {
  const label = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Account";
  const initials = label.split(/[\s@._-]+/).filter(Boolean).slice(0,2).map(part => part[0]).join("").toUpperCase();
  const roleLabel = ({owner:"Owner",admin:"Administrator",manager:"Manager",staff:"Staff"})[role] || "Team member";
  const companyControl = companies.length > 1
    ? '<label class="topbar-company"><span>COMPANY</span><select id="company-switcher" aria-label="Switch company">' + companies.map(item => '<option value="' + escapeHtml(item.id) + '" ' + (item.id === selectedCompanyId ? "selected" : "") + '>' + escapeHtml(item.name) + '</option>').join("") + '</select></label>'
    : "";
  return `
    <header class="topbar">
      <div class="topbar-context"><span class="eyebrow">MANAGEMENT PANEL</span><strong>Your workspace</strong></div>
      <div class="topbar-actions">
        <button class="icon-button command-open" id="command-open" type="button" aria-label="Open command palette" title="Search TavernStack (Ctrl+K)"><i class="bi bi-search"></i></button>
        ${companyControl}
        <span class="topbar-role">${roleLabel}</span>
        <div class="profile-menu">
          <span class="profile-avatar">${escapeHtml(initials || "B")}</span>
          <span class="profile-identity"><strong>${escapeHtml(label)}</strong><small>${escapeHtml(user?.email || "")}</small></span>
          <button class="icon-button" id="sign-out" type="button" aria-label="Sign out" title="Sign out"><i class="bi bi-box-arrow-right"></i></button>
        </div>
      </div>
    </header>`;
}
