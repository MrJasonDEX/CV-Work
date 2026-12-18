const APP_URL = "https://alljason.co.uk/pub/app/";

export function renderAuthPage(container, client, options = {}) {
  const recovery = options.recovery === true;
  container.innerHTML = `
    <main class="auth-layout">
      <section class="auth-brand">
        <a class="brand-lockup" href="../" aria-label="BusinessOS"><span class="brand-symbol">T</span><span><strong>BusinessOS</strong><small>BUSINESS MANAGEMENT</small></span></a>
        <div class="auth-brand__message"><span class="welcome-tag">RUN YOUR BUSINESS WITH CLARITY</span><h1>Everything behind a better business.</h1><p>Customers, jobs, stock, people and daily operations, brought together in one organised workspace.</p></div>
        <span class="auth-brand__foot">BUSINESSOS · PUB OPERATIONS</span>
      </section>
      <section class="auth-panel"><div class="auth-panel__inner">
        <div class="auth-mobile-brand"><span class="brand-symbol">T</span><strong>BusinessOS</strong></div>
        <div class="auth-heading"><span class="section-kicker">YOUR WORKSPACE</span><h2 id="auth-title">${recovery ? "Choose a new password" : "Welcome back"}</h2><p id="auth-description">${recovery ? "Set a new password to secure your BusinessOS account." : "Sign in to continue to your venue."}</p></div>
        <form id="auth-form" class="auth-form">
          <div class="auth-field" id="name-field" hidden><label for="auth-name">Your name</label><input id="auth-name" name="name" autocomplete="name" placeholder="Full name"></div>
          <div class="auth-field" id="email-field"><label for="auth-email">Email address</label><input id="auth-email" name="email" type="email" autocomplete="email" required placeholder="you@yourpub.co.uk"></div>
          <div class="auth-field" id="password-field"><label for="auth-password" id="password-label">${recovery ? "New password" : "Password"}</label><input id="auth-password" name="password" type="password" autocomplete="${recovery ? "new-password" : "current-password"}" minlength="8" required placeholder="At least 8 characters"></div>
          <div class="auth-field" id="confirm-password-field" hidden><label for="auth-confirm-password">Confirm new password</label><input id="auth-confirm-password" name="confirm_password" type="password" autocomplete="new-password" minlength="8" placeholder="Enter your new password again"></div>
          <button class="auth-submit" type="submit" id="auth-submit">${recovery ? "Update password" : 'Sign in <i class="bi bi-arrow-right"></i>'}</button>
          <p class="auth-feedback" id="auth-feedback" role="status" aria-live="polite"></p>
        </form>
        <div class="auth-links" id="auth-links"><button type="button" id="auth-toggle">Create an account</button><button type="button" id="auth-reset">Forgot password?</button></div>
        <div class="auth-join" id="auth-join"><button type="button" id="show-venue-code"><i class="bi bi-qr-code-scan"></i> Join with a venue code</button><div id="venue-code-panel" hidden><label for="venue-code-input">Venue access code</label><input id="venue-code-input" autocomplete="off" autocapitalize="characters" maxlength="40" placeholder="Enter your code"><p>Sign in or create an account, and we'll add you to the invited venue.</p></div></div>
        <p class="auth-terms">By continuing, you agree to use BusinessOS in accordance with your organisation's access policies.</p>
      </div></section>
    </main>`;

  const form = container.querySelector("#auth-form");
  const feedback = container.querySelector("#auth-feedback");
  const title = container.querySelector("#auth-title");
  const description = container.querySelector("#auth-description");
  const submit = container.querySelector("#auth-submit");
  const toggle = container.querySelector("#auth-toggle");
  const nameField = container.querySelector("#name-field");
  const emailField = container.querySelector("#email-field");
  const email = form.elements.email;
  const password = form.elements.password;
  const confirmPassword = form.elements.confirm_password;
  const codePanel = container.querySelector("#venue-code-panel");
  const codeInput = container.querySelector("#venue-code-input");
  let mode = recovery ? "recovery" : "signin";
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

  if (recovery) {
    emailField.hidden = true;
    email.required = false;
    nameField.hidden = true;
    confirmPassword.closest(".auth-field").hidden = false;
    container.querySelector("#auth-links").hidden = true;
    container.querySelector("#auth-join").hidden = true;
  } else {
    toggle.addEventListener("click", () => setMode(mode === "signup" ? "signin" : "signup"));
    container.querySelector("#show-venue-code").addEventListener("click", () => {
      codePanel.hidden = !codePanel.hidden;
      if (!codePanel.hidden) codeInput.focus();
    });
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    feedback.textContent = "";
    submit.disabled = true;
    const emailAddress = email.value.trim();
    const pass = password.value;
    const venueCode = codePanel.hidden ? "" : codeInput.value.trim().toUpperCase();
    try {
      if (mode === "recovery") {
        if (pass !== confirmPassword.value) throw new Error("The passwords do not match.");
        const { error } = await client.auth.updateUser({ password: pass });
        if (error) throw error;
        feedback.textContent = "Your password has been updated. Opening your workspace…";
        location.hash = "#/dashboard";
        location.reload();
        return;
      }
      if (!codePanel.hidden && !venueCode) throw new Error("Enter the venue code you were given.");
      if (venueCode) sessionStorage.setItem("tavernstack.pendingVenueCode", venueCode);
      if (mode === "signup") {
        const fullName = form.elements.name.value.trim();
        const { data, error } = await client.auth.signUp({ email: emailAddress, password: pass, options: { data: { full_name: fullName }, emailRedirectTo: authRedirectUrl } });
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
        const { error } = await client.auth.signInWithPassword({ email: emailAddress, password: pass });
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
    } finally {
      submit.disabled = false;
    }
  });

  if (!recovery) container.querySelector("#auth-reset").addEventListener("click", async () => {
    const emailAddress = email.value.trim();
    if (!emailAddress) { feedback.textContent = "Enter your email address first."; return; }
    feedback.textContent = "";
    try {
      const { error } = await client.auth.resetPasswordForEmail(emailAddress, { redirectTo: authRedirectUrl });
      if (error) throw error;
      feedback.textContent = "If an account exists for that address, a password reset email has been sent.";
    } catch (error) { feedback.textContent = error.message || "We couldn't send a password reset email."; }
  });
}
