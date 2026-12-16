const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);

export function renderSidebar(items, activePath, companyName = "Your company", venueName = "No venue selected") {
  const safeCompany = escapeHtml(companyName || "Your company");
  const safeVenue = escapeHtml(venueName || "No venue selected");
  const initial = (companyName || "T").trim().charAt(0).toUpperCase();
  return \`
    <aside class="sidebar" aria-label="Main navigation">
      <a class="brand-lockup" href="#/dashboard" aria-label="TavernStack home">
        <span class="brand-symbol">T</span>
        <span><strong>TavernStack</strong><small>VENUE MANAGEMENT</small></span>
      </a>
      <div class="sidebar-workspace">
        <span class="workspace-avatar">\${escapeHtml(initial)}</span>
        <span><strong>\${safeCompany}</strong><small>\${safeVenue}</small></span>
        <i class="bi bi-chevron-expand"></i>
      </div>
      <p class="nav-caption">WORKSPACE</p>
      <nav class="primary-nav">
        \${items.map(item => \`<a href="#\${item.path}" data-route="\${item.path}" class="nav-link \${activePath === item.path ? "is-active" : ""}" \${activePath === item.path ? 'aria-current="page"' : ""}><i class="bi \${item.icon}"></i><span>\${item.label}</span></a>\`).join("")}
      </nav>
      <div class="sidebar-footer"><span class="status-dot"></span><span>Workspace connected</span></div>
    </aside>\`;
}
