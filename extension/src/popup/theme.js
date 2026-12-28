"use strict";

(function () {
  const system = matchMedia("(prefers-color-scheme: dark)");
  let pick;

  function paint() {
    document.documentElement.classList.toggle("dark", pick === "dark" || (pick !== "light" && system.matches));
  }

  function follow(theme) {
    pick = theme;
    paint();
  }

  paint();
  system.addEventListener("change", paint);
  chrome.storage.local.get("webTheme").then(({ webTheme }) => follow(webTheme));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.webTheme) follow(changes.webTheme.newValue);
  });
})();
