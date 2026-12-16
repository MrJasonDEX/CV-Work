import { renderApp } from "./shell/app-shell.js";
import { getRuntimeConfig } from "./core/config.js";

const root = document.querySelector("#app");

function showStartupError(message) {
  root.innerHTML = `
    <main class="startup-error">
      <div class="startup-error__mark">T</div>
      <h1>We couldn't load TavernStack</h1>
      <p>${message}</p>
      <button class="btn btn-dark" type="button" onclick="location.reload()">Try again</button>
    </main>`;
}

try {
  const config = getRuntimeConfig();
  const startup = renderApp(root, { config });
  const timeout = new Promise((_, reject) => {
    window.setTimeout(() => reject(new Error("The connection is taking longer than expected. Please check your internet connection and try again.")), 15000);
  });
  await Promise.race([startup, timeout]);
} catch (error) {
  console.error("TavernStack failed to initialise:", error);
  showStartupError(error?.message || "An unexpected startup error occurred.");
}
