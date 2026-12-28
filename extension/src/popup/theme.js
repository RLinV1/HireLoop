"use strict";

(function () {
  const system = matchMedia("(prefers-color-scheme: dark)");
  let web;
  let own;

  function paint() {
    const pick = own && own !== "website" ? own : web;
    document.documentElement.classList.toggle("dark", pick === "dark" || (pick !== "light" && system.matches));
  }

  paint();
  system.addEventListener("change", paint);
  chrome.storage.local.get(["webTheme", "appearance"]).then(({ webTheme, appearance }) => {
    web = webTheme;
    own = appearance;
    paint();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.webTheme) web = changes.webTheme.newValue;
    if (changes.appearance) own = changes.appearance.newValue;
    paint();
  });
})();
