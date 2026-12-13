// The review inside Chrome's side panel. Each document gets a separate
// shadow root for its controls, styles and unsaved edits. Shows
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
    :host { display: block; height: 100%; }
    *, *::before, *::after { box-sizing: border-box; }
    .panel { --brand: #4b3df5; --brand-dark: #3a2de0; --tint: #efedff; --ink: #0e1320; --muted: #535669; --line: #e6e6ed;
      height: 100%; min-width: 0;
      display: flex; flex-direction: column; background: #fff; color: var(--ink); color-scheme: light;
      overflow-wrap: anywhere; text-align: left;
      font: 13px/1.5 Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
    .job { padding: 16px 18px 0; min-width: 0; }
    .job .eyebrow { font-size: 11px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--brand); }
    .job .title { margin-top: 2px; font-size: 16px; font-weight: 650; letter-spacing: -.015em; line-height: 1.3;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .job .company { color: var(--muted); font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    button { font: inherit; font-weight: 500; cursor: pointer; border: 1px solid #d5d7e0; background: #fff; color: var(--ink);
      border-radius: 7px; padding: 6px 10px; }
    button:hover { background: #f4f6fb; }
    button.primary { background: var(--brand); border-color: var(--brand); color: #fff; font-weight: 600; }
    button.primary:hover { background: var(--brand-dark); }
    button:disabled { opacity: .6; cursor: default; }
    .stats { padding: 12px 18px 16px; border-bottom: 1px solid var(--line); }
    .chips { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .chip { display: flex; flex-direction: column; align-items: flex-start; gap: 0; margin: 0; padding: 8px 10px; border-radius: 10px;
      border: 1px solid transparent; font-size: 11.5px; font-weight: 500; color: var(--muted); text-align: left; }
    button.chip:hover { border-color: currentColor; }
    .chip b { font-size: 20px; font-weight: 700; line-height: 1.15; letter-spacing: -.02em; }
    .chip.ok { background: #effaf3; } .chip.ok b { color: #13733e; }
    .chip.need { background: #fdf1f1; } .chip.need b { color: #bc3030; }
    .chip.ask { background: #eff4fe; } .chip.ask b { color: #215dcc; }
    span.chip { opacity: .7; }
    .bar { height: 6px; border-radius: 6px; background: #e9ecf7; margin-top: 12px; overflow: hidden; }
    .bar i { display: block; height: 100%; border-radius: 6px; background: linear-gradient(90deg, #696afe, var(--brand)); transition: width .3s; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    .body { overflow: auto; overscroll-behavior: contain; flex: 1; padding: 0 18px 16px; scrollbar-width: thin; }
    details { border-bottom: 1px solid var(--line); }
    details[open] { padding-bottom: 12px; }
    summary { cursor: pointer; font-size: 14px; font-weight: 600; list-style: none; display: flex; align-items: center; gap: 6px; padding: 13px 0; }
    summary:hover { color: var(--brand-dark); }
    summary::-webkit-details-marker { display: none; }
    summary::after { content: ""; flex: none; border: solid var(--muted); border-width: 0 1.5px 1.5px 0;
      width: 7px; height: 7px; margin: 0 4px 3px auto; transform: rotate(45deg); }
    details[open] > summary::after { transform: rotate(225deg); margin-bottom: -3px; }
    ul { list-style: none; margin: 0; padding: 0; }
    li + li { margin-top: 10px; }
    .row { display: flex; gap: 8px; align-items: baseline; }
    .label { flex: 1; min-width: 0; padding: 0; background: none; border: none; font-weight: 400; text-align: left; }
    .label:hover { color: var(--brand-dark); text-decoration: underline; background: none; }
    .value { color: #13733e; max-width: 48%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
    .reason { color: #92400e; font-size: 12px; margin: 2px 0 0 16px; }
    .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; flex: none; transform: translateY(-1px); }
    .filled { background: #16a34a; } .review { background: #d97706; } .needs { background: #dc2626; } .question { background: #2563eb; } .kept { background: #9ca3af; }
    textarea { width: 100%; resize: vertical; min-height: 110px; font: inherit; margin-top: 6px; border: 1px solid #d9d9d9; border-radius: 8px; padding: 8px; }
    :focus-visible { outline: 2px solid var(--brand); outline-offset: 1px; }
    .actions { display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
    .note { font-size: 12px; color: var(--muted); }
    .warn { font-size: 12px; color: #92400e; margin-top: 4px; }
    .error { color: #b91c1c; }
    .foot { padding: 12px 18px; border-top: 1px solid var(--line); text-align: center; font-size: 12px; color: var(--muted); }
    .foot .actions { margin: 0 0 7px; gap: 8px; }
    .foot button { padding: 9px 12px; font-size: 13px; }
    .foot button.primary { flex: 1; }
    .track { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .track input { font: inherit; padding: 6px 8px; border: 1px solid #d9d9d9; border-radius: 8px; min-width: 0; }
    a { color: var(--brand-dark); }
    .claude { margin-top: 10px; padding: 10px; border-radius: 8px; background: #f4f6ff; }
    .claude label { display: block; margin-top: 4px; }
    .resume .pick { display: flex; align-items: center; gap: 8px; }
    .resume .name { flex: 1; min-width: 0; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tag { font-size: 12px; border-radius: 5px; padding: 1px 7px; background: var(--tint); color: var(--brand-dark); }
    .resume select { width: 100%; margin: 8px 0 2px; font: inherit; padding: 6px; border: 1px solid #d5d7e0; border-radius: 7px; background: #fff; }
    .resume .breakdown { border: none; padding-bottom: 0; }
    .breakdown summary { padding: 10px 0 0; font-size: 12px; color: var(--muted); }
    .breakdown[open] summary { padding-bottom: 6px; }
    .ats { display: flex; align-items: baseline; gap: 7px; font-size: 13px; }
    .ats b { font-size: 19px; line-height: 1.25; letter-spacing: -.02em; }
    .ats .strong { color: #13733e; } .ats .fair { color: #92400e; } .ats .weak { color: #bc3030; }
    .tips { margin: 4px 0 0; padding-left: 16px; list-style: disc; }
    .tips li { margin: 0; padding: 2px 0; font-size: 12px; }
    .people li { padding: 0; }
    .people .who { font-weight: 500; }
    .people a.search { font-weight: 500; text-decoration: none; }
    .people a.search:hover { text-decoration: underline; }
    .people .actions { margin-top: 4px; }
    .people textarea { min-height: 90px; }
    @media (max-height: 460px) {
      .panel { overflow: auto; }
      .body { flex: none; overflow: visible; }
    }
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

  function remove(parent) {
    parent.querySelector(`#${HOST_ID}`)?.remove();
  }

  /**
   * Draws the panel. `view`: {results, job, webUrl, error, notice, embedded,
   * onDraft(r) -> Promise<{answer, missing, placeholders, uses_left}>,
   * onInsert(r, text), onTrack({company, title}) -> Promise<string>,
   * onRefill(), onShow(index),
   * onAskClaude({questions: [{id, r}], coverLetter}) -> Promise<{id}>,
   * onClaudeAnswers(id) -> Promise<{answers, cover_letter, done}>,
   * onCancelClaude(id) -> Promise}. The three Claude hooks are optional:
   * without them the panel offers no Ask Claude box.
   * Auto-draft hooks, also optional: onAiStatus() -> Promise<{writer, local,
   * claude, drafts_left, api_key, hosted} | {off: true}> (GET /autofill/ai, or the setting
   * turned off), onFillAnswer(r, text) -> boolean (types it into the
   * question's box only if that box is still empty). With both, the panel
   * drafts every written question on its own once it draws (autoAnswer).
   * Cover letter hooks, also optional: onWriteLetter() -> Promise<Letter>
   * (a letter with status "ready", or "pending" while the applicant's Claude
   * writes it), onLetterLookup(id) -> Promise<Letter|null>, onUseLetter(letter)
   * -> Promise<string> (fills or attaches it; answers what happened). With
   * them, a form whose cover letter field found no saved letter shows a
   * "Write a cover letter" box. `view.letterPollMs` sets the poll gap.
   */
  function jump(doc, tone, name, count, target) {
    const show = () => {
      target.open = true;
      target.querySelector("summary").focus({ preventScroll: true });
      target.scrollIntoView({ block: "start" });
    };
    return h(doc, count ? "button" : "span", {
      class: `chip ${tone}`, onclick: count ? show : null,
    }, h(doc, "b", {}, String(count)), h(doc, "span", {}, name));
  }

  function render(doc, view, parent = doc.body) {
    remove(parent);
    const host = h(doc, "div", { id: HOST_ID });
    parent.appendChild(host);
    const shadow = host.attachShadow({ mode: "closed" });
    shadow.appendChild(h(doc, "style", {}, CSS));

    const results = view.results || [];
    const by = (s) => results.filter((r) => r.status === s);
    const filled = [...by("filled"), ...by("review")];
    const needs = by("needs");
    const questions = by("question");
    const kept = by("kept");
    const unmatched = by("unmatched").filter(named);

    const panel = h(doc, "aside", { class: "panel", "aria-label": "HireLoop" });
    const jobTitle = (view.job && (view.job.title || view.job.company)) || "Review what was filled";
    const jobCompany = view.job && view.job.title ? view.job.company || "" : "";
    const chips = h(doc, "div", { class: "chips" });
    const filledCount = filled.length + ((view.account && view.account.results) || []).filter((r) => r.status === "filled").length;
    if (!view.error) {
      const total = filledCount + needs.length + questions.length;
      panel.appendChild(h(doc, "div", { class: "job" },
        h(doc, "div", { class: "eyebrow" }, "Application review"),
        h(doc, "div", { class: "title", title: jobTitle }, jobTitle),
        jobCompany ? h(doc, "div", { class: "company", title: jobCompany }, jobCompany) : null));
      panel.appendChild(h(doc, "div", { class: "stats" }, chips,
        h(doc, "div", { class: "bar", role: "progressbar", "aria-label": "Filled", "aria-valuemin": "0", "aria-valuemax": String(total || 1), "aria-valuenow": String(filledCount) },
          h(doc, "i", { style: `width:${total ? Math.round((filledCount / total) * 100) : 0}%` }))));
    }

    const body = h(doc, "div", { class: "body" });
    if (view.error) {
      body.appendChild(h(doc, "p", { class: "error" }, view.error));
    } else {
      body.appendChild(h(doc, "p", { class: "summary sr", role: "status" },
        `Filled ${filledCount} · needs you ${needs.length} · questions ${questions.length}`
        + (kept.length ? ` · already filled ${kept.length}` : "")));
      if (!results.length && !view.account) {
        body.appendChild(h(doc, "p", {}, "No form fields found on this page."));
      }
      if (view.embedded && view.embedded.length) {
        body.appendChild(h(doc, "p", { class: "note" }, "This page embeds an application form from another site. Open it in its own tab, then fill it there: ",
          ...view.embedded.slice(0, 3).map((src) => h(doc, "a", { href: src, target: "_blank", rel: "noopener noreferrer" }, "open form "))));
      }
      if (view.notice) body.appendChild(h(doc, "p", { class: "note" }, view.notice));

      if (view.onResumes) body.appendChild(resumeBox(doc, view, host));
      const account = view.account && accountBox(doc, view);
      if (account) body.appendChild(account);

      const needsSection = section(doc, view, "Needs you", needs, true, (r) => [
        h(doc, "div", { class: "row" }, h(doc, "span", { class: "dot needs" }), label(doc, view, r)),
        h(doc, "div", { class: "reason" }, r.reason || ""),
      ]);
      body.appendChild(needsSection);
      // Each written question's row registers how to show an answer from
      // Claude in it, by the id the Ask Claude box gives the question.
      const claudeSlots = new Map();
      const asked = questions.map((r, i) => ({ id: `q${i + 1}`, r }));
      const slotOf = new Map(asked.map((q) => [q.r, q.id]));
      // Each writable question's row hands back how to draft it on its own
      // (auto-draft); the Ask Claude box hands back how to send them all.
      const drafters = [];
      const claude = {};
      const writtenSection = section(doc, view, "Written questions", questions, true,
        (r) => questionRow(doc, view, r, (show) => claudeSlots.set(slotOf.get(r), show), (row) => drafters.push(row)));
      if (view.onAskClaude && writtenSection.nodeType === 1) {
        writtenSection.appendChild(claudeBox(doc, view, host, asked.filter((q) => canWrite(q.r)), claudeSlots, claude));
      }
      body.appendChild(writtenSection);
      if (writtenSection.nodeType === 1 && drafters.length && view.onAiStatus && view.onFillAnswer) {
        const autoNote = h(doc, "div", { class: "note", role: "status" });
        writtenSection.insertBefore(autoNote, writtenSection.querySelector("ul"));
        autoAnswer(view, host, autoNote, drafters, claude);
      }
      if (view.onWriteLetter && results.some((r) => r.coverLetter && (r.status === "needs" || r.status === "question" || r.status === "unmatched"))) {
        body.appendChild(letterBox(doc, view, host));
      }
      const filledSection = section(doc, view, "Filled — check each one", filled, needs.length + questions.length === 0, (r) => [
        h(doc, "div", { class: "row" }, h(doc, "span", { class: `dot ${r.status}` }), label(doc, view, r), h(doc, "span", { class: "value", title: r.value || "" }, r.value || "")),
        r.reason ? h(doc, "div", { class: "reason" }, r.reason) : null,
      ]);
      body.appendChild(filledSection);
      chips.append(
        jump(doc, "ok", "Filled", filledCount, filled.length ? filledSection : account),
        jump(doc, "need", "Needs you", needs.length, needsSection),
        jump(doc, "ask", "Questions", questions.length, writtenSection),
      );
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
      if (view.onConnections) body.appendChild(connectionsBox(doc, view, host));
      if (view.job && view.onTrack) body.appendChild(trackBox(doc, view));
      if (view.webUrl) {
        body.appendChild(h(doc, "p", { class: "note" }, "Missing answers? Save them on your profile: ",
          h(doc, "a", { href: view.webUrl, target: "_blank", rel: "noopener noreferrer" }, "open your profile")));
      }
    }
    panel.appendChild(body);
    panel.appendChild(h(doc, "div", { class: "foot" },
      h(doc, "div", { class: "actions" },
        view.onClose ? h(doc, "button", { onclick: view.onClose }, "End review") : null,
        h(doc, "button", { class: "primary", onclick: () => view.onRefill?.(), title: "Scan and fill this page again" }, "Fill again")),
      h(doc, "div", {}, "Review every field. This helper never submits.")));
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
    return h(doc, "button", { type: "button", class: "label", title: "Show on the page", onclick: () => view.onShow?.(r.d.index) }, fieldName(r));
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
  function claudeBox(doc, view, host, asked, slots, starter = {}) {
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
    // Sent by auto-draft, not a click: each answer goes into its empty box.
    let auto = false;
    const cancel = h(doc, "button", { hidden: true, onclick: async () => {
      const id = current;
      current = null;
      cancel.hidden = true;
      ask.disabled = false;
      status.textContent = "Stopped waiting. Claude won't see this form.";
      if (id) await view.onCancelClaude(id).catch(() => {});
    } }, "Stop waiting");
    async function send(byAuto) {
      if (!asked.length && !letterBox.checked) {
        status.textContent = "No written question here to send. Tick the cover letter box to ask for one.";
        return false;
      }
      auto = byAuto;
      ask.disabled = true;
      status.textContent = "Sending to your HireLoop...";
      try {
        const { id } = await view.onAskClaude({ questions: asked, coverLetter: letterBox.checked });
        current = id;
        cancel.hidden = false;
        status.textContent = auto
          ? 'Sent. In Claude, say "Answer my HireLoop questions". Each answer goes into its empty box in the form as Claude saves it.'
          : 'Sent. In Claude, say "Answer my HireLoop questions". Answers show up here as Claude saves them.';
        poll(id, Date.now());
        return true;
      } catch (err) {
        ask.disabled = false;
        status.textContent = String((err && err.message) || err);
        return false;
      }
    }
    starter.start = () => send(true);
    const ask = h(doc, "button", { class: "primary", onclick: () => send(false) }, "Ask Claude");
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
          slots.get(qid)(String(answer), auto);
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
          status.textContent = `Claude answered ${shown.size} of ${asked.length} question${asked.length === 1 ? "" : "s"}. `
            + (auto ? "Read each one in the form before you submit." : "Review each one, then insert it.");
          return;
        }
        if (shown.size) status.textContent = `Claude answered ${shown.size} of ${asked.length} so far. Still waiting...`;
      }
      setTimeout(() => poll(id, started), POLL_MS);
    }

    return h(doc, "div", { class: "claude" },
      h(doc, "div", { class: "note" }, "Let your own Claude write these answers from your HireLoop profile (Connect Claude in the side panel)."),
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

  /**
   * Which model auto-draft uses (GET /autofill/ai). The applicant's own API
   * key first ("key"): they added it for this, and it drafts with no daily
   * cap. Else the writer chosen in Settings > AI Models when it can answer,
   * else the other one. The local model needs drafts left today (and never
   * answers on the live site); Claude, meaning Claude or ChatGPT over the
   * MCP server, needs a connection and the Ask Claude box. None: null, and
   * nothing is drafted.
   */
  function pickWriter(ai, claudeBox = true) {
    if (!ai || ai.off) return null;
    if (ai.api_key) return "key";
    const can = { local: Boolean(ai.local) && Number(ai.drafts_left) > 0, claude: Boolean(ai.claude) && claudeBox };
    const order = ai.writer === "claude" ? ["claude", "local"] : ["local", "claude"];
    return order.find((w) => can[w]) || null;
  }

  /**
   * Auto-draft: once the panel draws, every written question the helper can
   * type into gets an answer from the applicant's AI model, put into its
   * empty box to read and edit. The local model, or the applicant's own API
   * key, drafts them one at a time (POST /autofill/draft; the local model
   * spends one daily use each) and stops at the first error.
   * With Claude the questions go to the applicant's Claude (Ask Claude), and
   * each answer goes in as it arrives. With no model, or with the setting
   * off, nothing is drafted and the note says why. Never submits.
   */
  async function autoAnswer(view, host, note, drafters, claude) {
    note.textContent = "Looking for an AI model to draft these answers...";
    let ai;
    try {
      ai = await view.onAiStatus();
    } catch (err) {
      if (host.isConnected) note.textContent = `Couldn't check your AI model, so nothing was drafted. ${String((err && err.message) || err)}`;
      return;
    }
    if (!host.isConnected) return;
    if (ai && ai.off) {
      note.textContent = "AI answers are off in the extension's settings. Press Draft answer on a question, or Ask Claude.";
      return;
    }
    const writer = pickWriter(ai, Boolean(claude.start));
    if (writer === "claude") {
      note.textContent = "Your Claude is writing these answers (see Ask Claude below). Each one goes into the form when it arrives.";
      await claude.start();
      return;
    }
    if (writer === "local" || writer === "key") {
      const by = writer === "key" ? `your ${KEY_NAMES[ai.api_key] || "own"} API key` : "your AI model";
      let drafted = 0;
      let inserted = 0;
      for (const row of drafters) {
        if (!host.isConnected) return;
        note.textContent = `Drafting answer ${drafted + 1} of ${drafters.length} with ${by}...`;
        const res = await row.draft();
        if (!host.isConnected) return;
        if (!res.ok) {
          note.textContent = `Stopped drafting after ${drafted} of ${drafters.length}: ${res.error}`;
          return;
        }
        drafted += 1;
        if (res.inserted) inserted += 1;
      }
      const who = by.charAt(0).toUpperCase() + by.slice(1);
      note.textContent = `${who} drafted ${drafted} answer${drafted === 1 ? "" : "s"} and put ${inserted} in the form. Read each one before you submit.`;
      return;
    }
    note.textContent = noWriterNote(ai);
  }

  const KEY_NAMES = { anthropic: "Anthropic", openai: "OpenAI" };

  /** Why nothing was drafted, and what would let it draft next time. */
  function noWriterNote(ai) {
    if (ai && ai.hosted) {
      return "No AI is connected, so these questions are yours to answer. Connect Claude or ChatGPT to HireLoop, or add your own API key in AI settings, then press Fill again.";
    }
    if (ai && ai.local && !(Number(ai.drafts_left) > 0)) {
      return "No drafts left today, so these questions are yours to answer. Your own API key in AI settings drafts with no daily limit.";
    }
    return "No AI model is running, so these questions are yours to answer. Turn on Local AI, connect Claude, or add your own API key in AI settings, then press Fill again.";
  }

  function questionRow(doc, view, r, onSlot, onDrafter) {
    const box = h(doc, "div", {});
    const status = h(doc, "div", { class: "note" });
    const area = h(doc, "textarea", { "aria-label": `Draft for: ${fieldName(r)}`, hidden: true });
    const warn = h(doc, "div", { class: "warn" });
    const insert = h(doc, "button", { class: "primary", hidden: true, onclick: async () => {
      if (!area.value.trim()) return;
      try {
        await view.onInsert(r, area.value);
        status.textContent = "Inserted into the form. Read it once more there before you submit.";
      } catch (err) {
        status.textContent = err.message;
      }
    } }, "Insert into form");
    // Auto-draft puts an answer into the form's box itself, only while that
    // box is empty, and never one with a placeholder the applicant must
    // replace first. Answers whether it went in.
    async function put(answer, by, held) {
      if (!answer.trim()) return false;
      if (held) {
        status.textContent = `${by}. Replace the placeholders, then insert it.`;
        return false;
      }
      let went = false;
      try {
        went = await view.onFillAnswer(r, answer);
      } catch (err) {
        status.textContent = String((err && err.message) || err);
        return false;
      }
      if (went) {
        insert.textContent = "Replace in form";
        status.textContent = `${by} and put in the form. Read it there and edit it before you submit.`;
      } else {
        status.textContent = `${by}. The form's box already had text, so it was left as it was. Insert this one if you'd rather use it.`;
      }
      return went;
    }
    async function runDraft(auto) {
      draft.disabled = true;
      status.textContent = auto ? "Drafting with your AI model..." : "Drafting from your saved experience...";
      warn.textContent = "";
      try {
        const res = await view.onDraft(r);
        area.hidden = false;
        insert.hidden = false;
        area.value = res.answer || "";
        const notes = [];
        if (!res.answer) notes.push("Your saved experience doesn't answer this; write it yourself.");
        if (res.missing && res.missing.length) notes.push(`Not in your saved data: ${res.missing.join("; ")}.`);
        const held = Boolean(res.placeholders && res.placeholders.length);
        if (held) notes.push(`Replace ${res.placeholders.join(", ")} with your own details.`);
        warn.textContent = notes.join(" ");
        status.textContent = `Edit the draft, then insert it. Drafts left today: ${res.uses_left}.`;
        draft.textContent = "Draft again";
        const inserted = auto ? await put(area.value, "Drafted by your AI model", held) : false;
        return { ok: true, inserted };
      } catch (err) {
        const error = String((err && err.message) || err);
        status.textContent = error;
        return { ok: false, error };
      } finally {
        draft.disabled = false;
      }
    }
    const draft = h(doc, "button", { onclick: () => runDraft(false) }, "Draft answer");
    const canDraft = canWrite(r);
    if (canDraft && onDrafter) onDrafter({ r, draft: () => runDraft(true) });
    if (canDraft && onSlot) {
      onSlot((answer, auto) => {
        area.hidden = false;
        insert.hidden = false;
        area.value = answer;
        warn.textContent = "";
        status.textContent = "Written by your Claude. Edit it, then insert it.";
        if (auto) put(answer, "Written by your Claude", false);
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
        h(doc, "span", { class: "ats", role: "status" }, h(doc, "span", {}, h(doc, "b", { class: tone }, String(s.score)), "/100"), h(doc, "span", { class: tone }, s.band), h(doc, "span", {}, "· Details")),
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
      const breakdown = h(doc, "details", { class: "breakdown", open: refine },
        h(doc, "summary", { title: "Score details and suggestions" }, parts.shift()), ...parts);
      score.replaceChildren(breakdown);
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

  // The only hosts a people search may open. The server builds each link;
  // this keeps a bad answer from drawing a link to anywhere else.
  const SEARCH_HOSTS = new Set(["www.linkedin.com", "www.google.com"]);

  function searchHref(url) {
    try {
      const u = new URL(String(url || ""));
      return u.protocol === "https:" && SEARCH_HOSTS.has(u.hostname) ? u.href : null;
    } catch {
      return null;
    }
  }

  // A page a web search cited for a person: any https address. Opened only
  // by the applicant, in a new tab, never by HireLoop.
  function sourceHref(url) {
    try {
      const u = new URL(String(url || ""));
      return u.protocol === "https:" && u.hostname.includes(".") ? u.href : null;
    } catch {
      return null;
    }
  }

  function mailHref(email) {
    return email && /^[^\s@<>"?&]+@[^\s@<>"?&]+\.[A-Za-z]{2,24}$/.test(email) ? `mailto:${email}` : null;
  }

  /**
   * Possible connections for this job (docs/connections.md): the people the
   * posting names, and people searches (recruiters, the hiring team, people
   * in this role, alumni of the applicant's schools) that open in a new tab,
   * signed in as the applicant. Hooks: onConnections() -> Promise<Connections>,
   * onConnectionNote({kind, name, school, jobPostingId}) -> Promise<{note}>,
   * onConnectionSearch({jobPostingId}) -> Promise<{people}>, offered only
   * when the answer says a live web search model is set (web_search).
   * Loads when the section is first opened. Nothing is ever sent to anyone.
   */
  function connectionsBox(doc, view, host) {
    const box = h(doc, "details", { class: "people" }, h(doc, "summary", {}, "Possible connections"));
    const list = h(doc, "div", {}, h(doc, "div", { class: "note" }, "Open this to find people you could reach out to."));
    box.append(list);
    let loaded = false;

    function noteBox(target, jobPostingId) {
      const out = h(doc, "div", {});
      const button = h(doc, "button", { onclick: async () => {
        button.disabled = true;
        button.textContent = "Drafting...";
        try {
          const reply = await view.onConnectionNote({ ...target, jobPostingId });
          if (!host.isConnected) return;
          const text = h(doc, "textarea", { "aria-label": "Your note" });
          text.value = reply.note || "";
          const status = h(doc, "span", { class: "note" }, "Fill in anything in [brackets], then send it yourself.");
          const copy = h(doc, "button", { onclick: async () => {
            try {
              await globalThis.navigator.clipboard.writeText(text.value);
              status.textContent = "Copied.";
            } catch {
              text.select();
              status.textContent = "Press Ctrl+C (or Cmd+C) to copy.";
            }
          } }, "Copy");
          out.replaceChildren(text, h(doc, "div", { class: "actions" }, copy, status));
        } catch (err) {
          button.disabled = false;
          button.textContent = "Draft a note";
          out.replaceChildren(button, h(doc, "div", { class: "error" }, String((err && err.message) || err)));
        }
      } }, "Draft a note");
      out.append(button);
      return h(doc, "div", { class: "actions" }, out);
    }

    function draw(data) {
      const rows = [];
      for (const c of data.contacts || []) {
        const mail = mailHref(c.email);
        rows.push(h(doc, "li", {},
          h(doc, "div", { class: "who" }, c.name || c.role),
          h(doc, "div", { class: "note" }, [c.name ? c.role : null, "named in the posting"].filter(Boolean).join(", ")),
          mail ? h(doc, "a", { href: mail }, c.email) : null,
          view.onConnectionNote ? noteBox({ kind: "recruiter", name: c.name || null, school: null }, data.job_posting_id) : null));
      }
      for (const s of data.searches || []) {
        const href = searchHref(s.url);
        if (!href) continue;
        const school = s.kind === "alumni" && s.label.includes(" alumni at ") ? s.label.slice(0, s.label.lastIndexOf(" alumni at ")) : null;
        rows.push(h(doc, "li", {},
          h(doc, "a", { class: "search", href, target: "_blank", rel: "noopener noreferrer" }, s.label),
          h(doc, "div", { class: "note" }, s.why),
          view.onConnectionNote && s.kind !== "company" ? noteBox({ kind: s.kind, name: null, school }, data.job_posting_id) : null));
      }
      const search = data.web_search && view.onConnectionSearch ? webSearchBox(data) : null;
      if (!rows.length && !search) {
        list.replaceChildren(h(doc, "div", { class: "note" }, "HireLoop couldn't tell the company from this page. Save the job in HireLoop to see connections for it."));
        return;
      }
      list.replaceChildren(
        h(doc, "div", { class: "note" }, "Searches open in a new tab, signed in as you. HireLoop never messages anyone."),
        h(doc, "ul", {}, rows),
        search);
    }

    function webSearchBox(data) {
      const out = h(doc, "div", {});
      const button = h(doc, "button", { onclick: async () => {
        button.disabled = true;
        button.textContent = "Searching the web...";
        try {
          const reply = await view.onConnectionSearch({ jobPostingId: data.job_posting_id });
          if (!host.isConnected) return;
          const rows = [];
          for (const p of (reply && reply.people) || []) {
            const href = sourceHref(p.source_url);
            if (!href) continue;
            rows.push(h(doc, "li", {},
              h(doc, "div", { class: "who" }, p.name),
              h(doc, "div", { class: "note" }, [p.title, p.why].filter(Boolean).join(". ")),
              h(doc, "a", { class: "source", href, target: "_blank", rel: "noopener noreferrer nofollow" }, `Source: ${new URL(href).hostname}`),
              view.onConnectionNote ? noteBox({ kind: p.kind, name: p.name, school: null }, data.job_posting_id) : null));
          }
          out.replaceChildren(rows.length
            ? h(doc, "div", {}, h(doc, "div", { class: "note" }, "Found by an AI web search. Open each source to check before you reach out."), h(doc, "ul", {}, rows))
            : h(doc, "div", { class: "note" }, "The web search found no one it could back with a source."));
        } catch (err) {
          button.disabled = false;
          button.textContent = "Search the web for people";
          out.replaceChildren(button, h(doc, "div", { class: "error" }, String((err && err.message) || err)));
        }
      } }, "Search the web for people");
      out.append(button);
      return h(doc, "div", { class: "actions" }, out);
    }

    box.addEventListener("toggle", async () => {
      if (!box.open || loaded) return;
      loaded = true;
      list.replaceChildren(h(doc, "div", { class: "note" }, "Looking for connections..."));
      try {
        const data = await view.onConnections();
        if (host.isConnected) draw(data || {});
      } catch (err) {
        loaded = false;
        list.replaceChildren(h(doc, "div", { class: "error" }, String((err && err.message) || err)));
      }
    });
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
      h(doc, "div", { class: "note" }, "When you press Submit and the site says your application went in, HireLoop adds this job to your tracker as Applied by itself (turn it off in the side panel). This button adds it now, as saved, if that didn't work."));
  }

  return { render, remove, pickWriter, HOST_ID };
});
