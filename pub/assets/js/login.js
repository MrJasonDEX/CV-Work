const form = document.getElementById("loginForm");
const message = document.getElementById("authMessage");
const button = document.getElementById("submitButton");

function showMessage(text, type = "info") {
  message.textContent = text;
  message.style.background = type === "error" ? "#fff0f0" : type === "success" ? "#effaf3" : "#f2efff";
  message.style.borderColor = type === "error" ? "#f4cccc" : type === "success" ? "#ccebd5" : "#e5ddff";
  message.style.color = type === "error" ? "#9b2929" : type === "success" ? "#24663c" : "#5b48a3";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!window.tavernstack) return showMessage("The secure sign-in service did not load. Refresh and try again.", "error");
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  button.disabled = true;
  button.textContent = "Signing in…";
  try {
    const { error } = await window.tavernstack.auth.signInWithPassword({ email, password });
    if (error) throw error;
    window.location.assign("app/");
  } catch (error) {
    showMessage(error.message || "We could not sign you in. Check your details and try again.", "error");
  } finally {
    button.disabled = false;
    button.textContent = "Sign in";
  }
});

(async () => {
  if (!window.tavernstack) return;
  const { data } = await window.tavernstack.auth.getSession();
  if (data.session) window.location.replace("app/");
})();
