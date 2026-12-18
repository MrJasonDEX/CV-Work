import { renderPageHeading } from "../../shared/page-heading.js";

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function renderInvitationPage(container, client, user, token) {
  container.innerHTML = `
    <main class="onboarding-layout">
      <header class="onboarding-header"><a class="brand-lockup" href="../"><span class="brand-symbol">B</span><span><strong>BusinessOS</strong><small>BUSINESS MANAGEMENT</small></span></a></header>
      <section class="onboarding-content">
        <span class="section-kicker">TEAM INVITATION</span>
        <h1>Join your team</h1>
        <p class="onboarding-intro">You're signed in as <strong>${user.email || "your account"}</strong>. Accept the invitation to join the company workspace.</p>
        <div class="workspace-form"><p id="invitation-feedback" class="auth-feedback" role="status" aria-live="polite"></p><button class="auth-submit" id="accept-invitation" type="button">Accept invitation <i class="bi bi-arrow-right"></i></button></div>
      </section>
    </main>`;
  container.querySelector("#accept-invitation").addEventListener("click", async event => {
    const button = event.currentTarget;
    const feedback = container.querySelector("#invitation-feedback");
    button.disabled = true;
    feedback.textContent = "";
    try {
      const tokenHash = await sha256(token);
      const { error } = await client.rpc("accept_company_invitation", { p_token_hash: tokenHash });
      if (error) throw error;
      history.replaceState(null, "", location.pathname);
      location.hash = "/dashboard";
      location.reload();
    } catch (error) {
      feedback.textContent = error.message || "This invitation could not be accepted.";
      button.disabled = false;
    }
  });
}
