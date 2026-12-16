import { renderApp } from "./shell/app-shell.js";
import { getRuntimeConfig } from "./core/config.js";

const root = document.querySelector("#app");

try {
  const config = getRuntimeConfig();
  await renderApp(root, { config });
} catch (error) {
  console.error("TavernStack failed to initialise:", error);
  root.innerHTML = `
    <main class="startup-error">
      <div class="startup-error__mark">T</div>
      <h1>We couldn't start TavernStack</h1>
      <p>Check the application configuration and refresh the page.</p>
      <button class="btn btn-dark" type="button" onclick="location.reload()">Try again</button>
    </main>`;
}
