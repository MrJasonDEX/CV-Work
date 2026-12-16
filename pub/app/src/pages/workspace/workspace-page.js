import { renderPageHeading } from "../../shared/page-heading.js";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" })[char]);

const timezones = [
  ["Europe/London","United Kingdom (London)"],
  ["Europe/Dublin","Ireland (Dublin)"],
  ["UTC","UTC"]
];

export async function renderWorkspacePage(container, client, companyId, currentRole) {
  const canEditCompany = ["owner","admin"].includes(currentRole);
  const canManageVenues = ["owner","admin","manager"].includes(currentRole);
  container.innerHTML = `
    ${renderPageHeading("Company & venues", "Manage your organisation details and the places your teams operate.") }
    <div class="workspace-feedback" id="workspace-feedback" role="status" aria-live="polite"></div>
    <section class="workspace-section">
      <div class="workspace-section-heading"><div><span class="section-kicker">ORGANISATION</span><h2>Company details</h2><p>These details identify your business across TavernStack.</p></div><span class="workspace-access" id="company-lifecycle">Loading account status</span></div>
      <form class="workspace-company-form" id="company-form">
        <label class="workspace-field workspace-field--wide">Company name<input name="name" required minlength="2" maxlength="120" placeholder="Your company name"></label>
        <label class="workspace-field">Contact email<input name="contact_email" type="email" maxlength="254" placeholder="office@example.co.uk"></label>
        <label class="workspace-field">Contact phone<input name="contact_phone" type="tel" maxlength="40" placeholder="+44"></label>
        <label class="workspace-field">Website<input name="website" type="url" maxlength="255" placeholder="https://"></label>
        <label class="workspace-field workspace-field--wide">Registered / head office address<textarea name="registered_address" rows="2" maxlength="500" placeholder="Business address"></textarea></label>
        <div class="workspace-form-footer"><span class="workspace-muted">Company trial and account status are managed separately by TavernStack.</span><button class="workspace-primary" type="submit" ${canEditCompany ? "" : "disabled"}>Save company details</button></div>
      </form>
    </section>
    <section class="workspace-section">
      <div class="workspace-section-heading"><div><span class="section-kicker">YOUR LOCATIONS</span><h2>Venues</h2><p>Each pub has its own stock, team responsibilities and operational records.</p></div><button class="workspace-primary" id="add-venue" type="button" ${canManageVenues ? "" : "hidden"}><i class="bi bi-plus-lg"></i> Add venue</button></div>
      <div class="workspace-venue-list" id="venue-list"><div class="workspace-loading">Loading venues…</div></div>
    </section>
    <section class="workspace-editor" id="venue-editor" hidden>
      <div class="workspace-editor-heading"><div><h3 id="venue-editor-title">Add a venue</h3><p>Enter the details for this location.</p></div><button class="workspace-close" id="close-venue-editor" type="button" aria-label="Close"><i class="bi bi-x-lg"></i></button></div>
      <form id="venue-form" class="workspace-venue-form">
        <input type="hidden" name="id">
        <label class="workspace-field">Venue name<input name="name" required minlength="2" maxlength="120" placeholder="e.g. The Crown"></label>
        <label class="workspace-field">Address<input name="address" maxlength="500" placeholder="Street, town, postcode"></label>
        <label class="workspace-field">Time zone<select name="timezone">${timezones.map(([value,label]) => `<option value="${value}">${label}</option>`).join("")}</select></label>
        <label class="workspace-field" id="venue-status-field">Status<select name="status"><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
        <div class="workspace-form-footer"><span class="workspace-muted">Venue times use the selected local time zone.</span><button class="workspace-primary" type="submit">Save venue</button></div>
      </form>
    </section>`;

  const feedback = container.querySelector("#workspace-feedback");
  const companyForm = container.querySelector("#company-form");
  const venueList = container.querySelector("#venue-list");
  const editor = container.querySelector("#venue-editor");
  const venueForm = container.querySelector("#venue-form");
  const showError = message => { feedback.textContent = message || ""; };

  const [{ data: company, error: companyError }, { data: venues, error: venueError }] = await Promise.all([
    client.from("companies").select("id,name,contact_email,contact_phone,website,registered_address,lifecycle_status").eq("id",companyId).maybeSingle(),
    client.from("venues").select("id,name,address,timezone,status,created_at").eq("company_id",companyId).order("name")
  ]);
  container.querySelector("#company-lifecycle").textContent = "Account: " + (company?.lifecycle_status || "unknown");
  if (companyError || venueError) {
    showError((companyError || venueError).message);
    venueList.innerHTML = '<p class="workspace-empty">We could not load your workspace details.</p>';
    return;
  }
  for (const key of ["name","contact_email","contact_phone","website","registered_address"]) {
    companyForm.elements[key].value = company?.[key] || "";
    companyForm.elements[key].readOnly = !canEditCompany;
  }
  companyForm.querySelectorAll("input,textarea").forEach(field => { field.disabled = !canEditCompany; });
  companyForm.querySelector("button[type=submit]").hidden = !canEditCompany;

  const drawVenues = items => {
    venueList.innerHTML = items.length ? items.map(venue => `
      <article class="workspace-venue">
        <span class="workspace-venue-icon"><i class="bi bi-shop-window"></i></span>
        <div class="workspace-venue-main"><strong>${escapeHtml(venue.name)}</strong><span>${escapeHtml(venue.address || "No address added")}</span><small>${escapeHtml(venue.timezone)} · ${venue.status === "active" ? "Active" : "Inactive"}</small></div>
        ${canManageVenues ? `<button type="button" class="workspace-edit" data-edit-venue="${venue.id}"><i class="bi bi-pencil"></i><span>Edit</span></button>` : ""}
      </article>`).join("") : '<p class="workspace-empty">No venues have been added yet.</p>';
    venueList.querySelectorAll("[data-edit-venue]").forEach(button => button.addEventListener("click", () => {
      const venue = items.find(item => item.id === button.dataset.editVenue);
      if (!venue) return;
      venueForm.elements.id.value = venue.id;
      venueForm.elements.name.value = venue.name;
      venueForm.elements.address.value = venue.address || "";
      venueForm.elements.timezone.value = venue.timezone || "Europe/London";
      venueForm.elements.status.value = venue.status;
      venueForm.elements.status.disabled = !canEditCompany;
      container.querySelector("#venue-editor-title").textContent = "Edit venue";
      editor.hidden = false;
      editor.scrollIntoView({behavior:"smooth",block:"nearest"});
    }));
  };
  drawVenues(venues || []);

  companyForm.addEventListener("submit", async event => {
    event.preventDefault();
    const button = companyForm.querySelector("button[type=submit]");
    button.disabled = true; showError("");
    const f = companyForm.elements;
    const { error } = await client.rpc("update_company_profile", {
      p_company_id:companyId,p_name:f.name.value.trim(),p_contact_email:f.contact_email.value.trim(),
      p_contact_phone:f.contact_phone.value.trim(),p_website:f.website.value.trim(),
      p_registered_address:f.registered_address.value.trim()
    });
    if (error) { showError(error.message); button.disabled = false; }
    else location.reload();
  });

  const resetEditor = () => { venueForm.reset(); venueForm.elements.id.value = ""; venueForm.elements.status.disabled = !canEditCompany; editor.hidden = true; };
  container.querySelector("#add-venue").addEventListener("click", () => {
    resetEditor(); container.querySelector("#venue-editor-title").textContent = "Add a venue";
    editor.hidden = false; editor.scrollIntoView({behavior:"smooth",block:"nearest"});
  });
  container.querySelector("#close-venue-editor").addEventListener("click", resetEditor);
  venueForm.addEventListener("submit", async event => {
    event.preventDefault();
    const button = venueForm.querySelector("button[type=submit]");
    button.disabled = true; showError("");
    const f = venueForm.elements;
    const { data: id, error } = await client.rpc("save_company_venue", {
      p_company_id:companyId,p_venue_id:f.id.value || null,p_name:f.name.value.trim(),
      p_address:f.address.value.trim(),p_timezone:f.timezone.value,p_status:f.status.value
    });
    if (error) showError(error.message);
    else {
      showError("Venue saved.");
      resetEditor();
      location.reload();
      const { data: refreshed, error: refreshError } = await client.from("venues").select("id,name,address,timezone,status,created_at").eq("company_id",companyId).order("name");
      if (refreshError) showError(refreshError.message); else drawVenues(refreshed || []);
    }
    button.disabled = false;
  });
}
