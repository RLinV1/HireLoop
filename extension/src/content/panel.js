// The review panel drawn over the page, in a closed shadow root so the
// page's styles and scripts can't reach it: what was filled, what needs the
// applicant, and the written questions with drafted answers to edit and
// insert. Every value is shown as text (never as HTML).
(function (root, factory) {
  const req = typeof require === "function";
  const deps = {
    text: req ? require("./text.js") : root.__jfh.text,
    profile: req ? require("./profile.js") : root.__jfh.profile,
  };
  const api = factory(deps);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { panel: api });
})(globalThis, function (deps) {
  "use strict";

  const { text, profile } = deps;

  const HOST_ID = "jfh-panel-host";
  const CSS = `
    :host { all: initial; }
    .panel { position: fixed; top: 12px; right: 12px; z-index: 2147483647; width: 360px; max-height: calc(100vh - 24px);
      display: flex; flex-direction: column; background: #fff; color: #111827; border: 1px solid #d1d5db; border-radius: 10px;
      box-shadow: 0 10px 30px rgba(0,0,0,.18); font: 13px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
    .panel.min .body, .panel.min .foot { display: none; }
    header { display: flex; align-items: center; gap: 6px; padding: 10px 12px; border-bottom: 1px solid #e5e7eb; }
    header h1 { font-size: 14px; margin: 0; flex: 1; }
    button { font: inherit; cursor: pointer; border: 1px solid #d1d5db; background: #f9fafb; color: #111827; border-radius: 6px; padding: 4px 8px; }
    button.primary { background: #1d4ed8; border-color: #1d4ed8; color: #fff; }
    button:disabled { opacity: .6; cursor: default; }
    button.icon { border: none; background: none; font-size: 16px; padding: 2px 6px; }
    .body { overflow: auto; padding: 8px 12px; }
    .summary { color: #374151; margin: 4px 0 8px; }
    details { margin: 6px 0; border-top: 1px solid #f3f4f6; padding-top: 6px; }
    summary { cursor: pointer; font-weight: 600; }
    ul { list-style: none; margin: 6px 0 0; padding: 0; }
    li { padding: 6px 0; border-bottom: 1px solid #f3f4f6; }
    .row { display: flex; gap: 6px; align-items: baseline; }
    .label { flex: 1; cursor: pointer; }
    .label:hover { text-decoration: underline; }
    .value { color: #065f46; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .reason { color: #92400e; font-size: 12px; }
    .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; flex: none; }
    .filled { background: #16a34a; } .review { background: #d97706; } .needs { background: #dc2626; } .question { background: #2563eb; } .kept { background: #9ca3af; }
    textarea { width: 100%; box-sizing: border-box; min-height: 110px; font: inherit; margin-top: 6px; border: 1px solid #d1d5db; border-radius: 6px; padding: 6px; }
    .actions { display: flex; gap: 6px; margin-top: 6px; flex-wrap: wrap; }
    .note { font-size: 12px; color: #6b7280; }
    .warn { font-size: 12px; color: #b45309; margin-top: 4px; }
    .error { color: #b91c1c; }
    .foot { padding: 8px 12px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #4b5563; }
    .track { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 6px; }
    .track input { font: inherit; padding: 4px 6px; border: 1px solid #d1d5db; border-radius: 6px; min-width: 0; }
    a { color: #1d4ed8; }
  `;

  function h(doc, tag, attrs = {}, ...children) {
    const el = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : String(v));
    }
    for (const c of children.flat()) {
      if (c == null || c === false) continue;
      el.appendChild(typeof c === "string" ? doc.createTextNode(c) : c);
    }
    return el;
  }

  function fieldName(r) {
    const label = text.display(r.d.label || r.d.aria || r.d.placeholder || r.d.name || "");
    if (label) return label.length > 90 ? `${label.slice(0, 87)}...` : label;
    return profile.LABELS[r.key] || "Unlabelled field";
  }

  function flash(el) {
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.setAttribute("data-jfh-flash", "");
    setTimeout(() => el.removeAttribute("data-jfh-flash"), 1200);
  }

  // Each panel's closed shadow root and its minimized flag, by host element.
  // Kept on the content script's global (never the page's), because every
  // injection (the shortcut or the popup pressed again) runs this file anew
  // and must redraw the panel an earlier run made.
  const states = (globalThis.__jfhPanelStates = globalThis.__jfhPanelStates || new WeakMap());

  function remove(doc) {
    const old = doc.getElementById(HOST_ID);
    if (old) {
      states.delete(old);
      old.remove();
    }
  }

  /**
   * Draws the panel. `view`: {results, job, webUrl, error, notice, embedded,
   * onDraft(r) -> Promise<{answer, missing, placeholders, uses_left}>,
   * onInsert(r, text), onTrack({company, title}) -> Promise<string>,
   * onRefill(), onClose(), targetOf(d)}.
   */
  function render(doc, view) {
    let host = doc.getElementById(HOST_ID);
    if (host && !states.has(host)) {
      // A host this extension didn't draw (or lost): start over.
      host.remove();
      host = null;
    }
    if (!host) {
      host = doc.createElement("div");
      host.id = HOST_ID;
      const shadow = host.attachShadow({ mode: "closed" });
      states.set(host, { shadow, minimized: false });
      (doc.body || doc.documentElement).appendChild(host);
    }
    const state = states.get(host);
    const { shadow } = state;
    shadow.replaceChildren();
    shadow.appendChild(h(doc, "style", {}, CSS));

    const results = view.results || [];
    const by = (s) => results.filter((r) => r.status === s);
    const filled = [...by("filled"), ...by("review")];
    const needs = by("needs");
    const questions = by("question");
    const kept = by("kept");
    const unmatched = by("unmatched");

    const panel = h(doc, "div", { class: `panel${state.minimized ? " min" : ""}`, role: "dialog", "aria-label": "Application helper" });
    const minimize = h(doc, "button", { class: "icon", title: "Minimize", "aria-label": "Minimize", onclick: () => {
      state.minimized = !state.minimized;
      panel.classList.toggle("min", state.minimized);
    } }, "–");
    const close = h(doc, "button", { class: "icon", title: "Close", "aria-label": "Close", onclick: () => {
      remove(doc);
      view.onClose && view.onClose();
    } }, "×");
    panel.appendChild(h(doc, "header", {}, h(doc, "h1", {}, "Application helper"),
      h(doc, "button", { onclick: () => view.onRefill && view.onRefill(), title: "Scan and fill this page again (for the next step of a multi-step form)" }, "Fill again"),
      minimize, close));

    const body = h(doc, "div", { class: "body" });
    if (view.error) {
      body.appendChild(h(doc, "p", { class: "error" }, view.error));
    } else {
      body.appendChild(h(doc, "p", { class: "summary" },
        `Filled ${filled.length + ((view.account && view.account.results) || []).filter((r) => r.status === "filled").length} · needs you ${needs.length} · questions ${questions.length}`
        + (kept.length ? ` · already filled ${kept.length}` : "")));
      if (!results.length) {
        body.appendChild(h(doc, "p", {}, "No form fields found on this page."));
      }
      if (view.embedded && view.embedded.length) {
        body.appendChild(h(doc, "p", { class: "note" }, "This page embeds an application form from another site. Open it in its own tab, then fill it there: ",
          ...view.embedded.slice(0, 3).map((src) => h(doc, "a", { href: src, target: "_blank", rel: "noopener noreferrer" }, "open form "))));
      }
      if (view.notice) body.appendChild(h(doc, "p", { class: "note" }, view.notice));

      if (view.account) body.appendChild(accountBox(doc, view));

      body.appendChild(section(doc, view, "Needs you", needs, true, (r) => [
        h(doc, "div", { class: "row" }, h(doc, "span", { class: "dot needs" }), label(doc, view, r)),
        h(doc, "div", { class: "reason" }, r.reason || ""),
      ]));
      body.appendChild(section(doc, view, "Written questions", questions, true, (r) => questionRow(doc, view, r)));
      body.appendChild(section(doc, view, "Filled — check each one", filled, needs.length + questions.length === 0, (r) => [
        h(doc, "div", { class: "row" }, h(doc, "span", { class: `dot ${r.status}` }), label(doc, view, r), h(doc, "span", { class: "value", title: r.value || "" }, r.value || "")),
        r.reason ? h(doc, "div", { class: "reason" }, r.reason) : null,
      ]));
      if (kept.length) {
        body.appendChild(section(doc, view, "Already had a value (left as is)", kept, false, (r) => [
          h(doc, "div", { class: "row" }, h(doc, "span", { class: "dot kept" }), label(doc, view, r)),
        ]));
      }
      if (unmatched.length) {
        body.appendChild(section(doc, view, "Optional fields left blank", unmatched, false, (r) => [
          h(doc, "div", { class: "row" }, label(doc, view, r)),
          r.reason ? h(doc, "div", { class: "reason" }, r.reason) : null,
        ]));
      }
      if (view.job && view.onTrack) body.appendChild(trackBox(doc, view));
      if (view.webUrl) {
        body.appendChild(h(doc, "p", { class: "note" }, "Missing answers? Save them on your profile: ",
          h(doc, "a", { href: view.webUrl, target: "_blank", rel: "noopener noreferrer" }, "open your profile")));
      }
    }
    panel.appendChild(body);
    panel.appendChild(h(doc, "div", { class: "foot" },
      "Review every field, then submit the form yourself. This helper never submits, and leaves blank anything your saved data doesn't answer."));
    shadow.appendChild(panel);
    return shadow;
  }

  /** What the account step did on a Create Account or Sign In form, and what the applicant does next. */
  function accountBox(doc, view) {
    const a = view.account;
    const lines = [];
    let title = "Site account";
    if (a.mode === "change") {
      title = "Change password form";
      lines.push("This looks like a form to change a password. The helper leaves it to you.");
    } else if (a.error) {
      title = a.mode === "signup" ? "Create account" : "Sign in";
      lines.push(a.error);
    } else if (a.mode === "signup") {
      title = "Create account";
      lines.push(a.created
        ? `Filled your email (${a.login}) and a new strong password. The password is saved in HireLoop in the Password Manager, so you can sign in again later.`
        : `You already have a saved account for ${a.site}: filled its email (${a.login}) and saved password. If the site says the account exists, use its Sign In page instead.`);
      lines.push("Tick the terms box yourself if you agree, then press the site's Create Account button. If it shows a CAPTCHA or emails you a code, do that step yourself.");
    } else if (a.count) {
      title = "Sign in";
      lines.push(`Filled your saved account for ${a.site} (${a.login}). Press the site's Sign In button yourself.`
        + (a.count > 1 ? ` You have ${a.count} saved accounts here; see the Password Manager in HireLoop for the others.` : ""));
    } else {
      title = "Sign in";
      lines.push(`No saved account for ${a.site}. If you made one yourself, sign in by hand. If you need a new one, open the site's Create Account page and press Fill again there.`);
    }
    const rows = (a.results || []).map((r) => h(doc, "li", {},
      h(doc, "div", { class: "row" }, h(doc, "span", { class: `dot ${r.status}` }), label(doc, view, r),
        r.value ? h(doc, "span", { class: "value", title: r.key === "account_password" ? "" : r.value }, r.value) : null),
      r.reason ? h(doc, "div", { class: "reason" }, r.reason) : null));
    return h(doc, "details", { open: true }, h(doc, "summary", {}, title),
      ...lines.map((t) => h(doc, "p", { class: a.error ? "error" : "note" }, t)),
      rows.length ? h(doc, "ul", {}, rows) : null);
  }

  function label(doc, view, r) {
    return h(doc, "span", { class: "label", title: "Show on the page", onclick: () => flash(view.targetOf ? view.targetOf(r.d) : r.d.el) }, fieldName(r));
  }

  function section(doc, view, title, items, open, row) {
    if (!items.length) return doc.createTextNode("");
    return h(doc, "details", { open },
      h(doc, "summary", {}, `${title} (${items.length})`),
      h(doc, "ul", {}, items.map((r) => h(doc, "li", {}, row(r)))));
  }

  function questionRow(doc, view, r) {
    const box = h(doc, "div", {});
    const status = h(doc, "div", { class: "note" });
    const area = h(doc, "textarea", { "aria-label": `Draft for: ${fieldName(r)}`, hidden: true });
    const warn = h(doc, "div", { class: "warn" });
    const insert = h(doc, "button", { class: "primary", hidden: true, onclick: () => {
      if (!area.value.trim()) return;
      view.onInsert(r, area.value);
      status.textContent = "Inserted into the form. Read it once more there before you submit.";
    } }, "Insert into form");
    const draft = h(doc, "button", { onclick: async () => {
      draft.disabled = true;
      status.textContent = "Drafting from your saved experience...";
      warn.textContent = "";
      try {
        const res = await view.onDraft(r);
        area.hidden = false;
        insert.hidden = false;
        area.value = res.answer || "";
        const notes = [];
        if (!res.answer) notes.push("Your saved experience doesn't answer this; write it yourself.");
        if (res.missing && res.missing.length) notes.push(`Not in your saved data: ${res.missing.join("; ")}.`);
        if (res.placeholders && res.placeholders.length) notes.push(`Replace ${res.placeholders.join(", ")} with your own details.`);
        warn.textContent = notes.join(" ");
        status.textContent = `Edit the draft, then insert it. Drafts left today: ${res.uses_left}.`;
        draft.textContent = "Draft again";
      } catch (err) {
        status.textContent = String((err && err.message) || err);
      } finally {
        draft.disabled = false;
      }
    } }, "Draft answer");
    const canDraft = ["textarea", "editable", "text"].includes(r.d.kind);
    box.append(
      h(doc, "div", { class: "row" }, h(doc, "span", { class: "dot question" }), label(doc, view, r)),
      canDraft ? h(doc, "div", { class: "actions" }, draft, insert) : h(doc, "div", { class: "reason" }, "Answer this one yourself."),
      area, warn, status,
    );
    return box;
  }

  function trackBox(doc, view) {
    const company = h(doc, "input", { value: view.job.company || "", "aria-label": "Company", placeholder: "Company" });
    const title = h(doc, "input", { value: view.job.title || "", "aria-label": "Job title", placeholder: "Job title" });
    const status = h(doc, "div", { class: "note" });
    const button = h(doc, "button", { onclick: async () => {
      if (!company.value.trim() || !title.value.trim()) {
        status.textContent = "Enter the company and the job title first.";
        return;
      }
      button.disabled = true;
      try {
        status.textContent = await view.onTrack({ company: company.value.trim(), title: title.value.trim() });
      } catch (err) {
        status.textContent = String((err && err.message) || err);
      } finally {
        button.disabled = false;
      }
    } }, "Track this application");
    return h(doc, "details", {}, h(doc, "summary", {}, "Track this application"),
      h(doc, "div", { class: "track" }, company, title), h(doc, "div", { class: "actions" }, button), status,
      h(doc, "div", { class: "note" }, "Adds this job to your applications tracker as saved. Mark it applied there once you submit."));
  }

  return { render, remove, HOST_ID };
});
