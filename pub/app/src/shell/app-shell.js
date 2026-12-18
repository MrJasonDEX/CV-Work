import { renderSidebar } from "./sidebar.js";
import { renderTopbar } from "./topbar.js";
import { registerRoute, getRoute } from "../core/router.js";
import { renderDashboard } from "../pages/dashboard/dashboard.js";
import { renderBusinessHubPage, renderBusinessOverviewPage } from "../pages/business-hub/business-hub-page.js";
import { renderBusinessInventoryPage } from "../pages/business-inventory/business-inventory-page.js";
import { renderStockPage } from "../pages/stock/stock-page.js";
import { renderRecipesPage } from "../pages/recipes/recipes-page.js";
import { renderInvoicesWastePage } from "../pages/intelligence/invoices-waste-page.js";
import { renderTransfersPage } from "../pages/transfers/transfers-page.js";
import { renderSalesPage } from "../pages/sales/sales-page.js";
import { renderCellarPage } from "../pages/cellar/cellar-page.js";
import { renderPeoplePlanningPage } from "../pages/team/people-planning-page.js";
import { renderOperationsPage } from "../pages/operations/operations-page.js";
import { renderCompliancePage } from "../pages/compliance/compliance-page.js";
import { renderReportsPage } from "../pages/reports/reports-page.js";
import { renderCalendarPage } from "../pages/reports/calendar-page.js";
import { renderNotificationsPage } from "../pages/notifications/notifications-page.js";
import { renderPlatformAdminPage } from "../pages/platform/platform-admin-page.js";
import { renderPublicMenuAdminPage } from "../pages/menu/menu-admin-page.js";
import { getSupabase } from "../core/supabase.js";
import { renderAuthPage } from "../pages/auth/auth-page.js";
import { renderOnboardingPage } from "../pages/onboarding/onboarding-page.js";
import { renderInvitationPage } from "../pages/team/invitation-page.js";
import { renderTeamPage } from "../pages/team/team-page.js";
import { renderWorkspacePage } from "../pages/workspace/workspace-page.js";
import { clearOfflineStocktakeData } from "../modules/offline/stocktake-offline.js";

const nav = [
  { path: "/dashboard", label: "Overview", icon: "bi-grid-1x2" },
  { path: "/business-hub", label: "Business hub", icon: "bi-briefcase" },
  { path: "/stock", label: "Stock & orders", icon: "bi-box-seam" },
  { path: "/recipes", label: "Menu & costing", icon: "bi-calculator" },
  { path: "/invoices-waste", label: "Invoices & waste", icon: "bi-receipt" },
  { path: "/transfers", label: "Stock transfers", icon: "bi-arrow-left-right" },
  { path: "/sales", label: "EPOS sales & variance", icon: "bi-bar-chart-line" },
  { path: "/cellar", label: "Cellar & keg tracker", icon: "bi-beer" },
  { path: "/rota", label: "Rota & people", icon: "bi-calendar-week" },
  { path: "/team", label: "People & access", icon: "bi-people" },
  { path: "/operations", label: "Daily operations", icon: "bi-clipboard-check" },
  { path: "/compliance", label: "Compliance", icon: "bi-shield-check" },
  { path: "/reports", label: "Reports", icon: "bi-graph-up" },
  { path: "/calendar", label: "Events & briefings", icon: "bi-calendar-event" },
  { path: "/notifications", label: "Notifications", icon: "bi-bell" },
  { path: "/menu-admin", label: "QR menu", icon: "bi-qr-code" }
];

export async function renderApp(root, context) {
  const client = await getSupabase(context.config);
  if (!client) throw new Error("Supabase configuration is missing.");
  let recoveryMode = new URLSearchParams(location.search).get("type") === "recovery" || new URLSearchParams(location.hash.slice(1)).get("type") === "recovery";
  client.auth.onAuthStateChange(event => {
    if (event === "PASSWORD_RECOVERY") {
      recoveryMode = true;
      renderAuthPage(root, client, { recovery: true });
    }
  });
  const { data: { session }, error } = await client.auth.getSession();
  if (error) throw error;
  if (recoveryMode) { renderAuthPage(root, client, { recovery: true }); return; }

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

  const pendingVenueCode = sessionStorage.getItem("tavernstack.pendingVenueCode");
  if (pendingVenueCode) {
    const { error: joinError } = await client.rpc("accept_venue_access_code", { p_code: pendingVenueCode });
    sessionStorage.removeItem("tavernstack.pendingVenueCode");
    if (joinError) sessionStorage.setItem("tavernstack.pendingVenueCodeError", joinError.message);
    else sessionStorage.removeItem("tavernstack.pendingVenueCodeError");
  }

  const offlineKey = "tavernstack.offlineWorkspace";
  let memberships=null, companies=null, venues=null, offlineWorkspace=null;
  try { offlineWorkspace=JSON.parse(localStorage.getItem(offlineKey)||"null"); } catch {}
  const membershipResult = await client.from("company_memberships")
    .select("company_id, role, joined_at").eq("user_id", session.user.id).eq("status", "active").order("joined_at", { ascending: true });
  if (membershipResult.error) {
    if (!navigator.onLine && offlineWorkspace?.user_id===session.user.id) {
      memberships=offlineWorkspace.memberships||[];companies=offlineWorkspace.companies||[];venues=offlineWorkspace.venues||[];
    } else throw membershipResult.error;
  } else memberships=membershipResult.data||[];
  if (!memberships?.length) {
    renderOnboardingPage(root, client, session.user);
    return;
  }

  if (navigator.onLine) {
    const companyIds = [...new Set(memberships.map(item => item.company_id))];
    const companyResult = await client.from("companies").select("id,name,lifecycle_status,industry_key").in("id", companyIds).order("name");
    if (companyResult.error) throw companyResult.error;
    companies=companyResult.data||[];
  }
  const companyStorageKey = "tavernstack.company";
  const storedCompanyId = localStorage.getItem(companyStorageKey);
  const membership = memberships.find(item => item.company_id === storedCompanyId) || memberships[0];
  const company = (companies || []).find(item => item.id === membership.company_id) || null;
  if (membership.company_id !== storedCompanyId) localStorage.setItem(companyStorageKey, membership.company_id);

  if (navigator.onLine) {
    const venueResult = await client.from("venues").select("id,name,status").eq("company_id", membership.company_id).eq("status","active").order("name");
    if (venueResult.error) throw venueResult.error;
    venues=venueResult.data||[];
    localStorage.setItem(offlineKey,JSON.stringify({user_id:session.user.id,memberships,companies,venues,cached_at:new Date().toISOString()}));
  }
  const availableVenues = venues || [];
  const venueStorageKey = "tavernstack.venue." + membership.company_id;
  const storedVenueId = localStorage.getItem(venueStorageKey);
  const venue = availableVenues.find(item => item.id === storedVenueId) || availableVenues[0] || null;
  if (venue && venue.id !== storedVenueId) localStorage.setItem(venueStorageKey, venue.id);

  const { data: platformAdmin, error: platformAdminError } = await client.from("platform_admins").select("user_id").eq("user_id",session.user.id).eq("active",true).maybeSingle();
  if (platformAdminError) throw platformAdminError;
  const isHospitality = !company?.industry_key || company.industry_key === "hospitality";
  const visibleNav = isHospitality ? [...nav] : [
    { path: "/dashboard", label: "Overview", icon: "bi-grid-1x2" },
    { path: "/business-hub", label: "Business hub", icon: "bi-briefcase" },
    { path: "/team", label: "People & access", icon: "bi-people" },
    { path: "/workspace", label: "Company & locations", icon: "bi-buildings" },
    { path: "/notifications", label: "Notifications", icon: "bi-bell" }
  ];
  if (platformAdmin) visibleNav.push({ path: "/platform", label: "Platform admin", icon: "bi-shield-lock" });
  if (["owner","admin","manager"].includes(membership.role) && !visibleNav.some(item => item.path === "/workspace")) visibleNav.splice(2,0,{path:"/workspace",label:"Company & venues",icon:"bi-buildings"});
  const pages = [
    ["/dashboard", { title: "Overview", description: "A clear view of what needs attention today.", render: container => isHospitality ? renderDashboard(container, client, membership.company_id, venue, company, membership.role, session.user) : renderBusinessOverviewPage(container, client, membership.company_id, company, venue) }],
    ["/business-hub", { title: "Business hub", description: "Manage contacts, jobs and tasks across your business.", render: container => renderBusinessHubPage(container, client, membership.company_id, venue, membership.role, session.user, company?.industry_key || "hospitality") }],\n    ["/business-inventory", { title: "Inventory", description: "Manage products, parts and stock movements.", render: container => renderBusinessInventoryPage(container, client, membership.company_id, venue, session.user) }],
    ["/stock", { title: "Stock & orders", description: "Inventory, stocktakes, suppliers and purchasing.", render: container => renderStockPage(container, client, membership.company_id, venue, membership.role) }],
    ["/recipes", { title: "Menu & costing", description: "Recipes, ingredient costs and gross profit.", render: container => renderRecipesPage(container, client, membership.company_id, venue, membership.role) }],
    ["/invoices-waste", { title: "Invoices & waste", description: "Supplier invoice matching and stock wastage.", render: container => renderInvoicesWastePage(container, client, membership.company_id, venue, membership.role) }],
    ["/transfers", { title: "Stock transfers", description: "Move stock between venues with receiving confirmation.", render: container => renderTransfersPage(container, client, membership.company_id, venue, membership.role) }],
    ["/sales", { title: "EPOS sales & variance", description: "Import till sales and compare actual and theoretical stock usage.", render: container => renderSalesPage(container, client, membership.company_id, venue, membership.role) }],
    ["/cellar", { title: "Cellar & keg tracker", description: "Track keg changes, line cleaning and temperature readings.", render: container => renderCellarPage(container, client, membership.company_id, venue, membership.role) }],
    ["/rota", { title: "Rota & people", description: "Plan shifts, manage requests and keep track of the team.", render: container => renderPeoplePlanningPage(container, client, membership.company_id, venue, membership.role, session.user) }],
    ["/team", { title: "People & access", description: "Your team, shifts, availability and approvals.", render: container => renderTeamPage(container, client, membership.company_id, session.user, membership.role) }],
    ["/workspace", { title: "Company & venues", description: "Manage company details and locations.", render: container => renderWorkspacePage(container, client, membership.company_id, membership.role) }],
    ["/operations", { title: "Daily operations", description: "Keep every shift running consistently.", render: container => renderOperationsPage(container, client, membership.company_id, venue, membership.role, session.user) }],
    ["/compliance", { title: "Compliance", description: "Keep essential records organised and visible.", render: container => renderCompliancePage(container, client, membership.company_id, venue, membership.role, session.user) }],
    ["/reports", { title: "Reports", description: "Understand performance across your venue.", render: container => renderReportsPage(container, client, membership.company_id, venue, membership.role) }],
    ["/calendar", { title: "Events & briefings", description: "Plan events, supplier deliveries and public holidays.", render: container => renderCalendarPage(container, client, membership.company_id, venue, session.user) }],
    ["/notifications", { title: "Notifications", description: "Your venue alerts and personal preferences.", render: container => renderNotificationsPage(container, client, membership.company_id, venue, session.user) }],
    ["/menu-admin", { title: "QR menu", description: "Publish your guest-facing menu.", render: container => renderPublicMenuAdminPage(container, client, membership.company_id, venue, session.user, membership.role) }],
    ["/platform", { title: "Platform admin", description: "Manage BusinessOS companies and access requests.", render: container => {
      if (!platformAdmin) {
        container.innerHTML = '<section class="ts-access-denied" role="alert"><h2>Access restricted</h2><p>This area is only available to authorised BusinessOS platform administrators.</p></section>';
        return;
      }
      renderPlatformAdminPage(container, client, session.user);
    } }]
  ];
  const sharedPaths = new Set(["/dashboard","/business-hub","/business-inventory","/team","/workspace","/notifications","/platform"]);
  (isHospitality ? pages : pages.filter(([path]) => sharedPaths.has(path))).forEach(([path, definition]) => registerRoute(path, definition));
  let currentPath = location.hash.slice(1) || "/dashboard";
  if (!getRoute(currentPath)) currentPath = "/dashboard";

  function mobileTabbar() {
    const primaryPaths = isHospitality ? ["/dashboard", "/stock", "/recipes", "/rota"] : ["/dashboard", "/business-hub", "/business-inventory"];
    const primary = visibleNav.filter(item => primaryPaths.includes(item.path));
    const secondary = visibleNav.filter(item => !primaryPaths.includes(item.path));
    const moreActive = secondary.some(item => item.path === currentPath);
    return '<nav class="mobile-tabbar" aria-label="Mobile navigation">' +
      primary.map(item => '<a href="#' + item.path + '" data-route="' + item.path + '" class="' + (currentPath === item.path ? 'is-active' : '') + '"><i class="bi ' + item.icon + '"></i><span>' + ({"/dashboard":"Home","/business-hub":"Work","/business-inventory":"Stock","/stock":"Stock","/recipes":"Menu","/rota":"Rota"}[item.path]) + '</span></a>').join("") +
      '<button class="mobile-more-toggle ' + (moreActive ? 'is-active' : '') + '" id="mobile-more-toggle" type="button" aria-expanded="false" aria-controls="mobile-more-menu"><i class="bi bi-grid"></i><span>More</span></button>' +
      '<div class="mobile-more-menu" id="mobile-more-menu" hidden>' +
      secondary.map(item => '<a href="#' + item.path + '" data-route="' + item.path + '" class="' + (currentPath === item.path ? 'is-active' : '') + '"><i class="bi ' + item.icon + '"></i><span>' + item.label + '</span></a>').join("") +
      '</div></nav>';
  }

  function openCommandPalette() {
    let dialog = root.querySelector("#command-palette");
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.id = "command-palette";
      dialog.className = "command-palette";
      dialog.innerHTML = '<form method="dialog" class="command-palette__panel"><div class="command-palette__search"><i class="bi bi-search"></i><input id="command-search" type="search" placeholder="Search pages and actions…" autocomplete="off"><kbd>ESC</kbd></div><div id="command-results" class="command-palette__results"></div><p class="command-palette__hint">Navigate BusinessOS · Ctrl K</p></form>';
      root.append(dialog);
      dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
    }
    const input = dialog.querySelector("#command-search");
    const results = dialog.querySelector("#command-results");
    const draw = () => {
      const term = input.value.trim().toLowerCase();
      const matches = visibleNav.filter(item => item.label.toLowerCase().includes(term));
      results.innerHTML = matches.map(item => '<button type="button" data-command-route="' + item.path + '"><i class="bi ' + item.icon + '"></i><span>' + item.label + '</span><kbd>↵</kbd></button>').join("") || '<p class="command-palette__empty">No matching pages.</p>';
      results.querySelectorAll("[data-command-route]").forEach(button => button.addEventListener("click", () => {
        currentPath = button.dataset.commandRoute;
        location.hash = currentPath;
        dialog.close();
        paint();
      }));
    };
    input.value = "";
    draw();
    input.oninput = draw;
    dialog.showModal();
    requestAnimationFrame(() => input.focus());
  }

  function paint() {
    const route = getRoute(currentPath);
    root.innerHTML = `
      <div class="app-frame">
        ${renderSidebar(visibleNav, currentPath, company?.name, venue?.name, availableVenues, venue?.id)}
        <div class="app-main">
          ${renderTopbar(context.config, session.user, membership.role, companies || [], membership.company_id)}
          <main class="page-content" id="page-content"></main>
        </div>
        ${mobileTabbar()}
      </div>`;
    const joinError = sessionStorage.getItem("tavernstack.pendingVenueCodeError");
    if (joinError) {
      const alert = document.createElement("div");
      alert.className = "ts-inline-alert";
      alert.setAttribute("role","alert");
      alert.textContent = "Venue code: " + joinError;
      root.querySelector("#page-content").before(alert);
      sessionStorage.removeItem("tavernstack.pendingVenueCodeError");
    }
    route.render(root.querySelector("#page-content"));
    root.querySelector("#venue-switcher")?.addEventListener("change", event => {
      localStorage.setItem(venueStorageKey, event.target.value);
      location.reload();
    });
    root.querySelector("#command-open")?.addEventListener("click", openCommandPalette);
    const moreToggle = root.querySelector("#mobile-more-toggle");
    const moreMenu = root.querySelector("#mobile-more-menu");
    moreToggle?.addEventListener("click", () => {
      const opening = moreMenu.hidden;
      moreMenu.hidden = !opening;
      moreToggle.setAttribute("aria-expanded", String(opening));
    });

    root.querySelector("#company-switcher")?.addEventListener("change", event => {
      localStorage.setItem(companyStorageKey, event.target.value);
      location.hash = "/dashboard";
      location.reload();
    });
    root.querySelectorAll("[data-route]").forEach(link => link.addEventListener("click", event => {
      event.preventDefault();
      currentPath = link.dataset.route;
      location.hash = currentPath;
      paint();
    }));
    root.querySelector("#sign-out")?.addEventListener("click", async () => {
      try { await clearOfflineStocktakeData(); } catch (cacheError) { console.warn("Could not clear offline stocktake cache", cacheError); }
      localStorage.removeItem("tavernstack.offlineWorkspace");
      localStorage.removeItem("tavernstack.company");
      Object.keys(localStorage).filter(key => key.startsWith("tavernstack.venue.")).forEach(key => localStorage.removeItem(key));
      const { error: signOutError } = await client.auth.signOut();
      if (signOutError) console.error(signOutError);
      location.hash = "";
      location.reload();
    });
  }

  window.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openCommandPalette();
    }
  });
  window.addEventListener("hashchange", () => {
    const nextHash = location.hash.slice(1) || "/dashboard";
    if (nextHash.startsWith("/invite/")) {
      renderInvitationPage(root, client, session.user, nextHash.split("/")[2] || "");
      return;
    }
    currentPath = getRoute(nextHash) ? nextHash : "/dashboard";
    if (currentPath !== nextHash) location.hash = currentPath;
    paint();
  });
  paint();
}
