// The review panel drawn over the page, in a closed shadow root so the
// page's styles and scripts can't reach it: what was filled, what needs the
// applicant, and the written questions with drafted answers to edit and
// insert. Every value is shown as text (never as HTML).
(function (root, factory) {
  const req = typeof require === "function";
  const deps = {
    text: req ? require("./text.js") : root.__jfh.text,
    profile: req ? require("./profile.js") : root.__jfh.profile,
    ats: req ? require("../shared/ats.js") : root.jfhAts,
  };
  const api = factory(deps);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { panel: api });
})(globalThis, function (deps) {
  "use strict";

  const { text, profile, ats } = deps;

  const HOST_ID = "jfh-panel-host";
  const CSS = `
    :host { all: initial; }
    .panel { --brand: #6d3fd8; --brand-dark: #5b30c0; --tint: #efeaff; --ink: #121a28; --muted: #465266; --line: #ececf1;
      position: fixed; top: 12px; right: 12px; z-index: 2147483647; width: 372px; max-height: calc(100vh - 24px);
      display: flex; flex-direction: column; background: #fff; color: var(--ink); border: 1px solid #e3e0ee; border-radius: 16px; overflow: hidden;
      box-shadow: 0 2px 6px rgba(30,20,70,.06), 0 18px 48px -8px rgba(30,20,70,.28);
      font: 13px/1.45 Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
    .panel.min .body, .panel.min .foot, .panel.min .stats { display: none; }
    header { display: flex; align-items: center; gap: 10px; padding: 12px 12px 12px 14px; color: #fff;
      background: linear-gradient(135deg, #7c4ff0 0%, #6d3fd8 55%, #5b30c0 100%); }
    .mark { width: 30px; height: 30px; flex: none; border-radius: 9px; background: rgba(255,255,255,.18); display: grid; place-items: center; }
    .titles { flex: 1; min-width: 0; }
    header h1 { font-size: 15px; font-weight: 700; margin: 0; letter-spacing: -.01em; }
    .job { font-size: 12px; opacity: .85; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    button { font: inherit; cursor: pointer; border: 1px solid #d9d9d9; background: #fff; color: var(--ink); border-radius: 8px; padding: 5px 10px; }
    button:hover { background: #f5f5f7; }
    button.primary { background: var(--brand); border-color: var(--brand); color: #fff; font-weight: 600; }
    button.primary:hover { background: var(--brand-dark); }
    button:disabled { opacity: .6; cursor: default; }
    button.icon { border: none; background: none; color: #fff; font-size: 17px; line-height: 1; padding: 4px 7px; border-radius: 8px; }
    button.icon:hover { background: rgba(255,255,255,.18); }
    .stats { padding: 12px 14px 10px; border-bottom: 1px solid var(--line); background: #fbfaff; }
    .chips { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
    .chip { border-radius: 10px; padding: 6px 8px; background: #fff; border: 1px solid var(--line); }
    .chip b { display: block; font-size: 18px; line-height: 1.1; }
    .chip span { font-size: 11px; color: var(--muted); }
    .chip.ok b { color: #15803d; } .chip.need b { color: #dc2626; } .chip.ask b { color: #2563eb; }
    .bar { height: 6px; border-radius: 99px; background: #ebe7f7; margin-top: 10px; overflow: hidden; }
    .bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #8b5cf6, #6d3fd8); }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    .body { overflow: auto; padding: 6px 14px 10px; }
    .summary { color: var(--muted); margin: 4px 0 8px; }
    details { margin: 8px 0 0; border: 1px solid var(--line); border-radius: 12px; padding: 8px 10px; }
    summary { cursor: pointer; font-weight: 600; list-style: none; display: flex; align-items: center; gap: 6px; }
    summary::-webkit-details-marker { display: none; }
    summary::before { content: "›"; color: var(--muted); transition: transform .15s; display: inline-block; width: 10px; }
    details[open] > summary::before { transform: rotate(90deg); }
    ul { list-style: none; margin: 6px 0 0; padding: 0; }
    li { padding: 7px 0; border-top: 1px solid #f3f2f7; }
    .row { display: flex; gap: 8px; align-items: baseline; }
    .label { flex: 1; cursor: pointer; }
    .label:hover { color: var(--brand); }
    .value { color: #15803d; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
    .reason { color: #92400e; font-size: 12px; margin-left: 16px; }
    .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; flex: none; transform: translateY(-1px); }
    .filled { background: #16a34a; } .review { background: #d97706; } .needs { background: #dc2626; } .question { background: #2563eb; } .kept { background: #9ca3af; }
    textarea { width: 100%; box-sizing: border-box; min-height: 110px; font: inherit; margin-top: 6px; border: 1px solid #d9d9d9; border-radius: 8px; padding: 8px; }
    textarea:focus, input:focus { outline: 2px solid var(--brand); outline-offset: 0; border-color: var(--brand); }
    .actions { display: flex; gap: 6px; margin-top: 6px; flex-wrap: wrap; }
    .note { font-size: 12px; color: var(--muted); }
    .warn { font-size: 12px; color: #b45309; margin-top: 4px; }
    .error { color: #b91c1c; }
    .foot { padding: 10px 14px 12px; border-top: 1px solid var(--line); font-size: 11.5px; color: var(--muted); background: #fff; }
    .foot button.primary { width: 100%; padding: 9px; font-size: 13.5px; margin-bottom: 8px; }
    .track { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 6px; }
    .track input { font: inherit; padding: 6px 8px; border: 1px solid #d9d9d9; border-radius: 8px; min-width: 0; }
    a { color: var(--brand); }
    .claude { margin-top: 8px; padding: 10px; border: 1px solid #e2d9ff; border-radius: 10px; background: #f8f5ff; }
    .claude label { display: block; margin-top: 4px; }
    .resume { margin-top: 8px; border-color: #e2d9ff; background: #fbfaff; }
    .resume .pick { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
    .resume .name { flex: 1; min-width: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tag { font-size: 11px; border-radius: 99px; padding: 1px 7px; background: var(--tint); color: var(--brand-dark); white-space: nowrap; }
    .resume select { width: 100%; margin-top: 6px; font: inherit; padding: 5px 6px; border: 1px solid #d9d9d9; border-radius: 8px; background: #fff; }
    .ats { display: flex; align-items: baseline; gap: 8px; margin-top: 8px; }
    .ats b { font-size: 26px; line-height: 1; letter-spacing: -.02em; }
    .ats .strong { color: #15803d; } .ats .fair { color: #b45309; } .ats .weak { color: #dc2626; }
    .tips { margin: 4px 0 0; padding-left: 16px; list-style: disc; }
    .tips li { border: none; padding: 2px 0; font-size: 12px; }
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

  // A field with no label, name or known meaning tells the applicant nothing:
  // optional ones left blank (a site's hidden helper inputs) are not listed.
  function named(r) {
    return Boolean(text.display(r.d.label || r.d.aria || r.d.placeholder || r.d.name || "") || profile.LABELS[r.key]);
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
   * onRefill(), onClose(), targetOf(d),
   * onAskClaude({questions: [{id, r}], coverLetter}) -> Promise<{id}>,
   * onClaudeAnswers(id) -> Promise<{answers, cover_letter, done}>,
   * onCancelClaude(id) -> Promise}. The three Claude hooks are optional:
   * without them the panel offers no Ask Claude box.
   * Cover letter hooks, also optional: onWriteLetter() -> Promise<Letter>
   * (a letter with status "ready", or "pending" while the applicant's Claude
   * writes it), onLetterLookup(id) -> Promise<Letter|null>, onUseLetter(letter)
   * -> Promise<string> (fills or attaches it; answers what happened). With
   * them, a form whose cover letter field found no saved letter shows a
   * "Write a cover letter" box. `view.letterPollMs` sets the poll gap.
   */
  /** HireLoop's mark: a loop around a check, white on the header's violet. */
  function mark(doc) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = doc.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "20");
    svg.setAttribute("height", "20");
    svg.setAttribute("aria-hidden", "true");
    for (const d of ["M19.5 12a7.5 7.5 0 1 1-2.2-5.3", "M19.5 4.5v3.2h-3.2", "M8.3 12.2l2.5 2.5 4.9-5"]) {
      const p = doc.createElementNS(NS, "path");
      p.setAttribute("d", d);
      p.setAttribute("fill", "none");
      p.setAttribute("stroke", "#fff");
      p.setAttribute("stroke-width", "2.2");
      p.setAttribute("stroke-linecap", "round");
      p.setAttribute("stroke-linejoin", "round");
      svg.appendChild(p);
    }
    return h(doc, "span", { class: "mark" }, svg);
  }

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
    const unmatched = by("unmatched").filter(named);

    const panel = h(doc, "div", { class: `panel${state.minimized ? " min" : ""}`, role: "dialog", "aria-label": "HireLoop" });
    const minimize = h(doc, "button", { class: "icon", title: "Minimize", "aria-label": "Minimize", onclick: () => {
      state.minimized = !state.minimized;
      panel.classList.toggle("min", state.minimized);
    } }, "–");
    const close = h(doc, "button", { class: "icon", title: "Close", "aria-label": "Close", onclick: () => {
      remove(doc);
      view.onClose && view.onClose();
    } }, "×");
    const jobLine = view.job && (view.job.title || view.job.company)
      ? [view.job.title, view.job.company].filter(Boolean).join(" · ") : "Review what was filled";
    panel.appendChild(h(doc, "header", {}, mark(doc),
      h(doc, "div", { class: "titles" }, h(doc, "h1", {}, "HireLoop"), h(doc, "div", { class: "job", title: jobLine }, jobLine)),
      minimize, close));
    if (!view.error) {
      const filledCount = filled.length + ((view.account && view.account.results) || []).filter((r) => r.status === "filled").length;
      const total = filledCount + needs.length + questions.length;
      panel.appendChild(h(doc, "div", { class: "stats" },
        h(doc, "div", { class: "chips" },
          h(doc, "div", { class: "chip ok" }, h(doc, "b", {}, String(filledCount)), h(doc, "span", {}, "Filled")),
          h(doc, "div", { class: "chip need" }, h(doc, "b", {}, String(needs.length)), h(doc, "span", {}, "Needs you")),
          h(doc, "div", { class: "chip ask" }, h(doc, "b", {}, String(questions.length)), h(doc, "span", {}, "Questions"))),
        h(doc, "div", { class: "bar", role: "progressbar", "aria-label": "Filled", "aria-valuemin": "0", "aria-valuemax": String(total || 1), "aria-valuenow": String(filledCount) },
          h(doc, "i", { style: `width:${total ? Math.round((filledCount / total) * 100) : 0}%` }))));
    }

    const body = h(doc, "div", { class: "body" });
    if (view.error) {
      body.appendChild(h(doc, "p", { class: "error" }, view.error));
    } else {
      body.appendChild(h(doc, "p", { class: "summary sr", role: "status" },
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

      if (view.onResumes) body.appendChild(resumeBox(doc, view, host));
      if (view.account) body.appendChild(accountBox(doc, view));

      body.appendChild(section(doc, view, "Needs you", needs, true, (r) => [
        h(doc, "div", { class: "row" }, h(doc, "span", { class: "dot needs" }), label(doc, view, r)),
        h(doc, "div", { class: "reason" }, r.reason || ""),
      ]));
      // Each written question's row registers how to show an answer from
      // Claude in it, by the id the Ask Claude box gives the question.
      const claudeSlots = new Map();
      const asked = questions.map((r, i) => ({ id: `q${i + 1}`, r }));
      const slotOf = new Map(asked.map((q) => [q.r, q.id]));
      const writtenSection = section(doc, view, "Written questions", questions, true,
        (r) => questionRow(doc, view, r, (show) => claudeSlots.set(slotOf.get(r), show)));
      if (view.onAskClaude && writtenSection.nodeType === 1) {
        writtenSection.appendChild(claudeBox(doc, view, host, asked.filter((q) => canWrite(q.r)), claudeSlots));
      }
      body.appendChild(writtenSection);
      if (view.onWriteLetter && results.some((r) => r.coverLetter && (r.status === "needs" || r.status === "question" || r.status === "unmatched"))) {
        body.appendChild(letterBox(doc, view, host));
      }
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
      h(doc, "button", { class: "primary", onclick: () => view.onRefill && view.onRefill(), title: "Scan and fill this page again (for the next step of a multi-step form)" }, "Fill again"),
      h(doc, "div", {}, "Review every field, then submit the form yourself. This helper never submits, and leaves blank anything your saved data doesn't answer.")));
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

  function canWrite(r) {
    return ["textarea", "editable", "text"].includes(r.d.kind);
  }

  const POLL_MS = 4000;
  const POLL_FOR_MS = 30 * 60 * 1000;

  /**
   * Ask Claude: hands this form's written questions (and, if ticked, a cover
   * letter) to the applicant's own Claude through their HireLoop server's
   * MCP server, then waits for the answers and shows each one in its
   * question's box to edit and insert. Nothing goes into the page without
   * the applicant pressing Insert. Polling stops when the panel is redrawn
   * or closed, after POLL_FOR_MS, or when every answer is in.
   */
  function claudeBox(doc, view, host, asked, slots) {
    const status = h(doc, "div", { class: "note" });
    const letterBox = h(doc, "input", { type: "checkbox", "aria-label": "Also write a cover letter" });
    const letterArea = h(doc, "textarea", { "aria-label": "Cover letter from Claude", hidden: true });
    const copy = h(doc, "button", { hidden: true, onclick: async () => {
      try {
        await navigator.clipboard.writeText(letterArea.value);
        status.textContent = "Cover letter copied.";
      } catch {
        letterArea.select();
        status.textContent = "Select the letter and copy it yourself.";
      }
    } }, "Copy cover letter");
    let current = null;
    const cancel = h(doc, "button", { hidden: true, onclick: async () => {
      const id = current;
      current = null;
      cancel.hidden = true;
      ask.disabled = false;
      status.textContent = "Stopped waiting. Claude won't see this form.";
      if (id) await view.onCancelClaude(id).catch(() => {});
    } }, "Stop waiting");
    const ask = h(doc, "button", { class: "primary", onclick: async () => {
      if (!asked.length && !letterBox.checked) {
        status.textContent = "No written question here to send. Tick the cover letter box to ask for one.";
        return;
      }
      ask.disabled = true;
      status.textContent = "Sending to your HireLoop...";
      try {
        const { id } = await view.onAskClaude({ questions: asked, coverLetter: letterBox.checked });
        current = id;
        cancel.hidden = false;
        status.textContent = 'Sent. In Claude, say "Answer my HireLoop questions". Answers show up here as Claude saves them.';
        poll(id, Date.now());
      } catch (err) {
        ask.disabled = false;
        status.textContent = String((err && err.message) || err);
      }
    } }, "Ask Claude");
    const shown = new Set();

    async function poll(id, started) {
      if (current !== id || !host.isConnected) return;
      if (Date.now() - started > POLL_FOR_MS) {
        current = null;
        cancel.hidden = true;
        ask.disabled = false;
        status.textContent = "Stopped waiting after 30 minutes. Press Ask Claude again when you're ready.";
        return;
      }
      let res = null;
      try {
        res = await view.onClaudeAnswers(id);
      } catch (err) {
        status.textContent = `${String((err && err.message) || err)} Trying again...`;
      }
      if (current !== id || !host.isConnected) return;
      if (res) {
        for (const [qid, answer] of Object.entries(res.answers || {})) {
          if (shown.has(qid) || !slots.has(qid)) continue;
          shown.add(qid);
          slots.get(qid)(String(answer));
        }
        if (res.cover_letter && letterArea.hidden) {
          letterArea.value = String(res.cover_letter);
          letterArea.hidden = false;
          copy.hidden = false;
        }
        if (res.done) {
          current = null;
          cancel.hidden = true;
          ask.disabled = false;
          ask.textContent = "Ask Claude again";
          status.textContent = `Claude answered ${shown.size} of ${asked.length} question${asked.length === 1 ? "" : "s"}. Review each one, then insert it.`;
          return;
        }
        if (shown.size) status.textContent = `Claude answered ${shown.size} of ${asked.length} so far. Still waiting...`;
      }
      setTimeout(() => poll(id, started), POLL_MS);
    }

    return h(doc, "div", { class: "claude" },
      h(doc, "div", { class: "note" }, "Let your own Claude write these answers from your HireLoop profile (Connect Claude in the extension's popup)."),
      h(doc, "label", { class: "note" }, letterBox, " Also write a cover letter for this job"),
      h(doc, "div", { class: "actions" }, ask, cancel),
      status, letterArea, h(doc, "div", { class: "actions" }, copy));
  }

  const LETTER_POLL_MS = 4000;
  const LETTER_POLL_FOR_MS = 10 * 60 * 1000;

  /**
   * Write a cover letter: asks the server to write one for this job with the
   * applicant's chosen writer. A local model answers at once and the letter
   * goes straight into the form's field. The applicant's own Claude is asked
   * through HireLoop's MCP server, so the box waits (bounded) for that
   * letter to appear and then offers to use it. The applicant reviews it.
   */
  function letterBox(doc, view, host) {
    const status = h(doc, "div", { class: "note" });
    const gap = view.letterPollMs || LETTER_POLL_MS;
    let waiting = null;
    const use = h(doc, "button", { class: "primary", hidden: true }, "Use this cover letter");
    const stop = h(doc, "button", { hidden: true, onclick: () => {
      waiting = null;
      stop.hidden = true;
      write.disabled = false;
      status.textContent = "Stopped waiting. The request stays with Claude; press Write a cover letter again to look for it.";
    } }, "Stop waiting");
    const finish = async (letter) => {
      try {
        status.textContent = await view.onUseLetter(letter);
      } catch (err) {
        status.textContent = String((err && err.message) || err);
      }
    };
    async function poll(id, started) {
      if (waiting !== id || !host.isConnected) return;
      if (Date.now() - started > LETTER_POLL_FOR_MS) {
        waiting = null;
        stop.hidden = true;
        write.disabled = false;
        status.textContent = "Stopped waiting after 10 minutes. Press Write a cover letter when your Claude has answered.";
        return;
      }
      let letter = null;
      try {
        letter = await view.onLetterLookup(id);
      } catch (err) {
        status.textContent = `${String((err && err.message) || err)} Trying again...`;
      }
      if (waiting !== id || !host.isConnected) return;
      if (letter) {
        waiting = null;
        stop.hidden = true;
        write.disabled = false;
        use.hidden = false;
        use.onclick = () => finish(letter);
        status.textContent = "Your Claude wrote a cover letter. Use it to put it in the form, then read it through.";
        return;
      }
      setTimeout(() => poll(id, started), gap);
    }
    const write = h(doc, "button", { class: "primary", onclick: async () => {
      write.disabled = true;
      use.hidden = true;
      status.textContent = "Asking your HireLoop to write a cover letter...";
      try {
        const letter = await view.onWriteLetter();
        if (letter.status === "pending") {
          waiting = letter.id;
          stop.hidden = false;
          status.textContent = 'Waiting for your Claude. In Claude, say "Answer my HireLoop questions". The letter shows up here when it is saved.';
          poll(letter.id, Date.now());
          return;
        }
        write.disabled = false;
        if (letter.status === "failed") {
          status.textContent = letter.error || "The letter couldn't be written.";
          return;
        }
        await finish(letter);
      } catch (err) {
        write.disabled = false;
        status.textContent = String((err && err.message) || err);
      }
    } }, "Write a cover letter");
    return h(doc, "details", { open: true }, h(doc, "summary", {}, "Cover letter"),
      h(doc, "div", { class: "claude" },
        h(doc, "div", { class: "note" }, "No cover letter is saved for this job. Have HireLoop write one from your experience and this posting."),
        h(doc, "div", { class: "actions" }, write, stop, use), status));
  }

  function questionRow(doc, view, r, onSlot) {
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
    const canDraft = canWrite(r);
    if (canDraft && onSlot) {
      onSlot((answer) => {
        area.hidden = false;
        insert.hidden = false;
        area.value = answer;
        warn.textContent = "";
        status.textContent = "Written by your Claude. Edit it, then insert it.";
      });
    }
    box.append(
      h(doc, "div", { class: "row" }, h(doc, "span", { class: "dot question" }), label(doc, view, r)),
      canDraft ? h(doc, "div", { class: "actions" }, draft, insert) : h(doc, "div", { class: "reason" }, "Answer this one yourself."),
      area, warn, status,
    );
    return box;
  }

  /**
   * The resume this form gets and its ATS score for this job
   * (docs/extension-resume.md). Hooks: onResumes() -> Promise<{resumes,
   * chosen, job_posting_id}>, onChooseResume(option) -> Promise<string> (uses
   * it in this tab and re-attaches it; answers what happened),
   * onScore({resume, refine}) -> Promise<AtsScoreResponse>. Loads after the
   * panel draws, so a slow server never holds the fill's review.
   */
  function resumeBox(doc, view, host) {
    const box = h(doc, "details", { class: "resume", open: true }, h(doc, "summary", {}, "Resume and ATS score"));
    const status = h(doc, "div", { class: "note" }, "Loading your resumes...");
    const pick = h(doc, "div", { class: "pick" });
    const switcher = h(doc, "div", {});
    const score = h(doc, "div", {});
    box.append(pick, switcher, score, status);
    let current = null;
    let list = [];
    let matched = null;

    function tagOf(r) {
      if (r.tailored_here) return h(doc, "span", { class: "tag" }, "Tailored for this job");
      if (r.starred) return h(doc, "span", { class: "tag" }, "Starred");
      return null;
    }

    function drawPick() {
      if (!current) {
        pick.replaceChildren(h(doc, "span", { class: "name" }, "No resume saved"));
        return;
      }
      pick.replaceChildren(h(doc, "span", { class: "name", title: current.name }, current.name), tagOf(current),
        h(doc, "a", { href: current.view_url, target: "_blank", rel: "noopener noreferrer", title: "Open this resume in HireLoop" }, "View"));
      if (list.length < 2) {
        switcher.replaceChildren();
        return;
      }
      const select = h(doc, "select", { "aria-label": "Use another resume", onchange: () => choose(list[Number(select.value)]) },
        list.map((r, i) => {
          const marks = [r.kind === "built" ? "built" : "file", r.starred ? "starred" : null, r.tailored_here ? "tailored for this job" : null].filter(Boolean);
          return h(doc, "option", { value: String(i), selected: r === current }, `${r.name} (${marks.join(", ")})`);
        }));
      switcher.replaceChildren(select);
    }

    async function choose(option) {
      if (!option || option === current) return;
      current = option;
      drawPick();
      status.textContent = "Switching...";
      try {
        status.textContent = await view.onChooseResume(option);
      } catch (err) {
        status.textContent = String((err && err.message) || err);
      }
      await drawScore(false);
    }

    async function drawScore(refine) {
      if (!current || !view.onScore) return;
      score.replaceChildren(h(doc, "div", { class: "note" }, refine ? "Asking your AI model..." : "Scoring against this job..."));
      let result;
      try {
        result = await view.onScore({ resume: { kind: current.kind, id: current.id, name: current.name }, refine });
      } catch (err) {
        score.replaceChildren(h(doc, "div", { class: "error" }, String((err && err.message) || err)));
        return;
      }
      if (!host.isConnected) return;
      const s = ats.summary(result);
      const tone = s.score >= 80 ? "strong" : s.score >= 60 ? "fair" : "weak";
      const against = result.job_posting_id
        ? `Scored against your saved posting "${result.job_title}".`
        : "Scored against this page's text.";
      const parts = [
        h(doc, "div", { class: "ats", role: "status" }, h(doc, "b", { class: tone }, String(s.score)), h(doc, "span", {}, "/100"), h(doc, "span", { class: tone }, s.band)),
        h(doc, "div", { class: "note" }, against),
      ];
      if (s.total) {
        parts.push(h(doc, "div", { class: "note" }, `Keywords: ${s.found} of ${s.total}.` + (s.missing.length ? ` Missing: ${s.missing.slice(0, 8).join(", ")}` : "")));
      } else if (!result.job_posting_id) {
        parts.push(h(doc, "div", { class: "warn" }, "This page doesn't show the job's description, so keywords aren't scored. Open the job posting and press Fill there, or save the job in HireLoop."));
      }
      if (s.tips.length) parts.push(h(doc, "ul", { class: "tips" }, s.tips.map((t) => h(doc, "li", {}, t))));
      if (result.refine_note) parts.push(h(doc, "div", { class: "note" }, result.refine_note));
      if (!result.refined) {
        const more = h(doc, "button", { onclick: async () => {
          more.disabled = true;
          await drawScore(true);
        } }, "Get AI suggestions");
        parts.push(h(doc, "div", { class: "actions" }, more));
      }
      score.replaceChildren(...parts);
    }

    (async () => {
      try {
        const data = await view.onResumes();
        list = data.resumes || [];
        matched = data.job_posting_id || null;
        current = data.chosen ? list.find((r) => r.kind === data.chosen.kind && r.id === data.chosen.id) || data.chosen : null;
      } catch (err) {
        status.textContent = String((err && err.message) || err);
        return;
      }
      if (!host.isConnected) return;
      status.textContent = current
        ? (matched ? "This page matches a job you saved in HireLoop." : "")
        : "Upload or build a resume in HireLoop to attach one and see its score.";
      drawPick();
      await drawScore(false);
    })();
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
      h(doc, "div", { class: "note" }, "When you press Submit and the site says your application went in, HireLoop adds this job to your tracker as Applied by itself (turn it off in the extension's popup). This button adds it now, as saved, if that didn't work."));
  }

  return { render, remove, HOST_ID };
});
