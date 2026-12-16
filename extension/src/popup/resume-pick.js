// The side panel's "Resume for this job" picker, shown before a fill
// (docs/extension-resume.md). It lists the applicant's resumes for the
// active tab's page and keeps the pick for that tab in the service worker,
// the same per-tab choice the review panel's switch sets. The fill attaches
// that resume and the AI writes the form's answers from it.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.jfhResumePick = api;
})(globalThis, function () {
  "use strict";

  /** One option's text: the name, then what kind of resume it is and why it is the default. */
  function label(r) {
    const marks = [r.kind === "built" ? "built" : "file", r.starred ? "starred" : null, r.tailored_here ? "tailored for this job" : null];
    return `${r.name} (${marks.filter(Boolean).join(", ")})`;
  }

  /**
   * els: {box, select, note}. deps: {send(message) -> {ok, data, error},
   * activeTab() -> {id, url} | null}. Answers {draw()}: draw again for the
   * tab that is active now (a tab switch, a new page, signing in).
   */
  function mount(els, deps) {
    let list = [];
    let tabId = null;
    let version = 0;

    async function draw() {
      const mine = ++version;
      const tab = await deps.activeTab();
      if (mine !== version) return;
      if (!tab || tab.id == null) {
        els.box.hidden = true;
        return;
      }
      tabId = tab.id;
      const reply = await deps.send({ type: "resumes", tabId: tab.id, pageUrl: tab.url || "" });
      if (mine !== version) return;
      if (!reply.ok) {
        els.box.hidden = true;
        return;
      }
      list = reply.data.resumes || [];
      const chosen = reply.data.chosen;
      if (!list.length) {
        els.box.hidden = true;
        return;
      }
      const at = chosen ? list.findIndex((r) => r.kind === chosen.kind && r.id === chosen.id) : -1;
      els.select.replaceChildren(...list.map((r, i) => {
        const o = els.select.ownerDocument.createElement("option");
        o.value = String(i);
        o.textContent = label(r);
        return o;
      }));
      els.select.value = String(at >= 0 ? at : 0);
      els.select.disabled = list.length < 2;
      els.note.textContent = "The form gets this resume, and HireLoop AI writes its answers from it.";
      els.box.hidden = false;
    }

    els.select.addEventListener("change", async () => {
      const r = list[Number(els.select.value)];
      if (!r || tabId == null) return;
      els.select.disabled = true;
      const reply = await deps.send({ type: "chooseResume", tabId, choice: { kind: r.kind, id: r.id, name: r.name } });
      els.select.disabled = list.length < 2;
      els.note.textContent = reply.ok
        ? `Using ${r.name} on this tab. The form gets it, and HireLoop AI writes its answers from it.`
        : reply.error || "Couldn't switch the resume.";
    });

    return { draw };
  }

  return { label, mount };
});
