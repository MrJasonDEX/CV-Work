const form = document.getElementById("passwordForm");
const message = document.getElementById("authMessage");
const button = document.getElementById("submitButton");
let recoveryReady = false;

function notice(text, type = "info") {
  message.textContent = text;
  message.style.background = type === "error" ? "#fff0f0" : type === "success" ? "#effaf3" : "#f2efff";
  message.style.borderColor = type === "error" ? "#f4cccc" : type === "success" ? "#ccebd5" : "#e5ddff";
  message.style.color = type === "error" ? "#9b2929" : type === "success" ? "#24663c" : "#5b48a3";
}

if (window.tavernstack) {
  window.tavernstack.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY" && session) {
      recoveryReady = true;
      notice("Reset link verified. Choose your new password.");
    }
  });
  window.tavernstack.auth.getSession().then(({ data }) => {
    if (data.session && (window.location.hash.includes("type=recovery") || new URLSearchParams(window.location.search).has("code") || recoveryReady)) {
      recoveryReady = true;
      notice("Reset link verified. Choose your new password.");
    }
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!window.tavernstack || !recoveryReady) return notice("This reset link is invalid or has expired. Request a new one.", "error");
  const password = form.elements.password.value;
  if (password.length < 8) return notice("Use at least 8 characters for your password.", "error");
  if (password !== form.elements.confirm.value) return notice("The passwords do not match.", "error");
  button.disabled = true;
  button.textContent = "Updating…";
  try {
    const { error } = await window.tavernstack.auth.updateUser({ password });
    if (error) throw error;
    await window.tavernstack.auth.signOut();
    notice("Password updated successfully. You can now sign in with your new password.", "success");
    form.reset();
    button.textContent = "Password updated";
    button.disabled = true;
    setTimeout(() => window.location.assign("login.html"), 1800);
  } catch (error) {
    notice(error.message || "We could not update your password. Request a new reset link.", "error");
    button.disabled = false;
    button.textContent = "Update password";
  }
});
