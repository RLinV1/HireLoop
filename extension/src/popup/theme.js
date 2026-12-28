"use strict";

(function () {
  const system = matchMedia("(prefers-color-scheme: dark)");
  let pick;

  function paint() {
    document.documentElement.classList.toggle("dark", pick === "dark" || (pick !== "light" && system.matches));
  }

  paint();
  system.addEventListener("change", paint);
  chrome.storage.local.get("appearance").then(({ appearance }) => {
    pick = appearance;
    paint();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes.appearance) return;
    pick = changes.appearance.newValue;
    paint();
  });
})();
