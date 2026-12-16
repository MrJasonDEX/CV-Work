import { renderPageHeading } from "../../shared/page-heading.js";

const setupSteps = [
  { icon: "bi-buildings", title: "Set up your company", body: "Create your company profile and add the venues you manage.", action: "Company setup" },
  { icon: "bi-people", title: "Invite your team", body: "Give owners, managers and staff the right level of access.", action: "Team setup" },
  { icon: "bi-box-seam", title: "Build your stock list", body: "Add products, units, categories and supplier details.", action: "Stock setup" },
  { icon: "bi-clipboard-check", title: "Prepare daily operations", body: "Create opening, closing and handover routines.", action: "Operations setup" }
];

export function renderDashboard(container) {
  container.innerHTML = `
    ${renderPageHeading("Your venue at a glance", "A calm, practical workspace for running the pub.")}
    <section class="welcome-panel">
      <span class="welcome-tag">WELCOME TO TAVERNSTACK</span>
      <h2>Your pub. One organised place.</h2>
      <p>Bring stock, people and daily operations together. Start with the essentials and build your workspace around the way your venue actually runs.</p>
    </section>
    <section class="content-section" aria-labelledby="setup-title">
      <div class="content-section__heading"><h2 id="setup-title">Build your workspace</h2><span>Getting started</span></div>
      <div class="row g-3">
        ${setupSteps.map((step, index) => `
          <div class="col-12 col-sm-6 col-xl-3">
            <article class="setup-card">
              <div class="setup-card__icon"><i class="bi ${step.icon}"></i></div>
              <h3><span class="text-secondary me-1">0${index + 1}</span> ${step.title}</h3>
              <p>${step.body}</p>
              <a href="#/settings" aria-label="${step.action}">Set up <i class="bi bi-arrow-right"></i></a>
            </article>
          </div>`).join("")}
      </div>
    </section>
    <section class="content-section">
      <div class="content-section__heading"><h2>Designed around the shift</h2><span>Core areas</span></div>
      <div class="row g-3">
        <div class="col-12 col-md-4"><article class="module-card"><h3><i class="bi bi-box-seam me-2 text-secondary"></i>Stock & purchasing</h3><p>Know what you have, what is moving and what needs ordered.</p></article></div>
        <div class="col-12 col-md-4"><article class="module-card"><h3><i class="bi bi-people me-2 text-secondary"></i>People & shifts</h3><p>Keep your team, availability, rotas and approvals connected.</p></article></div>
        <div class="col-12 col-md-4"><article class="module-card"><h3><i class="bi bi-clipboard-check me-2 text-secondary"></i>Operations & standards</h3><p>Make handovers, checks and maintenance part of the daily rhythm.</p></article></div>
      </div>
    </section>`;
}
