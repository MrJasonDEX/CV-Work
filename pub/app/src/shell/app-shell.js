import { renderSidebar } from "./sidebar.js";
import { renderTopbar } from "./topbar.js";
import { registerRoute, getRoute } from "../core/router.js";
import { renderDashboard } from "../pages/dashboard/dashboard.js";
import { renderStockPage } from "../pages/stock/stock-page.js";
import { getSupabase } from "../core/supabase.js";
import { renderAuthPage } from "../pages/auth/auth-page.js";
import { renderOnboardingPage } from "../pages/onboarding/onboarding-page.js";
import { renderInvitationPage } from "../pages/team/invitation-page.js";
import { renderTeamPage } from "../pages/team/team-page.js";
import { renderWorkspacePage } from "../pages/workspace/workspace-page.js";
import { renderPlaceholderPage } from "../shared/placeholder-page.js";

const nav = [
  { path: "/dashboard", label: "Overview", icon: "bi-grid-1x2" },
  { path: "/stock", label: "Stock & orders", icon: "bi-box-seam" },
  { path: "/team", label: "People & access", icon: "bi-people" },
  { path: "/operations", label: "Daily operations", icon: "bi-clipboard-check" },
  { path: "/compliance", label: "Compliance", icon: "bi-shield-check" },
  { path: "/reports", label: "Reports", icon: "bi-graph-up" }
];

export async function renderApp(root, context) {
  const client = await getSupabase(context.config);
  if (!client) throw new Error("Supabase configuration is missing.");
  const { data: { session }, error } = await client.auth.getSession();
  if (error) throw error;

  const inviteMatch = location.hash.match(/^#\/invite\/([a-f0-9]{64})$/i);
  const inviteToken = new URLSearchParams(location.search).get("invite") || inviteMatch?.[1];
  if (!session) {
    renderAuthPage(root, client);
    return;
  }
  if (inviteToken) {
    renderInvitationPage(root, client, session.user, inviteToken);
    return;
  }

  const { data: memberships, error: membershipError } = await client
    .from("company_memberships")
    .select("company_id, role")
    .eq("user_id", session.user.id)
    .eq("status", "active")
    .order("joined_at", { ascending: true })
    .limit(1);
  if (membershipError) throw membershipError;
  const membership = memberships?.[0];
  if (!membership) {
    renderOnboardingPage(root, client, session.user);
    return;
  }

  const [{ data: company, error: companyError }, { data: venues, error: venuesError }] = await Promise.all([
    client.from("companies").select("id,name,lifecycle_status").eq("id", membership.company_id).maybeSingle(),
    client.from("venues").select("id,name,status").eq("company_id", membership.company_id).eq("status","active").order("name")
  ]);
  if (companyError) throw companyError;
  if (venuesError) throw venuesError;
  const availableVenues = venues || [];
  const venueStorageKey = "tavernstack.venue." + membership.company_id;
  const storedVenueId = localStorage.getItem(venueStorageKey);
  const venue = availableVenues.find(item => item.id === storedVenueId) || availableVenues[0] || null;
  if (venue && venue.id !== storedVenueId) localStorage.setItem(venueStorageKey, venue.id);

  const visibleNav = [...nav];
  if (["owner","admin","manager"].includes(membership.role)) visibleNav.splice(2,0,{path:"/workspace",label:"Company & venues",icon:"bi-buildings"});
  const pages = [
    ["/dashboard", { title: "Overview", description: "A clear view of what needs attention today.", render: renderDashboard }],
    ["/stock", { title: "Stock & orders", description: "Inventory, stocktakes, suppliers and purchasing.", render: container => renderStockPage(container, client, membership.company_id, venue, membership.role) }],
    ["/team", { title: "People & access", description: "Your team, shifts, availability and approvals.", render: container => renderTeamPage(container, client, membership.company_id, session.user, membership.role) }],
    ["/workspace", { title: "Company & venues", description: "Manage company details and locations.", render: container => renderWorkspacePage(container, client, membership.company_id, membership.role) }],
    ["/operations", { title: "Daily operations", description: "Keep every shift running consistently.", render: container => renderPlaceholderPage(container, "Daily operations", "Shift tasks, handovers, maintenance and cash-up workflows.") }],
    ["/compliance", { title: "Compliance", description: "Keep essential records organised and visible.", render: container => renderPlaceholderPage(container, "Compliance", "Licensing, safety, cleaning, temperature and audit records.") }],
    ["/reports", { title: "Reports", description: "Understand performance across your venue.", render: container => renderPlaceholderPage(container, "Reports", "Sales, costs, margins, labour and operational reporting.") }]
  ];
  pages.forEach(([path, definition]) => registerRoute(path, definition));
  let currentPath = location.hash.slice(1) || "/dashboard";
  if (!getRoute(currentPath)) currentPath = "/dashboard";

  function paint() {
    const route = getRoute(currentPath);
    root.innerHTML = `
      <div class="app-frame">
        ${renderSidebar(visibleNav, currentPath, company?.name, venue?.name, availableVenues, venue?.id)}
        <div class="app-main">
          ${renderTopbar(context.config, session.user, membership.role)}
          <main class="page-content" id="page-content"></main>
        </div>
      </div>`;
    route.render(root.querySelector("#page-content"));
    root.querySelector("#venue-switcher")?.addEventListener("change", event => {
      localStorage.setItem(venueStorageKey, event.target.value);
      location.reload();
    });
    root.querySelectorAll("[data-route]").forEach(link => link.addEventListener("click", event => {
      event.preventDefault();
      currentPath = link.dataset.route;
      location.hash = currentPath;
      paint();
    }));
    root.querySelector("#sign-out")?.addEventListener("click", async () => {
      const { error: signOutError } = await client.auth.signOut();
      if (signOutError) console.error(signOutError);
      location.hash = "";
      location.reload();
    });
  }

  window.addEventListener("hashchange", () => {
    const nextHash = location.hash.slice(1) || "/dashboard";
    if (nextHash.startsWith("/invite/")) {
      renderInvitationPage(root, client, session.user, nextHash.split("/")[2] || "");
      return;
    }
    currentPath = nextHash;
    paint();
  });
  paint();
}
