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
    .claude { margin-top: 8px; padding: 8px; border: 1px dashed #c7d2fe; border-radius: 8px; background: #f8faff; }
    .claude label { display: block; margin-top: 4px; }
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

    const panel = h(doc, "div", { class: `panel${state.minimized ? " min" : ""}`, role: "dialog", "aria-label": "HireLoop" });
    const minimize = h(doc, "button", { class: "icon", title: "Minimize", "aria-label": "Minimize", onclick: () => {
      state.minimized = !state.minimized;
      panel.classList.toggle("min", state.minimized);
    } }, "–");
    const close = h(doc, "button", { class: "icon", title: "Close", "aria-label": "Close", onclick: () => {
      remove(doc);
      view.onClose && view.onClose();
    } }, "×");
    panel.appendChild(h(doc, "header", {}, h(doc, "h1", {}, "HireLoop"),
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
