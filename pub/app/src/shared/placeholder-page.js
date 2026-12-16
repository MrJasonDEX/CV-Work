import { renderPageHeading } from "./page-heading.js";

export function renderPlaceholderPage(title, description) {
  const container = document.createElement("div");
  container.innerHTML = `
    ${renderPageHeading(title, description)}
    <section class="placeholder-page">
      <span class="section-kicker">MODULE FOUNDATION</span>
      <h2 class="h4">A dedicated workspace for ${title.toLowerCase()}</h2>
      <p>${description} This area is intentionally a clean foundation while the workflows and data model are designed and implemented.</p>
    </section>`;
  return container;
}
