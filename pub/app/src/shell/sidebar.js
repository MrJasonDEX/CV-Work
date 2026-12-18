const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);

export function renderSidebar(items, activePath, companyName = "Your company", venueName = "No venue selected", venues = [], selectedVenueId = "") {
  const safeCompany = escapeHtml(companyName || "Your company");
  const initial = (companyName || "T").trim().charAt(0).toUpperCase();
  const venueControl = venues.length > 1
    ? '<label class="workspace-venue-picker"><span>ACTIVE VENUE</span><select id="venue-switcher" aria-label="Switch active venue">' + venues.map(item => '<option value="' + escapeHtml(item.id) + '" ' + (item.id === selectedVenueId ? "selected" : "") + '>' + escapeHtml(item.name) + '</option>').join("") + '</select></label>'
    : '<span class="workspace-current-venue">' + escapeHtml(venueName || "No venue selected") + '</span>';
  const links = items.map(item => '<a href="#' + item.path + '" data-route="' + item.path + '" class="nav-link ' + (activePath === item.path ? "is-active" : "") + '"' + (activePath === item.path ? ' aria-current="page"' : "") + '><i class="bi ' + item.icon + '"></i><span>' + item.label + '</span></a>').join("");
  return [
    '<aside class="sidebar" aria-label="Main navigation">',
    '<a class="brand-lockup" href="#/dashboard" aria-label="BusinessOS home"><span class="brand-symbol">B</span><span><strong>BusinessOS</strong><small>BUSINESS MANAGEMENT</small></span></a>',
    '<div class="sidebar-workspace"><span class="workspace-avatar">' + escapeHtml(initial) + '</span><span class="workspace-company-name"><strong>' + safeCompany + '</strong></span><i class="bi bi-buildings"></i></div>',
    venueControl,
    '<p class="nav-caption">WORKSPACE</p><nav class="primary-nav">' + links + '</nav>',
    '<div class="sidebar-footer"><span class="status-dot"></span><span>Workspace connected</span></div>',
    '</aside>'
  ].join("");
}
