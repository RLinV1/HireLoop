// The web app's way to reach the extension: Auto Apply's page posts a
// request on its own window, this script hands it to the service worker,
// and posts the answer back. The worker answers only the web app's own
// origin (the address the server names), and only Auto Apply's few
// messages and a website sign-in's one-time code (src/background.js, `fromWebApp`). Nothing from the applicant's
// profile ever crosses here. Registered on the web app's host only.
(function () {
  "use strict";
  if (globalThis.__hireloopBridge) return;
  globalThis.__hireloopBridge = true;

  window.addEventListener("message", (event) => {
    if (!chrome.runtime?.id) return;
    if (event.source !== window || event.origin !== location.origin) return;
    const data = event.data;
    if (!data || data.hireloop !== "request" || typeof data.id !== "string" || data.id.length > 100) return;
    if (!data.message || typeof data.message.type !== "string") return;
    const reply = (answer) => window.postMessage({ hireloop: "reply", id: data.id, answer }, location.origin);
    try {
      chrome.runtime.sendMessage({ type: "webApp", message: data.message }, (r) => {
        if (chrome.runtime.lastError) return reply({ ok: false, error: chrome.runtime.lastError.message });
        reply(r && r.ok ? r.data : { ok: false, error: (r && r.error) || "No answer from the extension." });
      });
    } catch (err) {
      // The extension was reloaded or removed since this page loaded.
      reply({ ok: false, error: String(err && err.message ? err.message : err) });
    }
  });

  let told;
  function tellTheme() {
    if (!chrome.runtime?.id) return;
    let theme = null;
    try {
      theme = localStorage.getItem("hireloop-theme");
    } catch {
      return;
    }
    if (theme === told) return;
    told = theme;
    chrome.runtime.sendMessage({ type: "webApp", message: { type: "theme", theme } }).catch(() => {});
  }
  tellTheme();
  new MutationObserver(tellTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("storage", tellTheme);

  // Tells a page that loaded before this script that it can ask now.
  window.postMessage({ hireloop: "ready" }, location.origin);
})();
