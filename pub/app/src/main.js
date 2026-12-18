import { renderApp } from "./shell/app-shell.js";
import { getRuntimeConfig } from "./core/config.js";

window.__BUSINESSOS_STARTED__ = true;
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js?v=businessos-p1").catch(error => console.warn("BusinessOS offline shell registration failed:", error)));
}
const root = document.querySelector("#app");

function showStartupError(message) {
  const main = document.createElement("main");
  main.className = "startup-error";
  const mark = document.createElement("div");
  mark.className = "startup-error__mark";
  mark.textContent = "T";
  const heading = document.createElement("h1");
  heading.textContent = "We couldn't load BusinessOS";
  const detail = document.createElement("p");
  detail.textContent = message;
  const retry = document.createElement("button");
  retry.className = "btn btn-dark";
  retry.type = "button";
  retry.textContent = "Try again";
  retry.addEventListener("click", () => location.reload());
  main.append(mark, heading, detail, retry);
  root.replaceChildren(main);
}

try {
  const config = getRuntimeConfig();
  const startup = renderApp(root, { config });
  const timeout = new Promise((_, reject) => {
    window.setTimeout(() => reject(new Error("The connection is taking longer than expected. Please check your internet connection and try again.")), 15000);
  });
  await Promise.race([startup, timeout]);
} catch (error) {
  console.error("BusinessOS failed to initialise:", error);
  showStartupError(error?.message || "An unexpected startup error occurred.");
}
