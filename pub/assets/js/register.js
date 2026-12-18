const form = document.getElementById("registerForm");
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
  if (!window.tavernstack) return showMessage("The account service did not load. Refresh and try again.", "error");
  const name = form.elements.name.value.trim();
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  if (password.length < 8) return showMessage("Choose a password with at least 8 characters.", "error");
  button.disabled = true;
  button.textContent = "Creating account…";
  try {
    const { data, error } = await window.tavernstack.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: name },
        emailRedirectTo: new URL("app/", window.location.href).toString()
      }
    });
    if (error) throw error;
    if (data.session) {
      window.location.assign("app/");
      return;
    }
    showMessage("Account created. Check your inbox for the verification link, then return here to sign in.", "success");
    form.reset();
    button.textContent = "Account created";
  } catch (error) {
    showMessage(error.message || "We could not create your account. Please try again.", "error");
    button.disabled = false;
    button.textContent = "Create account";
  }
});
