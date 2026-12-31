// The review inside Chrome's side panel. Each document gets a separate
// shadow root for its controls and styles. Shows what was filled, what
// needs the applicant and the written questions (each one has its own
// button on the page, question-button.js). Every value is shown as text
// (never as HTML).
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
  const CANCEL_AFTER_MS = 5000;
  const CSS = `
    :host { display: block; height: 100%; }
    *, *::before, *::after { box-sizing: border-box; }
    .panel { --panel: #fff; --ink: #0e1320; --muted: #535669; --line: #e6e6ed; --edge: #d5d7e0; --hover: #f4f6fb; --off: #e7e9ee; --track: #e9ecf7;
      --brand: #4b3df5; --brand-dark: #3a2de0; --bar: #696afe; --tint: #efedff; --note: #f4f6ff; --link: #4b3df5; --link-hover: #3a2de0;
      --good: #13733e; --good-tint: #effaf3; --bad: #bc3030; --bad-tint: #fdf1f1; --ask: #215dcc; --ask-tint: #eff4fe; --warn: #92400e; --danger: #b91c1c;
      height: 100%; min-width: 0;
      display: flex; flex-direction: column; background: var(--panel); color: var(--ink);
      overflow-wrap: anywhere; text-align: left;
      font: 13px/1.5 Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
    .job { padding: 16px 18px 0; min-width: 0; }
    .job .eyebrow { font-size: 11px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--link); }
    .job .title { margin-top: 2px; font-size: 16px; font-weight: 650; letter-spacing: -.015em; line-height: 1.3;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .job .title.wrap { white-space: normal; font-size: 14px; }
    .job .company.wrapline { white-space: normal; }
    .job .company { min-height: 19px; }
    .job .company { color: var(--muted); font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    button { font: inherit; font-weight: 500; cursor: pointer; border: 1px solid var(--edge); background: var(--panel); color: var(--ink);
      border-radius: 7px; padding: 6px 10px; }
    button:hover { background: var(--hover); }
    button.primary { background: var(--brand); border-color: var(--brand); color: #fff; font-weight: 600; }
    button.primary:hover { background: var(--brand-dark); }
    button:disabled { opacity: .6; cursor: default; }
    .stats { padding: 12px 18px 16px; border-bottom: 1px solid var(--line); }
    .chips { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .chip { display: flex; flex-direction: column; align-items: flex-start; gap: 0; margin: 0; padding: 8px 10px; border-radius: 10px;
      border: 1px solid transparent; font-size: 11.5px; font-weight: 500; color: var(--muted); text-align: left; }
    button.chip:hover { border-color: currentColor; }
    .chip b { font-size: 20px; font-weight: 700; line-height: 1.15; letter-spacing: -.02em; }
    .chip.ok { background: var(--good-tint); } .chip.ok b { color: var(--good); }
    .chip.need { background: var(--bad-tint); } .chip.need b { color: var(--bad); }
    .chip.ask { background: var(--ask-tint); } .chip.ask b { color: var(--ask); }
    span.chip { opacity: .7; }
    .bar { height: 6px; border-radius: 6px; background: var(--track); margin-top: 12px; overflow: hidden; }
    .bar i { display: block; height: 100%; border-radius: 6px; background: linear-gradient(90deg, var(--bar), var(--brand)); transition: width .3s; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    .body { overflow: auto; overscroll-behavior: contain; flex: 1; padding: 0 18px 16px; scrollbar-width: thin; }
    details { border-bottom: 1px solid var(--line); }
    details[open] { padding-bottom: 12px; }
    summary { cursor: pointer; font-size: 14px; font-weight: 600; list-style: none; display: flex; align-items: center; gap: 6px; padding: 13px 0; }
    summary:hover { color: var(--link-hover); }
    summary::-webkit-details-marker { display: none; }
    summary::after { content: ""; flex: none; border: solid var(--muted); border-width: 0 1.5px 1.5px 0;
      width: 7px; height: 7px; margin: 0 4px 3px auto; transform: rotate(45deg); }
    details[open] > summary::after { transform: rotate(225deg); margin-bottom: -3px; }
    ul { list-style: none; margin: 0; padding: 0; }
    li + li { margin-top: 10px; }
    .row { display: flex; gap: 8px; align-items: baseline; }
    .label { flex: 1; min-width: 0; padding: 0; background: none; border: none; font-weight: 400; text-align: left; }
    .label:hover { color: var(--link-hover); text-decoration: underline; background: none; }
    .secret { display: flex; gap: 8px; align-items: baseline; max-width: 70%; }
    .secret .value { max-width: none; white-space: normal; overflow-wrap: anywhere; }
    .reveal { flex: none; padding: 0; background: none; border: none; color: var(--link); font-weight: 500; }
    .reveal:hover { background: none; text-decoration: underline; }
    .value { color: var(--good); max-width: 48%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
    .reason { color: var(--warn); font-size: 12px; margin: 2px 0 0 16px; }
    .edit { flex: none; font-size: 12px; }
    .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; flex: none; transform: translateY(-1px); }
    .filled { background: #16a34a; } .review { background: #d97706; } .needs { background: #dc2626; } .question { background: #2563eb; } .kept { background: #9ca3af; }
    textarea { width: 100%; color: inherit; background: var(--panel); resize: vertical; min-height: 110px; font: inherit; margin-top: 6px; border: 1px solid var(--edge); border-radius: 8px; padding: 8px; }
    :focus-visible { outline: 2px solid var(--link); outline-offset: 1px; }
    .actions { display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
    .note { font-size: 12px; color: var(--muted); }
    .warn { font-size: 12px; color: var(--warn); margin-top: 4px; }
    .error { color: var(--danger); }
    .act { padding: 12px 18px 14px; border-bottom: 1px solid var(--line); text-align: center; font-size: 12px; color: var(--muted); }
    .mainrow { display: flex; gap: 8px; margin: 0 0 8px; }
    .act .quiet { flex: none; min-height: 48px; padding: 0 16px; font-size: 14px; border-radius: 10px; background: var(--panel); color: var(--ink); }
    .next { min-height: 36px; margin: 0 0 12px; padding: 0 16px; border-radius: 10px; }
    .add-job { width: 100%; min-height: 36px; margin: 8px 0 4px; border-radius: 10px; }
    .act button.primary { display: block; flex: 1; min-width: 0; min-height: 48px; margin: 0; padding: 11px; font-size: 14px; border-radius: 10px; box-shadow: 0 6px 16px -8px rgb(75 61 245 / .55); }
    .act button.primary:disabled { opacity: 1; background: var(--off); border-color: var(--off); color: var(--muted); box-shadow: none; }
    .clear { width: 100%; min-height: 36px; margin: 12px 0 0; border-radius: 10px; }
    a { color: var(--link-hover); }
    .claude { margin-top: 10px; padding: 10px; border-radius: 8px; background: var(--note); }
    .resume .pick { display: flex; align-items: center; gap: 8px; }
    .resume .view { padding: 0; width: auto; background: none; border: none; font: inherit; color: var(--link-hover); text-decoration: underline; cursor: pointer; }
    .resume .view:disabled { opacity: .6; cursor: default; }
    .resume .name { flex: 1; min-width: 0; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tag { font-size: 12px; border-radius: 5px; padding: 1px 7px; background: var(--tint); color: var(--link-hover); }
    .resume select { width: 100%; color: inherit; margin: 8px 0 2px; font: inherit; padding: 6px; border: 1px solid var(--edge); border-radius: 7px; background: var(--panel); }
    .resume .breakdown { border: none; padding-bottom: 0; }
    .breakdown summary { padding: 10px 0 0; font-size: 12px; color: var(--muted); }
    .breakdown[open] summary { padding-bottom: 6px; }
    .ats { display: flex; align-items: baseline; gap: 7px; font-size: 13px; }
    .ats b { font-size: 19px; line-height: 1.25; letter-spacing: -.02em; }
    .ats .strong { color: var(--good); } .ats .fair { color: var(--warn); } .ats .weak { color: var(--bad); }
    .tips { margin: 4px 0 0; padding-left: 16px; list-style: disc; }
    .tips li { margin: 0; padding: 2px 0; font-size: 12px; }
    :host-context(.dark) .panel { --panel: #191c26; --ink: #f8f9fc; --muted: #c0c7d4; --line: #3a4152; --edge: #868da0; --hover: #303646; --off: #303646; --track: #3a4152;
      --brand: #6256f2; --brand-dark: #5347e0; --bar: #b0a9ff; --tint: #26224f; --note: #252a37; --link: #b0a9ff; --link-hover: #c8c3ff;
      --good: #4fcf9c; --good-tint: #10291f; --bad: #ff8d98; --bad-tint: #3a1a21; --ask: #6fbdf0; --ask-tint: #0f2737; --warn: #f7c263; --danger: #ff8d98; }
    :host-context(.dark) .filled { background: var(--good); } :host-context(.dark) .review { background: var(--warn); }
    :host-context(.dark) .needs { background: var(--bad); } :host-context(.dark) .question { background: var(--ask); }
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
    const label = text.brief(r.d.label || r.d.aria || r.d.placeholder || r.d.name || "", 160);
    if (label) return label;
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
   * onRefill(), onShow(index),
   * onTrack() -> Promise<string> (saves the job, answers what happened),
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
    const optional = by("unmatched").filter(named);
    const kept = [...by("kept"), ...optional.filter((r) => r.d.filled)];
    const unmatched = optional.filter((r) => !r.d.filled);

    const panel = h(doc, "aside", { class: "panel", "aria-label": "HireLoop" });
    const jobTitle = view.noPage ? "Allow HireLoop on job sites" : view.notJob ? "Open a job to fill it."
      : (view.job && (view.job.title || view.job.company)) || (view.preview ? "This job" : "Review what was filled");
    const jobCompany = view.job && view.job.title ? view.job.company || "" : "";
    const titleEl = h(doc, "div", { class: view.noPage ? "title wrap" : "title", title: jobTitle }, jobTitle);
    const setTitle = (t) => {
      if (!view.preview || !t) return;
      titleEl.textContent = t;
      titleEl.title = t;
    };
    const chips = h(doc, "div", { class: "chips" });
    const filledCount = filled.length + ((view.account && view.account.results) || []).filter((r) => r.status === "filled").length;
    if (!view.error) {
      const total = filledCount + needs.length + questions.length;
      panel.appendChild(h(doc, "div", { class: "job" },
        h(doc, "div", { class: "eyebrow" }, "Application review"),
        titleEl,
        view.noPage && !view.declined
          ? h(doc, "div", { class: "company wrapline" }, "Press Fill and choose Allow once. Or click the HireLoop icon on each tab.")
          : h(doc, "div", { class: "company", title: jobCompany }, jobCompany)));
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
      if (!results.length && !view.account && !view.preview) {
        body.appendChild(h(doc, "p", {}, "No form fields found on this page."));
      }
      if (view.embedded && view.embedded.length) {
        body.appendChild(h(doc, "p", { class: "note" }, "This form is from another site. Open it in its own tab: ",
          ...view.embedded.slice(0, 3).map((src) => h(doc, "a", { href: src, target: "_blank", rel: "noopener noreferrer" }, "open form "))));
      }
      if (view.notice) body.appendChild(h(doc, "p", { class: "note" }, view.notice));

      if (view.onResumes) body.appendChild(resumeBox(doc, view, host, setTitle));
      const account = view.account && accountBox(doc, view);
      if (account) body.appendChild(account);

      const needsSection = section(doc, view, "Needs you", needs, true, (r) => [
        h(doc, "div", { class: "row" }, h(doc, "span", { class: "dot needs" }), label(doc, view, r), editLink(doc, view, r)),
        h(doc, "div", { class: "reason" }, r.reason || ""),
      ]);
      if (needs.length && view.onNext) {
        needsSection.querySelector("summary").after(h(doc, "button", { type: "button", class: "next", title: "Go to the next field that needs you", onclick: view.onNext }, "Next"));
      }
      body.appendChild(needsSection);
      const writtenSection = section(doc, view, "Written questions", questions, true, (r) => [
        h(doc, "div", { class: "row" }, h(doc, "span", { class: "dot question" }), label(doc, view, r)),
      ]);
      body.appendChild(writtenSection);
      if (view.onWriteLetter && results.some((r) => r.coverLetter && (r.status === "needs" || r.status === "question" || r.status === "unmatched"))) {
        body.appendChild(letterBox(doc, view, host));
      }
      const filledSection = section(doc, view, "Filled — check each one", filled, needs.length + questions.length === 0, (r) => [
        h(doc, "div", { class: "row" }, h(doc, "span", { class: `dot ${r.status}` }), label(doc, view, r), h(doc, "span", { class: "value", title: r.value || "" }, r.value || ""), editLink(doc, view, r)),
        r.reason ? h(doc, "div", { class: "reason" }, r.reason) : null,
      ]);
      if (filled.length && view.onClear) {
        filledSection.appendChild(h(doc, "button", {
          type: "button", class: "clear", title: "Blank what HireLoop filled and you haven't changed", onclick: view.onClear,
        }, "Clear What HireLoop Filled"));
      }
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
          h(doc, "div", { class: "row" }, label(doc, view, r), editLink(doc, view, r)),
          r.reason ? h(doc, "div", { class: "reason" }, r.reason) : null,
        ]));
      }
      if (view.webUrl) {
        body.appendChild(h(doc, "p", { class: "note" }, "Missing answers? Save them on your profile: ",
          h(doc, "a", { href: view.webUrl, target: "_blank", rel: "noopener noreferrer" }, "open your profile")));
      }
    }
    panel.appendChild(body);
    const idle = view.idle || "Fill again";
    const again = h(doc, "button", { class: "primary", onclick: () => view.onRefill?.(), title: "Scan and fill this page" }, idle);
    const status = h(doc, "span", { class: "sr", role: "status" });
    const cancel = h(doc, "button", { class: "quiet", hidden: true, title: "Stop filling this page", onclick: () => view.onCancel?.() }, "Cancel");
    const tracked = h(doc, "div", { role: "status" });
    const track = view.onTrack && h(doc, "button", {
      class: "add-job", title: "Save this job without filling the form",
      onclick: async () => {
        track.disabled = true;
        tracked.textContent = "Adding...";
        try {
          tracked.textContent = await view.onTrack();
        } catch (err) {
          tracked.textContent = String((err && err.message) || err);
        }
        track.disabled = false;
      },
    }, "Add to Tracker");
    if (track && view.onListed) {
      track.hidden = true;
      view.onListed().then((listed) => { track.hidden = listed; }, () => { track.hidden = false; });
    }
    let later = null;
    if (view.onBusy) {
      view.onBusy((busy) => {
        const word = busy ? (busy.stopping ? "Stopping…" : "Filling…") : idle;
        again.disabled = Boolean(busy);
        again.textContent = word;
        status.textContent = busy ? word : "";
        doc.defaultView.clearTimeout(later);
        cancel.hidden = true;
        if (busy && !busy.stopping && view.onCancel) {
          const wait = Math.max(0, CANCEL_AFTER_MS - (Date.now() - (busy.since || Date.now())));
          later = doc.defaultView.setTimeout(() => { cancel.hidden = false; }, wait);
        }
      });
    }
    panel.insertBefore(h(doc, "div", { class: "act" }, h(doc, "div", { class: "mainrow" }, again, cancel),
      h(doc, "div", {}, "Review every field. HireLoop submits only in Auto Apply, with Submit for Me on."), track && h(doc, "div", {}, track, tracked), status), body);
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
      lines.push("Want another email or password? Type it on the page: HireLoop saves what you typed when you press Create Account.");
      if (a.pressed) {
        lines.push(`HireLoop pressed Create Account for you. If the site emails you a link, open it yourself. If it emails you a code, enter it yourself unless HireLoop fills it from Gmail.${a.ticked ? " HireLoop ticked the terms box: untick it if you don't agree." : ""}`);
      } else {
        if (a.notPressed) lines.push(`HireLoop didn't press Create Account: ${a.notPressed}.`);
        lines.push(`${a.ticked ? "HireLoop ticked the terms box: untick it if you don't agree. Then" : "Tick the terms box yourself if you agree, then"} press the site's Create Account button. If it shows a CAPTCHA, do that step yourself. If it emails you a code, enter it yourself unless HireLoop fills it from Gmail.`);
      }
      if (a.said) lines.push(`The site says: ${a.said}`);
    } else if (a.count) {
      title = "Sign in";
      lines.push(`Filled your saved account for ${a.site} (${a.login}). ${a.pressed ? "HireLoop pressed Sign In for you." : "Press the site's Sign In button yourself."}`
        + (a.count > 1 ? ` You have ${a.count} saved accounts here; see the Password Manager in HireLoop for the others.` : "")
        + (a.ticked ? " HireLoop ticked the terms box: untick it if you don't agree." : ""));
      if (a.notPressed) lines.push(`HireLoop didn't press Sign In: ${a.notPressed}.`);
      if (a.said) lines.push(`The site says: ${a.said}`);
    } else {
      title = "Sign in";
      lines.push(`No saved account for ${a.site}. If you made one yourself, sign in by hand. If you need a new one, open the site's Create Account page and press Fill again there.`);
    }
    const rows = (a.results || []).map((r) => h(doc, "li", {},
      h(doc, "div", { class: "row" }, h(doc, "span", { class: `dot ${r.status}` }), label(doc, view, r),
        r.key === "account_password" && r.status === "filled" ? password(doc, view, r)
          : r.value ? h(doc, "span", { class: "value", title: r.value }, r.value) : null),
      r.reason ? h(doc, "div", { class: "reason" }, r.reason) : null));
    return h(doc, "details", { open: true }, h(doc, "summary", {}, title),
      ...lines.map((t) => h(doc, "p", { class: a.error ? "error" : "note" }, t)),
      rows.length ? h(doc, "ul", {}, rows) : null);
  }

  function password(doc, view, r) {
    const value = h(doc, "span", { class: "value password" }, r.value);
    if (!view.onPassword) return value;
    const toggle = h(doc, "button", {
      type: "button", class: "reveal", "aria-label": `Show ${fieldName(r)}`, "aria-pressed": "false",
      onclick: async () => {
        const hide = toggle.getAttribute("aria-pressed") === "true";
        const shown = hide ? null : await view.onPassword(r.d.index);
        if (!hide && !shown) return;
        value.textContent = hide ? r.value : shown;
        toggle.textContent = hide ? "Show" : "Hide";
        toggle.setAttribute("aria-label", `${hide ? "Show" : "Hide"} ${fieldName(r)}`);
        toggle.setAttribute("aria-pressed", String(!hide));
      },
    }, "Show");
    return h(doc, "span", { class: "secret" }, value, toggle);
  }

  function editLink(doc, view, r) {
    const place = view.webUrl && profile.EDIT_AT[r.key];
    return place && h(doc, "a", {
      class: "edit", href: new URL(place, view.webUrl).href, target: "_blank", rel: "noopener noreferrer",
      title: "Change this answer in HireLoop", "aria-label": `Change ${fieldName(r)} in HireLoop`,
    }, "Edit");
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
   * The resume this form gets and its ATS score for this job
   * (docs/extension-resume.md). Hooks: onResumes() -> Promise<{resumes,
   * chosen, job_posting_id}>, onViewResume({kind, id, name}) -> Promise (optional: opens the
   * file), onChooseResume(option) -> Promise<string> (uses
   * it in this tab and re-attaches it; answers what happened),
   * onScore({resume, refine}) -> Promise<AtsScoreResponse>. Loads after the
   * panel draws, so a slow server never holds the fill's review.
   */
  function resumeBox(doc, view, host, setTitle) {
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

    function viewButton(option) {
      const btn = h(doc, "button", { class: "view", type: "button", "aria-label": `View ${option.name}`, title: "Open this resume" }, "View");
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        try {
          await view.onViewResume({ kind: option.kind, id: option.id, name: option.name });
        } catch (err) {
          status.textContent = String((err && err.message) || err);
        }
        btn.disabled = false;
      });
      return btn;
    }

    function drawPick() {
      if (!current) {
        pick.replaceChildren(h(doc, "span", { class: "name" }, "No resume saved"));
        return;
      }
      pick.replaceChildren(h(doc, "span", { class: "name", title: current.name }, current.name), tagOf(current),
        view.onViewResume ? viewButton(current) : "");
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
      score.replaceChildren(h(doc, "div", { class: "note" }, refine ? "Asking HireLoop AI..." : "Scoring against this job..."));
      let result;
      try {
        result = await view.onScore({ resume: { kind: current.kind, id: current.id, name: current.name }, refine });
      } catch (err) {
        score.replaceChildren(h(doc, "div", { class: "error" }, String((err && err.message) || err)));
        return;
      }
      if (!host.isConnected) return;
      const saved = result.job_posting_id || matched;
      if (view.preview && !saved) {
        score.replaceChildren(h(doc, "div", { class: "note" }, "Fill to see your ATS score."));
        return;
      }
      if (saved && result.job_title) {
        setTitle(result.job_title);
        view.onJobTitle?.(result.job_title);
      }
      const s = ats.summary(result);
      const tone = s.score >= 80 ? "strong" : s.score >= 60 ? "fair" : "weak";
      const against = saved
        ? `Scored against your saved posting "${result.job_title}".`
        : "Scored against this page's text.";
      const parts = [
        h(doc, "span", { class: "ats", role: "status" }, h(doc, "span", {}, h(doc, "b", { class: tone }, String(s.score)), "/100"), h(doc, "span", { class: tone }, s.band), h(doc, "span", {}, "· Details")),
        h(doc, "div", { class: "note" }, against),
      ];
      if (s.total) {
        parts.push(h(doc, "div", { class: "note" }, `Keywords: ${s.found} of ${s.total}.` + (s.missing.length ? ` Missing: ${s.missing.slice(0, 8).join(", ")}` : "")));
      } else if (saved) {
        parts.push(h(doc, "div", { class: "warn" }, "This saved job has no description to score."));
      } else {
        parts.push(h(doc, "div", { class: "warn" }, "No job description on this page, so keywords aren't scored."));
      }
      if (s.tips.length) parts.push(h(doc, "ul", { class: "tips" }, s.tips.map((t) => h(doc, "li", {}, t))));
      if (result.refine_note) parts.push(h(doc, "div", { class: "note" }, result.refine_note));
      if (!result.refined) {
        const more = h(doc, "button", { onclick: async () => {
          more.disabled = true;
          await drawScore(true);
        } }, "Get HireLoop AI suggestions");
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
        ? ""
        : "Add a resume in HireLoop to see its score.";
      drawPick();
      await drawScore(false);
    })();
    return box;
  }

  return { render, remove, HOST_ID };
});
