(function (root, factory) {
  const req = typeof require === "function";
  const api = factory({
    text: req ? require("./text.js") : root.__jfh.text,
    scan: req ? require("./scan.js") : root.__jfh.scan,
  });
  if (typeof module === "object" && module.exports) module.exports = api;
  else {
    root.__jfh = root.__jfh || {};
    root.__jfh.questionButton = root.__jfh.questionButton || api;
  }
})(globalThis, function (deps) {
  "use strict";

  const { text, scan } = deps;
  const HOST_ID = scan.QUESTION_HOST_ID;
  const POLL_MS = 4000;
  const POLL_FOR_MS = 30 * 60 * 1000;
  const KINDS = ["textarea", "editable", "text"];
  const LABEL = "Autofill with HireLoop AI";
  const HAS_TEXT = "This box already has text. Clear it to have HireLoop AI write one.";
  const CSS = `
    *, *::before, *::after { box-sizing: border-box; }
    [hidden] { display: none !important; }
    .b { position: fixed; display: inline-flex; align-items: center; gap: 6px; height: 22px; max-width: none; padding: 0 8px;
      overflow: hidden; white-space: nowrap; border: 1px solid #4b3df5; border-radius: 11px; background: #4b3df5; color: #fff;
      font: 600 12px/1 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; cursor: pointer; transition: max-width .15s; }
    .b.compact { max-width: 22px; padding: 0 5px; }
    .b.compact:hover, .b.compact:focus-visible, .b.compact.open { max-width: var(--room); }
    .b:focus-visible { outline: 2px solid #fff; outline-offset: -4px; box-shadow: 0 0 0 2px #4b3df5; }
    .b:disabled { cursor: progress; opacity: .85; }
    .n { position: fixed; padding: 4px 8px; border: 1px solid #d5d7e0; border-radius: 6px; background: #fff; color: #0e1320;
      font: 12px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; overflow-wrap: anywhere; }
    .n:empty { display: none; }
    .n .gap { margin-top: 2px; color: #92400e; }
    .n .warn { margin-top: 2px; color: #b42318; font-weight: 600; }
  `;

  let active = null;
  const written = new WeakSet();

  function pickWriter(ai) {
    if (!ai || ai.off) return null;
    if (ai.api_key) return "key";
    const can = { local: Boolean(ai.local) && Number(ai.drafts_left) > 0, claude: Boolean(ai.claude) };
    const order = ai.writer === "claude" ? ["claude", "local"] : ["local", "claude"];
    return order.find((w) => can[w]) || null;
  }

  function noWriterNote(ai) {
    if (ai && ai.hosted) {
      return "HireLoop AI has no model connected. Connect Claude or ChatGPT to HireLoop, or add your own API key in AI settings.";
    }
    if (ai && ai.local && !(Number(ai.drafts_left) > 0)) {
      return "No drafts left today. Your own API key in AI settings drafts with no daily limit.";
    }
    return "HireLoop AI has no model running. Turn on Local AI, connect Claude, or add your own API key in AI settings.";
  }

  const BOT_CHECK = new RegExp([
    "\\bcaptcha\\b",
    "\\b(not|aren['’]?t|isn['’]?t) (a |an )?(ro)?bots?\\b",
    "\\b(prove|confirm|verify|show|check)( to us)?( that)? (you|you are|you['’]re|you are a|you['’]re a|a) (real )?(human|person)\\b(?!-)",
    "\\bare you (a |an )?(real )?(human|person|(ro)?bot|ai)\\b",
    "\\bhuman (verification|check)\\b",
    "\\bif you(['’]re| are) (a |an )?((ro)?bot|ai|llm|(large )?language model)\\b",
    "\\b(figure out|find|decode|decrypt|submit|enter) the (correct |hidden )?secret\\b",
    "\\b(decode|decrypt) (this|the following|the above|the text)\\b",
  ].join("|"), "i");

  function botCheck(label) {
    return BOT_CHECK.test(String(label || "").replace(/\s+/g, " "));
  }

  function canWrite(r) {
    return r.status === "question" && !r.coverLetter && r.key !== "cover_letter" && Boolean(r.d && r.d.el) && KINDS.includes(r.d.kind)
      && ![r.d.label, r.d.aria, r.d.placeholder].some(botCheck);
  }

  function draftSize(d) {
    const cap = d.kind === "text" || d.kind === "number" ? 40 : 200;
    const fits = d.maxLength ? Math.floor(d.maxLength / 7) : cap;
    const note = d.kind === "number" ? " (Answer with a number only.)"
      : fits < cap ? ` (Answer in at most ${characters(d.maxLength)}.)` : "";
    return { maxWords: Math.max(20, Math.min(cap, fits)), note };
  }

  const characters = (n) => `${n} character${n === 1 ? "" : "s"}`;

  function boxText(el) {
    const editable = el.isContentEditable || el.getAttribute("contenteditable") === "true";
    return String((editable ? el.textContent : el.value) || "").trim();
  }

  const reason = (err) => String((err && err.message) || err);

  function remove() {
    if (!active) return;
    const state = active;
    active = null;
    state.dead = true;
    state.cleanup.forEach((undo) => undo());
    for (const q of state.items) {
      clearTimeout(q.timer);
      if (q.claudeId) Promise.resolve(state.hooks.cancel(q.claudeId)).catch(() => {});
    }
    state.host.remove();
  }

  function show(doc, results, hooks) {
    remove();
    const win = doc.defaultView;
    const host = doc.createElement("div");
    host.id = HOST_ID;
    host.setAttribute("style", "all: initial; position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483647;");
    const shadow = host.attachShadow({ mode: "closed" });
    const style = doc.createElement("style");
    style.textContent = CSS;
    shadow.appendChild(style);
    const state = { dead: false, host, hooks, items: [], cleanup: [] };
    active = state;
    const writable = (results || []).filter(canWrite);
    if (!writable.length) return shadow;
    doc.documentElement.appendChild(host);

    const make = (tag, cls) => Object.assign(doc.createElement(tag), { className: cls });

    function name(r) {
      const label = text.display(r.d.label || r.d.aria || r.d.placeholder || r.d.name || "") || "Written question";
      return label.length > 120 ? `${label.slice(0, 117)}...` : label;
    }

    function paint(q) {
      const waiting = Boolean(q.claudeId);
      q.btn.disabled = q.busy && !waiting;
      q.btn.classList.toggle("open", waiting);
      q.label.textContent = waiting ? "Stop waiting" : LABEL;
      q.btn.setAttribute("aria-label", `${waiting ? "Stop waiting for HireLoop AI" : LABEL}: ${q.name}`);
    }

    function say(q, line, ...more) {
      const lines = [[line, ""], ...more.filter(Boolean)];
      q.note.replaceChildren(...lines.map(([t, cls]) => Object.assign(doc.createElement("div"), { className: cls, textContent: t })));
      place();
    }

    function done(q) {
      q.busy = false;
      paint(q);
    }

    function deliver(q, res) {
      const answer = String((res && res.answer) || "").trim();
      if (!answer) return say(q, "Your saved experience doesn't answer this question. Write it yourself.");
      const el = q.r.d.el;
      if (!el.isConnected) return say(q, "This box is no longer on the page.");
      const held = new Set([...((res && res.placeholders) || []), ...(answer.match(/\[[^\]\n]{1,80}\]/g) || [])]);
      if (!hooks.fillAnswer(q.r.d, answer)) return say(q, "You typed in this box while HireLoop AI was writing, so your text was kept.");
      written.add(el);
      const limit = el.maxLength;
      say(q, "Written by HireLoop AI. Read it before you submit.",
        limit > 0 && answer.length > limit && [`Shortened to fit this box's ${characters(limit)}.`, "warn"],
        res.missing && res.missing.length && [`To make this answer stronger, add: ${res.missing.join("; ")}. HireLoop AI didn't find this in your experience.`, "gap"],
        held.size && [`Replace ${[...held].join(", ")} with your own details before you submit.`, "warn"]);
    }

    function stop(q) {
      const id = q.claudeId;
      q.claudeId = null;
      clearTimeout(q.timer);
      done(q);
      say(q, "Stopped waiting. Claude won't see this question.");
      Promise.resolve(hooks.cancel(id)).catch(() => {});
    }

    function poll(q, id) {
      q.timer = setTimeout(async () => {
        if (q.claudeId !== id || state.dead) return;
        if (Date.now() - q.started > POLL_FOR_MS) {
          q.claudeId = null;
          done(q);
          say(q, "Stopped waiting after 30 minutes. Press the button again when you're ready.");
          return;
        }
        let res = null;
        try {
          res = await hooks.answers(id);
        } catch (err) {
          say(q, `${reason(err)} Trying again...`);
        }
        if (q.claudeId !== id || state.dead) return;
        const answer = res && res.answers && res.answers.q1;
        if (answer || (res && res.done)) {
          q.claudeId = null;
          done(q);
          if (answer) deliver(q, { answer: String(answer) });
          else say(q, "Claude finished without answering this question.");
          return;
        }
        poll(q, id);
      }, hooks.pollMs || POLL_MS);
    }

    async function press(q) {
      if (state.dead) return;
      if (q.claudeId) return stop(q);
      if (q.busy) return;
      if (boxText(q.r.d.el)) return say(q, HAS_TEXT);
      q.busy = true;
      paint(q);
      say(q, "HireLoop AI is writing...");
      try {
        const ai = await hooks.aiStatus();
        if (state.dead) return;
        const writer = pickWriter(ai);
        if (!writer) return say(q, noWriterNote(ai));
        if (writer === "claude") {
          const { id } = await hooks.askClaude({ questions: [{ id: "q1", r: q.r }] });
          if (state.dead) {
            Promise.resolve(hooks.cancel(id)).catch(() => {});
            return;
          }
          q.claudeId = id;
          q.started = Date.now();
          say(q, 'HireLoop AI is writing... Open Claude and say "Answer my HireLoop questions".');
          paint(q);
          poll(q, id);
          return;
        }
        const res = await hooks.draft(q.r);
        if (!state.dead) deliver(q, res);
      } catch (err) {
        if (!state.dead) say(q, reason(err));
      } finally {
        if (!q.claudeId) done(q);
      }
    }

    function place() {
      if (state.dead) return;
      const view = doc.documentElement;
      for (const q of state.items) {
        const el = q.r.d.el;
        const rect = el.isConnected ? el.getBoundingClientRect() : null;
        const on = Boolean(rect) && rect.width > 0 && rect.height > 0 && scan.visible(el)
          && rect.bottom > 0 && rect.top < win.innerHeight && rect.right > 0 && rect.left < view.clientWidth;
        q.btn.hidden = !on || (Boolean(boxText(el)) && !q.claudeId);
        q.note.hidden = !on;
        if (!on) continue;
        const edgeX = el.clientLeft || 0;
        const edgeY = el.clientTop || 0;
        const bar = el.clientWidth ? Math.max(0, rect.width - el.clientWidth - 2 * edgeX) : 0;
        const line = el.tagName === "INPUT" || rect.height < 40;
        const size = line ? Math.max(8, Math.min(22, rect.height - 2 * edgeY - 4)) : 22;
        const gap = line ? Math.max(0, Math.min(8, (rect.height - 2 * edgeY - size) / 2)) : 8;
        q.btn.style.height = `${size}px`;
        q.btn.style.borderRadius = `${size / 2}px`;
        q.btn.style.top = `${rect.top + edgeY + gap}px`;
        q.btn.style.right = `${Math.max(0, view.clientWidth - rect.right + edgeX + bar + gap)}px`;
        const room = rect.width - 2 * edgeX - bar - 2 * gap;
        q.btn.classList.toggle("compact", room < 260);
        q.btn.style.setProperty("--room", `${room}px`);
        q.note.style.top = `${rect.bottom + 6}px`;
        q.note.style.left = `${Math.max(0, rect.left)}px`;
        q.note.style.width = `${Math.max(rect.width, 220)}px`;
      }
    }

    let frame = 0;
    function later() {
      if (frame || state.dead) return;
      frame = win.requestAnimationFrame(() => {
        frame = 0;
        place();
      });
    }

    function draw() {
      if (state.dead) return;
      for (const r of writable) {
        const q = { r, name: name(r), busy: false, claudeId: null, timer: 0, started: 0 };
        q.btn = make("button", "b");
        q.btn.type = "button";
        q.btn.title = LABEL;
        q.btn.append(Object.assign(make("span", ""), { textContent: "✦", "aria-hidden": "true" }));
        q.btn.firstChild.setAttribute("aria-hidden", "true");
        q.label = make("span", "");
        q.btn.appendChild(q.label);
        q.note = make("div", "n");
        q.note.setAttribute("role", "status");
        q.btn.addEventListener("click", (event) => {
          if ((hooks.trusted || ((ev) => ev.isTrusted))(event)) press(q);
        });
        paint(q);
        shadow.append(q.btn, q.note);
        state.items.push(q);
      }
      const opts = { capture: true, passive: true };
      const on = (target, type) => {
        target.addEventListener(type, later, opts);
        state.cleanup.push(() => target.removeEventListener(type, later, opts));
      };
      ["scroll", "resize", "transitionend", "animationend", "input"].forEach((type) => on(win, type));
      if (win.MutationObserver) {
        const mutations = new win.MutationObserver(later);
        mutations.observe(doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "hidden", "open", "aria-hidden"] });
        state.cleanup.push(() => mutations.disconnect());
      }
      if (win.ResizeObserver) {
        const sizes = new win.ResizeObserver(later);
        for (const q of state.items) sizes.observe(q.r.d.el);
        state.cleanup.push(() => sizes.disconnect());
      }
      state.cleanup.push(() => frame && win.cancelAnimationFrame(frame));
      place();
    }

    Promise.resolve().then(() => hooks.aiStatus()).then(
      (ai) => (ai && ai.off ? !state.dead && remove() : draw()),
      () => draw(),
    );
    return shadow;
  }

  return { show, remove, draftSize, pickWriter, noWriterNote, botCheck, written, HOST_ID };
});
