const form = document.getElementById("resetForm");
const message = document.getElementById("authMessage");
const button = document.getElementById("submitButton");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!window.tavernstack) { message.textContent = "The account service did not load. Refresh and try again."; return; }
  button.disabled = true;
  button.textContent = "Sending…";
  try {
    const email = form.elements.email.value.trim();
    const redirectTo = new URL("update-password.html", window.location.href).toString();
    const { error } = await window.tavernstack.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
    message.textContent = "If an account exists for that address, a password reset email is on its way. Check your inbox.";
    message.style.background = "#effaf3";
    message.style.borderColor = "#ccebd5";
    message.style.color = "#24663c";
    form.reset();
  } catch (error) {
    message.textContent = error.message || "We could not send the reset email. Please try again.";
    message.style.background = "#fff0f0";
    message.style.borderColor = "#f4cccc";
    message.style.color = "#9b2929";
  } finally {
    button.disabled = false;
    button.textContent = "Send reset link";
  }
});
