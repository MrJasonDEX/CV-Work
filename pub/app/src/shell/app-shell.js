import { renderSidebar } from "./sidebar.js";
import { renderTopbar } from "./topbar.js";
import { registerRoute, getRoute } from "../core/router.js";
import { renderDashboard } from "../pages/dashboard/dashboard.js";
import { getSupabase } from "../core/supabase.js";
import { renderAuthPage } from "../pages/auth/auth-page.js";
import { renderOnboardingPage } from "../pages/onboarding/onboarding-page.js";
import { renderPlaceholderPage } from "../shared/placeholder-page.js";

const nav = [
  { path: "/dashboard", label: "Overview", icon: "bi-grid-1x2" },
  { path: "/stock", label: "Stock & orders", icon: "bi-box-seam" },
  { path: "/team", label: "People & rota", icon: "bi-people" },
  { path: "/operations", label: "Daily operations", icon: "bi-clipboard-check" },
  { path: "/compliance", label: "Compliance", icon: "bi-shield-check" },
  { path: "/reports", label: "Reports", icon: "bi-graph-up" }
];

const pages = [
  ["/dashboard", { title: "Overview", description: "A clear view of what needs attention today.", render: renderDashboard }],
  ["/stock", { title: "Stock & orders", description: "Inventory, stocktakes, suppliers and purchasing.", render: container => renderPlaceholderPage(container, "Stock & orders", "Stock control will live here, with inventory, stocktakes, movements and purchase orders.") }],
  ["/team", { title: "People & rota", description: "Your team, shifts, availability and approvals.", render: container => renderPlaceholderPage(container, "People & rota", "Team records, rota planning, timesheets, training and access.") }],
  ["/operations", { title: "Daily operations", description: "Keep every shift running consistently.", render: container => renderPlaceholderPage(container, "Daily operations", "Shift tasks, handovers, maintenance and cash-up workflows.") }],
  ["/compliance", { title: "Compliance", description: "Keep essential records organised and visible.", render: container => renderPlaceholderPage(container, "Compliance", "Licensing, safety, cleaning, temperature and audit records.") }],
  ["/reports", { title: "Reports", description: "Understand performance across your venue.", render: container => renderPlaceholderPage(container, "Reports", "Sales, costs, margins, labour and operational reporting.") }]
];

export async function renderApp(root, context) {
  const client = await getSupabase(context.config);
  if (!client) throw new Error("Supabase configuration is missing.");
  const { data: { session }, error } = await client.auth.getSession();
  if (error) throw error;
  if (!session) {
    renderAuthPage(root, client);
    return;
  }
  const { data: membership, error: membershipError } = await client
    .from("company_memberships")
    .select("company_id, role")
    .eq("user_id", session.user.id)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();
  if (membershipError) throw membershipError;
  if (!membership) {
    renderOnboardingPage(root, client, session.user);
    return;
  }
  pages.forEach(([path, definition]) => registerRoute(path, definition));
  let currentPath = location.hash.slice(1) || "/dashboard";
  if (!getRoute(currentPath)) currentPath = "/dashboard";

  function paint() {
    const route = getRoute(currentPath);
    root.innerHTML = `
      <div class="app-frame">
        ${renderSidebar(nav, currentPath)}
        <div class="app-main">
          ${renderTopbar(context.config)}
          <main class="page-content" id="page-content"></main>
        </div>
      </div>`;
    route.render(root.querySelector("#page-content"));
    root.querySelectorAll("[data-route]").forEach(link => link.addEventListener("click", event => {
      event.preventDefault();
      currentPath = link.dataset.route;
      location.hash = currentPath;
      paint();
    }));
  }

  window.addEventListener("hashchange", () => {
    currentPath = location.hash.slice(1) || "/dashboard";
    paint();
  });
  paint();
}
