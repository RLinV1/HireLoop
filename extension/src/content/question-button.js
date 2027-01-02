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
  const MAX_ASKED = 40;
  const KINDS = ["textarea", "editable", "text"];
  const LABEL = "Autofill with HireLoop AI";
  const CLAUDE_URL = "https://claude.ai/new?q=Answer%20my%20HireLoop%20questions";
  const WAITS = 'Waiting for your Claude. In Claude, say "Answer my HireLoop questions".';
  const WAITS_ON = 'To cover your next forms too, say "Keep answering my HireLoop questions".';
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
    .n a { color: #4b3df5; font-weight: 600; text-decoration: underline; }
    .n a:focus-visible { outline: 2px solid #4b3df5; outline-offset: 2px; }
    .n .gap { margin-top: 2px; color: #92400e; }
    .n .warn { margin-top: 2px; color: #b42318; font-weight: 600; }
  `;

  let active = null;
  const written = (globalThis.__jfhWritten = globalThis.__jfhWritten || new WeakSet());

  function pickWriter(ai) {
    if (!ai) return null;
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

  const FOLLOW_UP = /^if (yes|so|no|not|other|applicable|you (answered|selected|chose|responded|said|attended|were|are|have|had|need|require|heard|applied|worked|previously|would))\b/;
  const isFollowUp = (d) => FOLLOW_UP.test(text.norm(d.label || d.aria || d.placeholder || ""));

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
    for (const batch of state.batches) {
      clearTimeout(batch.timer);
      Promise.resolve(state.hooks.cancel(batch.id)).catch(() => {});
    }
    state.batches.clear();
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
    const state = { dead: false, host, hooks, items: [], batches: new Set(), cleanup: [], answerAll: async () => {} };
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
      const waiting = Boolean(q.batch);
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
      setTimeout(() => {
        if (!state.dead && hooks.onSettled && !state.items.some((i) => i.busy || i.batch)) hooks.onSettled();
      }, 0);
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

    function settle(q) {
      q.batch.items.delete(q);
      q.batch = null;
      done(q);
    }

    function end(batch, line) {
      clearTimeout(batch.timer);
      state.batches.delete(batch);
      for (const q of [...batch.items.keys()]) {
        settle(q);
        say(q, line);
      }
    }

    function stop(batch) {
      end(batch, "Stopped waiting. Claude won't see this question.");
      Promise.resolve(hooks.cancel(batch.id)).catch(() => {});
    }

    function poll(batch) {
      batch.timer = setTimeout(async () => {
        if (!state.batches.has(batch)) return;
        if (Date.now() - batch.started > POLL_FOR_MS) {
          return end(batch, "Stopped waiting after 30 minutes. Press the button again when you're ready.");
        }
        let res = null;
        try {
          res = await hooks.answers(batch.id);
        } catch (err) {
          if (state.batches.has(batch)) say([...batch.items.keys()][0], `${reason(err)} Trying again...`);
        }
        if (!state.batches.has(batch)) return;
        for (const [q, id] of [...batch.items]) {
          const answer = res && res.answers && res.answers[id];
          if (!answer) continue;
          settle(q);
          deliver(q, { answer: String(answer) });
        }
        if (!batch.items.size || (res && res.done)) return end(batch, "Claude finished without answering this question.");
        poll(batch);
      }, hooks.pollMs || POLL_MS);
    }

    function start(q) {
      q.busy = true;
      paint(q);
      say(q, "HireLoop AI is writing...");
    }

    async function askClaude(items) {
      items.forEach(start);
      try {
        const ids = new Map(items.map((q, i) => [q, `q${i + 1}`]));
        const { id } = await hooks.askClaude({ questions: items.map((q) => ({ id: ids.get(q), r: q.r })) });
        if (state.dead) {
          Promise.resolve(hooks.cancel(id)).catch(() => {});
          return;
        }
        const batch = { id, items: ids, started: Date.now(), timer: 0 };
        state.batches.add(batch);
        for (const q of items) {
          q.batch = batch;
          say(q, WAITS, [WAITS_ON, ""]);
          q.note.appendChild(Object.assign(doc.createElement("a"), {
            href: CLAUDE_URL, target: "_blank", rel: "noopener noreferrer", textContent: "Open Claude",
          }));
          paint(q);
        }
        poll(batch);
      } catch (err) {
        if (state.dead) return;
        items.forEach(done);
        say(items[0], reason(err));
        items.slice(1).forEach((q) => say(q, ""));
      }
    }

    async function draft(q) {
      start(q);
      try {
        const res = await hooks.draft(q.r);
        if (!state.dead) deliver(q, res);
        return true;
      } catch (err) {
        if (!state.dead) say(q, reason(err));
        return false;
      } finally {
        done(q);
      }
    }

    async function press(q) {
      if (state.dead) return;
      if (q.batch) return stop(q.batch);
      if (q.busy) return;
      if (boxText(q.r.d.el)) return say(q, HAS_TEXT);
      start(q);
      let ai;
      try {
        ai = await hooks.aiStatus();
      } catch (err) {
        done(q);
        if (!state.dead) say(q, reason(err));
        return;
      }
      if (state.dead) return;
      const writer = pickWriter(ai);
      if (!writer) {
        done(q);
        return say(q, noWriterNote(ai));
      }
      await (writer === "claude" ? askClaude([q]) : draft(q));
    }

    state.answerAll = async () => {
      const ai = await state.ready;
      if (state.dead || !ai || !ai.auto) return;
      const waits = (q) => !isFollowUp(q.r.d) && !q.busy && !q.batch && !boxText(q.r.d.el);
      const left = state.items.filter(waits);
      if (!left.length) return;
      const writer = pickWriter(ai);
      if (!writer) {
        if (ai.local) say(left[0], noWriterNote(ai));
        return;
      }
      if (writer === "claude") return askClaude(left.slice(0, MAX_ASKED));
      for (const q of left) {
        if (state.dead) return;
        if (waits(q) && !(await draft(q))) return;
      }
    };

    function holds(box, el) {
      for (let n = el; n; n = n.getRootNode().host) if (box.contains(n)) return true;
      return false;
    }

    function covered(node, el, over) {
      if (!doc.elementsFromPoint) return false;
      const r = node.getBoundingClientRect();
      const outer = (n) => (n.getRootNode().host ? outer(n.getRootNode().host) : n);
      const top = outer(el);
      return [[r.left + 2, r.top + 2], [r.right - 2, r.top + 2], [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 2]].some(([x, y]) => {
        const at = doc.elementsFromPoint(x, y).filter((n) => n !== host);
        if (over && !at.includes(top) && win.getComputedStyle(top).pointerEvents !== "none") return true;
        for (let n = at[0]; n && !holds(n, el); n = n.parentElement) {
          if (["fixed", "sticky"].includes(win.getComputedStyle(n).position)) return true;
        }
        return false;
      });
    }

    function place() {
      if (state.dead) return;
      const view = doc.documentElement;
      for (const q of state.items) {
        const el = q.r.d.el;
        const rect = el.isConnected ? el.getBoundingClientRect() : null;
        const on = Boolean(rect) && rect.width > 0 && rect.height > 0 && scan.visible(el)
          && rect.bottom > 0 && rect.top < win.innerHeight && rect.right > 0 && rect.left < view.clientWidth;
        q.btn.hidden = !on || (Boolean(boxText(el)) && !q.batch);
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
        if (!q.btn.hidden) q.btn.hidden = covered(q.btn, el, true);
        q.note.hidden = Boolean(q.note.textContent) && covered(q.note, el, false);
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
        const q = { r, name: name(r), busy: false, batch: null };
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
      const leaving = (event) => event.persisted || remove();
      win.addEventListener("pagehide", leaving);
      state.cleanup.push(() => win.removeEventListener("pagehide", leaving));
      state.cleanup.push(() => frame && win.cancelAnimationFrame(frame));
      place();
    }

    state.ready = Promise.resolve().then(() => hooks.aiStatus()).catch(() => null).then((ai) => {
      if (state.dead) return null;
      else draw();
      return ai;
    });
    return shadow;
  }

  const answerAll = async () => active && active.answerAll();

  function holdsWritten(results) {
    return (results || []).some((r) => r.d && r.d.el && written.has(r.d.el) && Boolean(boxText(r.d.el)));
  }

  function holdsGaps(results) {
    return (results || []).some((r) => r.d && r.d.el && written.has(r.d.el) && /\[[^\]\n]{1,80}\]/.test(boxText(r.d.el)));
  }

  const LINK = /\bhttps?:|\bwww\.|\b(?!(?:asp|ado|vb|ml|socket)\.(?:net|io)\b)[a-z0-9-]+\.(?:com|org|net|edu|gov|io|ai|app|dev|co|me|ly|gg|gl|link|info|biz|site|online|shop|xyz|top)\b/i;
  const EMAIL = /[^\s@]@[^\s@]/;
  const PHONE = /(?<![\d,.])(?:\+?\d{1,3}[\s.-]*)?\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}(?!\d)/;
  const COPIED_WORDS = 12;

  const wordsOf = (words) => ` ${(String(words || "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).join(" ")} `;

  function copied(el, label, page) {
    const answer = wordsOf(boxText(el));
    const words = answer.trim().split(" ");
    if (words.length < COPIED_WORDS) return false;
    let rest = wordsOf(page);
    if (!("value" in el)) rest = rest.replace(answer, " | ");
    const asked = wordsOf(label);
    if (asked.trim()) rest = rest.split(asked).join(" | ");
    return words.some((_, i) => i + COPIED_WORDS <= words.length && rest.includes(` ${words.slice(i, i + COPIED_WORDS).join(" ")} `));
  }

  function holdsOdd(results, pageText) {
    const drafted = (results || []).filter((r) => r.d && r.d.el && written.has(r.d.el) && boxText(r.d.el));
    if (drafted.some((r) => [LINK, EMAIL, PHONE].some((sign) => sign.test(boxText(r.d.el))))) return true;
    if (!drafted.length) return false;
    const page = pageText();
    return drafted.some((r) => copied(r.d.el, r.d.label, page));
  }

  return { show, remove, answerAll, holdsWritten, holdsGaps, holdsOdd, isFollowUp, draftSize, pickWriter, noWriterNote, botCheck, written, HOST_ID };
});
