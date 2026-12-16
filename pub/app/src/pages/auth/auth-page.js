const APP_URL = "https://alljason.co.uk/pub/app/";

export function renderAuthPage(container, client) {
  container.innerHTML = `
    <main class="auth-layout">
      <section class="auth-brand">
        <a class="brand-lockup" href="../" aria-label="TavernStack"><span class="brand-symbol">T</span><span><strong>TavernStack</strong><small>VENUE MANAGEMENT</small></span></a>
        <div class="auth-brand__message"><span class="welcome-tag">RUN YOUR VENUE WITH CLARITY</span><h1>Everything behind a better shift.</h1><p>Stock, people and daily operations, brought together in one organised workspace.</p></div>
        <span class="auth-brand__foot">TAVERNSTACK · PUB OPERATIONS</span>
      </section>
      <section class="auth-panel"><div class="auth-panel__inner">
        <div class="auth-mobile-brand"><span class="brand-symbol">T</span><strong>TavernStack</strong></div>
        <div class="auth-heading"><span class="section-kicker">YOUR WORKSPACE</span><h2 id="auth-title">Welcome back</h2><p id="auth-description">Sign in to continue to your venue.</p></div>
        <form id="auth-form" class="auth-form">
          <div class="auth-field" id="name-field" hidden><label for="auth-name">Your name</label><input id="auth-name" name="name" autocomplete="name" placeholder="Full name"></div>
          <div class="auth-field"><label for="auth-email">Email address</label><input id="auth-email" name="email" type="email" autocomplete="email" required placeholder="you@yourpub.co.uk"></div>
          <div class="auth-field" id="password-field"><label for="auth-password">Password</label><input id="auth-password" name="password" type="password" autocomplete="current-password" minlength="8" required placeholder="At least 8 characters"></div>
          <button class="auth-submit" type="submit" id="auth-submit">Sign in <i class="bi bi-arrow-right"></i></button>
          <p class="auth-feedback" id="auth-feedback" role="status" aria-live="polite"></p>
        </form>
        <div class="auth-links"><button type="button" id="auth-toggle">Create an account</button><button type="button" id="auth-reset">Forgot password?</button></div>
        <div class="auth-join"><button type="button" id="show-venue-code"><i class="bi bi-qr-code-scan"></i> Join with a venue code</button><div id="venue-code-panel" hidden><label for="venue-code-input">Venue access code</label><input id="venue-code-input" autocomplete="off" autocapitalize="characters" maxlength="40" placeholder="Enter your code"><p>Sign in or create an account, and we'll add you to the invited venue.</p></div></div>
        <p class="auth-terms">By continuing, you agree to use TavernStack in accordance with your organisation's access policies.</p>
      </div></section>
    </main>`;

  const form = container.querySelector("#auth-form");
  const feedback = container.querySelector("#auth-feedback");
  const title = container.querySelector("#auth-title");
  const description = container.querySelector("#auth-description");
  const submit = container.querySelector("#auth-submit");
  const toggle = container.querySelector("#auth-toggle");
  const nameField = container.querySelector("#name-field");
  const password = container.querySelector("#auth-password");
  const codePanel = container.querySelector("#venue-code-panel");
  const codeInput = container.querySelector("#venue-code-input");
  let mode = "signin";
  const authRedirectUrl = APP_URL;

  function setMode(next) {
    mode = next;
    const signup = mode === "signup";
    title.textContent = signup ? "Create your account" : "Welcome back";
    description.textContent = signup ? "Start by creating your personal login." : "Sign in to continue to your venue.";
    submit.innerHTML = signup ? 'Create account <i class="bi bi-arrow-right"></i>' : 'Sign in <i class="bi bi-arrow-right"></i>';
    toggle.textContent = signup ? "Already have an account? Sign in" : "Create an account";
    nameField.hidden = !signup;
    password.autocomplete = signup ? "new-password" : "current-password";
    feedback.textContent = "";
  }

  toggle.addEventListener("click", () => setMode(mode === "signup" ? "signin" : "signup"));
  container.querySelector("#show-venue-code").addEventListener("click", () => {
    codePanel.hidden = !codePanel.hidden;
    if (!codePanel.hidden) codeInput.focus();
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    feedback.textContent = "";
    submit.disabled = true;
    const email = form.elements.email.value.trim();
    const pass = form.elements.password.value;
    const venueCode = codePanel.hidden ? "" : codeInput.value.trim().toUpperCase();
    if (!codePanel.hidden && !venueCode) {
      feedback.textContent = "Enter the venue code you were given.";
      submit.disabled = false;
      return;
    }
    try {
      if (venueCode) sessionStorage.setItem("tavernstack.pendingVenueCode", venueCode);
      if (mode === "signup") {
        const fullName = form.elements.name.value.trim();
        const { data, error } = await client.auth.signUp({ email, password: pass, options: { data: { full_name: fullName }, emailRedirectTo: authRedirectUrl } });
        if (error) throw error;
        if (data.session) {
          if (venueCode) {
            const { error: joinError } = await client.rpc("accept_venue_access_code", { p_code: venueCode });
            if (joinError) throw joinError;
            sessionStorage.removeItem("tavernstack.pendingVenueCode");
          }
          location.reload();
        } else feedback.textContent = "Account created. Check your inbox to confirm your email, then sign in on this device to finish joining the venue.";
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password: pass });
        if (error) throw error;
        if (venueCode) {
          const { error: joinError } = await client.rpc("accept_venue_access_code", { p_code: venueCode });
          if (joinError) throw joinError;
          sessionStorage.removeItem("tavernstack.pendingVenueCode");
        }
        location.reload();
      }
    } catch (error) {
      feedback.textContent = error.message || "We couldn't complete that request.";
      if (venueCode && !sessionStorage.getItem("tavernstack.pendingVenueCode")) sessionStorage.removeItem("tavernstack.pendingVenueCode");
    } finally {
      submit.disabled = false;
    }
  });

  container.querySelector("#auth-reset").addEventListener("click", async () => {
    const email = form.elements.email.value.trim();
    if (!email) { feedback.textContent = "Enter your email address first."; return; }
    feedback.textContent = "";
    try {
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: authRedirectUrl });
      if (error) throw error;
      feedback.textContent = "If an account exists for that address, a password reset email has been sent.";
    } catch (error) { feedback.textContent = error.message || "We couldn't send the password reset email."; }
  });
}
