export function renderOnboardingPage(container, client, user) {
  container.innerHTML = `
    <main class="onboarding-layout">
      <header class="onboarding-header"><a class="brand-lockup" href="#"><span class="brand-symbol">B</span><span><strong>BusinessOS</strong><small>BUSINESS MANAGEMENT</small></span></a><button class="onboarding-signout" type="button" id="onboarding-signout">Sign out</button></header>
      <section class="onboarding-content">
        <span class="section-kicker">LET'S GET YOU SET UP</span>
        <h1>Create your workspace</h1>
        <p class="onboarding-intro">Start with your company and business type. You can add locations, choose tools and invite your team afterwards.</p>
        <form id="workspace-form" class="workspace-form">
          <div class="auth-field"><label for="company-name">Company or business name</label><input id="company-name" name="company" required minlength="2" maxlength="120" placeholder="e.g. The Smith Group"></div>
          <div class="auth-field"><label for="industry-type">What type of business do you run?</label><select id="industry-type" name="industry" required><option value="hospitality">Hospitality — pubs, bars, restaurants and cafés</option><option value="mobile_repair">Mobile & electronics repair</option><option value="retail">Retail and shops</option><option value="professional_services">Professional services</option><option value="health_beauty">Health and beauty</option><option value="automotive">Automotive and garages</option><option value="construction">Construction and trades</option><option value="other">Other business</option></select></div>
          <div class="auth-field"><label for="venue-name">First location / branch name</label><input id="venue-name" name="venue" required minlength="2" maxlength="120" placeholder="e.g. Mobile Solutions — The Forge"></div>
          <div class="auth-field"><label for="venue-address">Business address <span class="text-secondary fw-normal">(optional)</span></label><input id="venue-address" name="address" maxlength="300" placeholder="Street, town or postcode"></div>
          <p id="workspace-feedback" class="auth-feedback" role="status" aria-live="polite"></p>
          <button id="workspace-submit" class="auth-submit" type="submit">Create workspace <i class="bi bi-arrow-right"></i></button>
        </form>
        <p class="onboarding-note"><i class="bi bi-shield-check me-1"></i> You'll become the company owner. You can manage access, locations and business tools at any time.</p>
      </section>
    </main>`;
  container.querySelector("#onboarding-signout").addEventListener("click", async () => {
    await client.auth.signOut();
    location.reload();
  });
  const form=container.querySelector("#workspace-form");
  const button=container.querySelector("#workspace-submit");
  const feedback=container.querySelector("#workspace-feedback");
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    button.disabled=true;
    feedback.textContent="";
    const {error}=await client.rpc("create_company_with_venue",{
      p_company_name:form.elements.company.value.trim(),
      p_venue_name:form.elements.venue.value.trim(),
      p_address:form.elements.address.value.trim() || null,
      p_industry_key:form.elements.industry.value
    });
    if(error){feedback.textContent=error.message || "We couldn't create your workspace.";button.disabled=false;return;}
    location.reload();
  });
}
