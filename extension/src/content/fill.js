// Puts values into a page's fields the way a person's typing would, so the
// page's own scripts (React, Vue, Angular, jQuery) see the change: the
// native value setter, then input, change and blur events. Fills only empty
// fields, never presses a submit button, never touches captchas or
// passwords, and leaves a field blank when the applicant's saved data has no
// answer for it.
(function (root, factory) {
  const req = typeof require === "function";
  const deps = {
    text: req ? require("./text.js") : root.__jfh.text,
    matcher: req ? require("./matcher.js") : root.__jfh.matcher,
    options: req ? require("./options.js") : root.__jfh.options,
    profile: req ? require("./profile.js") : root.__jfh.profile,
    submit: req ? require("./submit.js") : root.__jfh.submit,
    scan: req ? require("./scan.js") : root.__jfh.scan,
  };
  const api = factory(deps);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { fill: api });
})(globalThis, function (deps) {
  "use strict";

  const { text, matcher, options, profile, submit, scan } = deps;

  const STYLE_ID = "jfh-style";
  const TEXT_KINDS = new Set(["text", "email", "tel", "url", "number", "date", "month", "textarea", "editable"]);
  const PICK_KINDS = new Set(["select", "radio", "checkboxes", "buttons"]);
  const LIST_KINDS = new Set(["combobox", "listbox"]);

  function win(el) {
    return el.ownerDocument.defaultView;
  }

  function fire(el, type, Kind = "Event", init = {}) {
    const W = win(el);
    const Ctor = W[Kind] || W.Event;
    el.dispatchEvent(new Ctor(type, { bubbles: true, cancelable: true, composed: true, ...init }));
  }

  function setNativeValue(el, value) {
    const W = win(el);
    const proto =
      el.tagName === "TEXTAREA" ? W.HTMLTextAreaElement.prototype
        : el.tagName === "SELECT" ? W.HTMLSelectElement.prototype
          : W.HTMLInputElement.prototype;
    // The prototype's setter, not the element's own: React replaces the
    // element's, and only a change made underneath it reads as typing.
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
  }

  /** Types `value` into a text box or contenteditable. */
  function setText(el, value) {
    fire(el, "focus", "FocusEvent", { bubbles: false });
    fire(el, "focusin", "FocusEvent");
    if (el.isContentEditable || el.getAttribute("contenteditable") === "true") {
      el.focus();
      const doc = el.ownerDocument;
      const sel = doc.getSelection && doc.getSelection();
      if (sel) {
        const range = doc.createRange();
        range.selectNodeContents(el);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      const done = typeof doc.execCommand === "function" && doc.execCommand("insertText", false, value);
      if (!done) {
        el.textContent = value;
        fire(el, "input", "InputEvent", { inputType: "insertText", data: value });
      }
    } else {
      setNativeValue(el, value);
      fire(el, "input", "InputEvent", { inputType: "insertText", data: value });
      fire(el, "change");
    }
    fire(el, "blur", "FocusEvent", { bubbles: false });
    fire(el, "focusout", "FocusEvent");
  }

  // A real person always presses Submit, Create Account, Next and the like:
  // the helper never clicks a control that sends or moves a form on. Every
  // click it makes goes through safeClick, which refuses such a control and
  // cancels any form submission its click would start anyway.
  const SEND_WORDS = /\b(submit|apply|send|create\s+(an\s+)?account|sign\s*(up|in)|log\s*in|register|next|continue|finish|done|save|review)\b/i;

  function isSubmitControl(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName;
    if (tag === "LABEL") return isSubmitControl(el.control);
    const type = String(el.type || el.getAttribute("type") || "").toLowerCase();
    if (tag === "INPUT") return type === "submit" || type === "image";
    if (tag === "BUTTON" && el.form && type === "submit") return true;
    const role = (el.getAttribute("role") || "").toLowerCase();
    if (/option|radio|checkbox|menuitem|tab|combobox|listbox/.test(role) || el.hasAttribute("aria-haspopup")) return false;
    if (tag === "BUTTON" || tag === "A" || role === "button") {
      const words = [el.textContent, el.getAttribute("aria-label"), el.getAttribute("value"), el.getAttribute("data-automation-id")].filter(Boolean).join(" ");
      return SEND_WORDS.test(words.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[-_]/g, " "));
    }
    return false;
  }

  /** Clicks `el` unless it would send the form; answers whether it clicked. */
  function safeClick(el, pressed = false) {
    if (isSubmitControl(el)) return false;
    const W = win(el);
    const stop = (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    W.addEventListener("submit", stop, true);
    globalThis.__jfhOwnClick = true;
    try {
      if (pressed) fire(el, "click", "MouseEvent", { button: 0, detail: 1, view: W });
      else el.click();
    } finally {
      globalThis.__jfhOwnClick = false;
      W.removeEventListener("submit", stop, true);
    }
    return true;
  }

  function pointerClick(el, pressed = false) {
    if (isSubmitControl(el)) return false;
    // A whole press: Greenhouse's react-select (job-boards.greenhouse.io,
    // 2026-12-10) opens only on the full sequence with the button held and a
    // view, never on a lone mousedown or ArrowDown.
    const view = win(el);
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup"]) {
      const down = type.endsWith("down");
      fire(el, type, type.startsWith("pointer") ? "PointerEvent" : "MouseEvent", { button: 0, buttons: down ? 1 : 0, view, isPrimary: true, pointerType: "mouse" });
    }
    return safeClick(el, pressed);
  }

  function selectOption(select, option) {
    option.selected = true;
    setNativeValue(select, option.value);
    if (select.options[select.selectedIndex] !== option) option.selected = true;
    fire(select, "input");
    fire(select, "change");
    fire(select, "blur", "FocusEvent", { bubbles: false });
  }

  function check(input) {
    if (input.checked) return true;
    safeClick(input);
    if (!input.checked && input.labels && input.labels[0]) safeClick(input.labels[0]);
    return input.checked;
  }

  /** Attaches `file` ({name, type, bytes}) to a file input. */
  function setFile(input, file) {
    const W = win(input);
    if (!W.DataTransfer || !W.File) return false;
    const transfer = new W.DataTransfer();
    transfer.items.add(new W.File([file.bytes], file.name, { type: file.type || "application/pdf" }));
    input.files = transfer.files;
    fire(input, "input");
    fire(input, "change");
    return Boolean(input.files && input.files.length);
  }

  function uploadBox(input) {
    let box = input;
    for (let i = 0; i < 5 && box.parentElement && box.parentElement.querySelectorAll("input[type='file']").length < 2; i++) box = box.parentElement;
    const { host } = box.getRootNode();
    return host && !box.parentElement ? host : box;
  }

  function showsFile(box, name) {
    const whole = new RegExp(`(^|[^\\w.-])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
    const roots = [box, ...[box, ...scan.allElements(box)].map((el) => el.shadowRoot).filter(Boolean)];
    return roots.some((root) => {
      const texts = box.ownerDocument.createTreeWalker(root, 4);
      while (texts.nextNode()) if (whole.test(texts.currentNode.nodeValue)) return true;
      return false;
    });
  }

  function openStep(input) {
    const step = input.closest("fieldset.manualRegisterMethodExtra");
    const button = step && input.ownerDocument.querySelector('a[data-registermethod="file"]');
    if (!button || win(input).getComputedStyle(step).display !== "none") return false;
    const noPicker = (event) => event.preventDefault();
    input.addEventListener("click", noPicker, true);
    try {
      return safeClick(button);
    } finally {
      input.removeEventListener("click", noPicker, true);
    }
  }

  async function attach(input, file, wait, replace = false) {
    const box = uploadBox(input);
    if (!replace && showsFile(box, file.name)) return "kept";
    if (setFile(input, file)) {
      openStep(input);
      return "filled";
    }
    if (!win(input).DataTransfer) return null;
    for (let i = 0; i < 25; i++) {
      await wait(200);
      if (showsFile(box, file.name)) return "filled";
    }
    return null;
  }

  function ensureStyle(doc) {
    if (doc.getElementById(STYLE_ID)) return;
    const style = doc.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      [data-jfh="filled"] { outline: 2px solid #16a34a !important; outline-offset: 2px !important; }
      [data-jfh="review"] { outline: 2px solid #d97706 !important; outline-offset: 2px !important; }
      [data-jfh="needs"] { outline: 2px dashed #dc2626 !important; outline-offset: 2px !important; }
      [data-jfh="question"] { outline: 2px dashed #2563eb !important; outline-offset: 2px !important; }
      [data-jfh-flash] { box-shadow: 0 0 0 4px rgba(37, 99, 235, .45) !important; transition: box-shadow .2s; }
    `;
    (doc.head || doc.documentElement).appendChild(style);
  }

  /** The element to outline for a field: the group's box, or the nearest shown ancestor. */
  function targetOf(d) {
    let el = d.els && d.els.length > 1 ? commonAncestor(d.els) || d.el : d.el;
    const W = win(el);
    for (let i = 0; el && i < 6; i++) {
      const s = W.getComputedStyle(el);
      if (s.display !== "none" && s.visibility !== "hidden" && !(d.kind === "file" && el === d.el)) break;
      el = el.parentElement;
    }
    return el || d.el;
  }

  function commonAncestor(els) {
    let n = els[0].parentElement;
    while (n && !els.every((e) => n.contains(e))) n = n.parentElement;
    return n;
  }

  function mark(d, status) {
    const el = targetOf(d);
    ensureStyle(el.ownerDocument);
    el.setAttribute("data-jfh", status);
    return el;
  }

  function turnGreen(d) {
    if (["needs", "question"].includes(targetOf(d).getAttribute("data-jfh"))) mark(d, "filled");
  }

  function holdsAnswer(d) {
    if (d.kind === "file") return Boolean(d.el.files && d.el.files.length);
    if (d.kind === "select") {
      const shown = d.el.selectedOptions[0] ? d.el.selectedOptions[0].textContent : "";
      return !text.isPlaceholder(shown) && !text.isNoAnswer(shown) && Boolean(d.el.value);
    }
    if (d.kind === "checkbox") return d.el.checked;
    if (d.kind === "radio" || d.kind === "checkboxes") return d.options.some((o) => o.el.checked);
    if (d.kind === "buttons" || LIST_KINDS.has(d.kind)) return scan.filledNow(d);
    return Boolean(String(d.el.value ?? d.el.textContent).trim());
  }

  /** The rows that needed the person and now hold their answer: marked green and counted as already filled. */
  function answered(results) {
    const now = results.filter((r) => ["needs", "question"].includes(r.status) && r.d && r.d.el && r.d.el.isConnected && holdsAnswer(r.d));
    for (const r of now) {
      Object.assign(r, { status: "kept", reason: undefined });
      mark(r.d, "filled");
    }
    return now;
  }

  function watchAnswers(doc, results, turned, { delay = 300, trusted = (e) => e.isTrusted } = {}) {
    let timer = null;
    const look = (event) => {
      if (!trusted(event)) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        const now = answered(results);
        if (now.length) turned(now);
      }, delay);
    };
    const events = ["change", "focusout", "click"];
    events.forEach((name) => doc.addEventListener(name, look, true));
    return () => {
      clearTimeout(timer);
      events.forEach((name) => doc.removeEventListener(name, look, true));
    };
  }

  /**
   * An auto-drafted answer (panel.js, auto-draft): typed into a written
   * question's box only while the box is still empty, so text the applicant
   * typed (or an answer already there) is never replaced. Marked "review" for
   * the applicant to read. Answers whether it went in.
   */
  function fillAnswer(d, value) {
    const el = d && d.el;
    const text = String(value || "").trim();
    if (!el || !el.isConnected || !text) return false;
    const editable = el.isContentEditable || el.getAttribute("contenteditable") === "true";
    if (String((editable ? el.textContent : el.value) || "").trim()) return false;
    if (!editable && (el.type || "").toLowerCase() === "number") {
      // A number box takes the number the answer gives, or nothing.
      const n = /-?\d+(\.\d+)?/.exec(text);
      if (!n) return false;
      setText(el, n[0]);
      mark(d, "review");
      return true;
    }
    setText(el, editable ? text : cutTo(text, el.maxLength));
    mark(d, "review");
    return true;
  }

  /**
   * A drafted answer cut to a box's maxlength: at its last whole sentence
   * that fits, else its last whole word. A script's value skips the
   * maxlength a person's typing would meet, so a longer one could go in
   * whole and be refused or cut mid-word by the site.
   */
  function cutTo(text, max) {
    if (!Number.isInteger(max) || max <= 0 || text.length <= max) return text;
    const ends = (i) => i + 1 >= text.length || /\s/.test(text[i + 1]);
    for (let i = max - 1; i >= max / 2; i--) if (/[.!?]/.test(text[i]) && ends(i)) return text.slice(0, i + 1);
    for (let i = max; i > 0; i--) if (/\s/.test(text[i])) return text.slice(0, i).trim();
    return text.slice(0, max);
  }

  const bare = (value) => String(value ?? "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const boxValue = (el) => String((el.isContentEditable || el.getAttribute("contenteditable") === "true" ? el.textContent : el.value) ?? "").trim();

  function untick(input) {
    if (input.checked) safeClick(input);
    if (input.checked && input.labels && input.labels[0]) safeClick(input.labels[0]);
    tickedHere.delete(input);
    return !input.checked;
  }

  function blank({ d, value, drafted }) {
    const { el } = d;
    if (TEXT_KINDS.has(d.kind) || (d.kind === "combobox" && boxValue(el) && bare(boxValue(el)) === bare(value))) {
      const now = boxValue(el);
      if (!now) return null;
      if (drafted ? submit.typed(el) : bare(now) !== bare(value)) return submit.typed(el) ? null : false;
      setText(el, "");
      return !boxValue(el);
    }
    if (d.kind === "select") {
      const now = el.selectedOptions[0];
      if (!now || bare(now.textContent) !== bare(value)) return null;
      const empty = Array.from(el.options).find((o) => o !== now && !o.disabled && (!o.value || text.isPlaceholder(o.textContent)));
      if (!empty) return false;
      selectOption(el, empty);
      return el.selectedOptions[0] === empty;
    }
    if (d.kind === "checkbox") return el.checked ? untick(el) : null;
    if (d.kind === "checkboxes") {
      const ours = d.options.filter((o) => o.el.checked && (value === "Ticked" || `; ${value}; `.includes(`; ${o.label}; `)));
      return ours.length ? ours.map((o) => untick(o.el)).every(Boolean) : null;
    }
    if (d.kind === "radio") {
      const now = d.options.find((o) => o.el.checked);
      return now && now.label === value ? false : null;
    }
    if (d.kind === "file") {
      const now = el.files && el.files[0];
      if (now && now.name !== value) return null;
      const W = win(el);
      if (!now || !W.DataTransfer) return false;
      el.files = new W.DataTransfer().files;
      fire(el, "input");
      fire(el, "change");
      return !el.files.length && !showsFile(uploadBox(el), value);
    }
    return false;
  }

  function clearFilled(results, written = new WeakSet()) {
    let cleared = 0;
    const left = [];
    for (const r of results) {
      if (!r.d || !r.d.el || !r.d.el.isConnected || r.d.kind === "notice") continue;
      const drafted = written.has(r.d.el);
      if (!drafted && !["filled", "review"].includes(r.status)) continue;
      const out = blank({ d: r.d, value: r.value, drafted });
      if (out === false) left.push(r);
      if (!out) continue;
      cleared += 1;
      written.delete(r.d.el);
      targetOf(r.d).removeAttribute("data-jfh");
      Object.assign(r, {
        value: undefined, ticked: undefined, preset: undefined,
        ...(drafted ? { status: "question", reason: undefined } : r.d.required ? { status: "needs", reason: "You cleared this" } : { status: "unmatched", reason: undefined }),
      });
      if (r.status !== "unmatched") mark(r.d, r.status);
    }
    return { cleared, left };
  }

  function clearMarks(doc) {
    doc.querySelectorAll("[data-jfh]").forEach((n) => n.removeAttribute("data-jfh"));
  }

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function shown(el) {
    if (typeof el.checkVisibility === "function") return el.checkVisibility();
    const W = win(el);
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      if (n.hidden) return false;
      const s = W.getComputedStyle(n);
      if (s.display === "none" || s.visibility === "hidden") return false;
    }
    return true;
  }

  /**
   * Whether an option sits in another field's own box: the nearest wrapper
   * around it that holds a field holds a different one. A list left open by
   * the field before (Greenhouse's phone country list beside Location (City))
   * would otherwise be read as this field's answers (live run, 2026-12-13).
   * A list moved to the end of the page holds no field and still counts.
   */
  function belongsElsewhere(option, el) {
    for (let node = option.parentElement; node && node !== el.ownerDocument.body; node = node.parentElement) {
      if (node.contains(el)) return false;
      if (node.querySelector("input:not([type='hidden']), select, textarea, [role='combobox']")) return true;
    }
    return false;
  }

  const CLAIMS = ["aria-controls", "aria-owns", "aria-activedescendant"];

  function ownToggle(c, el) {
    return Boolean(el.parentElement) && el.parentElement.contains(c) && !c.matches("input:not([type='hidden']), select, textarea, [role='combobox']")
      && !(el.tagName === "BUTTON" && c.hasAttribute("aria-haspopup"));
  }

  function claimedByOther(option, el) {
    const doc = el.ownerDocument;
    const list = option.closest("[role='listbox']");
    return Array.from(doc.querySelectorAll(CLAIMS.map((a) => `[${a}]`).join(", "))).some((c) => c !== el && !c.contains(el) && !el.contains(c) && !c.contains(option) && !ownToggle(c, el)
      && CLAIMS.flatMap((a) => (c.getAttribute(a) || "").split(/\s+/)).filter(Boolean).map((id) => doc.getElementById(id))
        .some((n) => n && (n === option || n === list || Boolean(list && list.contains(n)))));
  }

  function inOwnBox(option, el) {
    let box = el.parentElement;
    while (box && !box.contains(option)) box = box.parentElement;
    return Boolean(box) && !Array.from(box.querySelectorAll("input:not([type='hidden']), select, textarea, [role='combobox'], [aria-haspopup='listbox']")).some((c) => c !== el && !ownToggle(c, el));
  }

  /** The options a combobox or listbox button opened, nearest list first. */
  function openOptions(el, ctx = {}) {
    const doc = el.ownerDocument;
    const own = scan.shadowList(el);
    if (own) return Array.from(own.querySelectorAll("[role='option']"));
    const ids = `${el.getAttribute("aria-controls") || ""} ${el.getAttribute("aria-owns") || ""}`.split(/\s+/).filter(Boolean);
    for (const id of ids) {
      const list = doc.getElementById(id);
      if (list) {
        const found = Array.from(list.querySelectorAll("[role='option']")).filter(shown);
        if (found.length) return found;
      }
    }
    for (let root = el.getRootNode(); root.host; root = root.host.getRootNode()) {
      const list = ids.map((id) => root.getElementById(id)).find(Boolean);
      if (list) return scan.allElements(list).filter((n) => n.getAttribute("role") === "option" && shown(n));
    }
    const otherOpen = Array.from(doc.querySelectorAll("[role='combobox'][aria-expanded='true'], [aria-haspopup='listbox'][aria-expanded='true']")).some((n) => n !== el && shown(n) && !n.contains(el) && !ownToggle(n, el));
    if (el.getAttribute("aria-expanded") === "false" && otherOpen) return [];
    const unsure = ctx.lists && ctx.lists.slow && (otherOpen || el.getAttribute("aria-expanded") !== "true");
    const found = Array.from(doc.querySelectorAll("[role='option']")).filter((o) => shown(o) && !o.closest("#jfh-panel-host") && !belongsElsewhere(o, el) && !claimedByOther(o, el) && (!unsure || inOwnBox(o, el)));
    if (found.length || !el.classList || !el.classList.contains("location-input")) return found;
    // Lever's location suggestions are plain divs beside the box.
    const near = el.closest(".application-question, .application-field, li, form") || doc;
    return Array.from(near.querySelectorAll(".dropdown-location")).filter(shown);
  }

  function optionText(o) {
    return text.cleanLabel(o.getAttribute("aria-label") || o.innerText || o.textContent || (o.getRootNode().host ? o.getRootNode().host.textContent : ""));
  }

  function typeInto(el, value) {
    setNativeValue(el, value);
    fire(el, "input", "InputEvent", { inputType: "insertText", data: value });
    // Lever searches its locations on a key press, not on the input event.
    if (value && el.classList && el.classList.contains("location-input")) {
      const key = value.slice(-1);
      fire(el, "keydown", "KeyboardEvent", { key, code: "Key" + key.toUpperCase() });
      fire(el, "keyup", "KeyboardEvent", { key, code: "Key" + key.toUpperCase() });
    }
  }

  function changedSince(before, textOf) {
    const stale = new Set(before);
    const was = before.map(textOf).join("|");
    return (found) => found.length > 0 && (found.some((o) => !stale.has(o)) || found.map(textOf).join("|") !== was);
  }

  async function waitForOptions(el, ctx, tries = 6, ready = (found) => found.length > 0) {
    let found = [];
    for (let n = 0; n < tries && !ready(found); n++) {
      await (ctx.wait || wait)(n ? 250 : 150);
      found = openOptions(el, ctx);
    }
    return found;
  }

  /** What to type to search a list for `value`: the whole of it, then for a place its city alone. */
  function searchesFor(key, value, facts) {
    // A state saved as its code ("NC") is searched by its name too: a list
    // that filters as you type finds nothing for "NC" (persona run, 2026-12-10).
    const name = key === "state" && options.STATES[String(value).toLowerCase()];
    if (name) return [name.replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\bOf\b/, "of"), value];
    // A searchable country code list matches the country's name, often not
    // "+44" (#304): the name first, then the code.
    if (key === "phone_country" && facts.phone_country_name) return [facts.phone_country_name, value];
    const out = [key === "postal_code" ? value.replace(/^(\d{5})-\d{4}$/, "$1") : key === "county" ? value.replace(/ county$/i, "") : value];
    if ((key === "location" || key === "city") && value.includes(",")) {
      const city = value.split(",")[0].trim();
      if (city.length >= 3) out.push(city);
    }
    if (key === "school") {
      const short = value.replace(/^the\s+/i, "").replace(/\s+university$/i, "");
      if (short !== value && short.length >= 3) out.push(short);
    }
    if ((key === "location" || key === "city") && options.inNewYorkCity(value, facts)) out.push("New York City", "New York");
    else if (key === "location" && options.nearNewYorkCity(value, facts)) out.push("New York");
    return out;
  }

  const nearReason = (key, value) => `Closest option to your saved answer (${display(key, value)}); check it`;

  function closeList(el) {
    if (el.getAttribute("aria-expanded") !== "false") fire(el, "keydown", "KeyboardEvent", { key: "Escape", code: "Escape" });
  }

  async function pickFromList(d, key, value, ctx) {
    const el = d.el;
    const facts = ctx.facts || {};
    const searchable = d.kind === "combobox" && el.tagName === "INPUT";
    const typed = searchable && !profile.CHOICE_KEYS.has(key) && key !== "degree" && !/^graduation|_(year|month)$/.test(key) && typeof value === "string" ? value : "";
    const close = () => closeList(el);
    const pick = async (found, near = false) => {
      const index = ctx.exact ? (near ? -1 : found.findIndex((o) => sameWords(optionText(o), value)))
        : options[near ? "closest" : "choose"](key, value, found.map((o) => ({ label: optionText(o) })), facts);
      if (index < 0) return null;
      const label = optionText(found[index]);
      if (!pointerClick(found[index])) return null;
      await (ctx.wait || wait)(100);
      return near ? { status: "review", value: label, reason: nearReason(key, value) } : { status: "filled", value: label };
    };
    const prior = el.ownerDocument.activeElement;
    el.focus && el.focus();

    if (typed) {
      // A search box: type, pick the option that says the saved answer.
      let sawOptions = false;
      let nearSearch = null;
      // A list the field before left open (Greenhouse's phone country beside
      // Location (City), live 2026-12-13) keeps the focus, and this box's
      // search never runs: close it and move on, as a person tabs away.
      const doc = el.ownerDocument;
      const before = prior;
      if (before && before !== el && before !== doc.body && before.blur) {
        closeList(before);
        before.blur();
        fire(before, "focusout", "FocusEvent");
        await (ctx.wait || wait)(100);
      }
      el.focus && el.focus();
      // Greenhouse's react-select searches its server only once the list is
      // open, so press it first, as a person would click into it.
      if (d.kind === "combobox") pointerClick(el);
      const answer = () => {
        const changed = changedSince(openOptions(el, ctx), optionText);
        return (found) => changed(found) || options.choose(key, value, found.map((o) => ({ label: optionText(o) })), facts) >= 0;
      };
      for (const search of searchesFor(key, typed, facts)) {
        const ready = answer();
        typeInto(el, search);
        // A list that searches the hiring system's server (Greenhouse's schools
        // and disciplines) takes a second or two to answer.
        const found = await waitForOptions(el, ctx, 14, ready);
        sawOptions = sawOptions || found.length > 0;
        const done = found.length ? await pick(found) : null;
        if (done && key === "city" && search !== typed && el.classList.contains("cx-select-input")) return { ...done, status: "review", reason: `The list has no clear match for ${typed}; check it` };
        if (done) return done;
        const index = options.closest(key, value, found.map((o) => ({ label: optionText(o) })), facts);
        if (nearSearch === null && index >= 0 && !options.isOther(optionText(found[index]))) nearSearch = search;
      }
      if (ctx.exact) {
        typeInto(el, "");
        close();
        return { status: "needs" };
      }
      // No option to pick. Some boxes keep free text; others (react-select)
      // drop it when they lose focus. Leave the words only where they stay.
      typeInto(el, typed);
      close();
      fire(el, "blur", "FocusEvent", { bubbles: false });
      fire(el, "focusout", "FocusEvent");
      await (ctx.wait || wait)(150);
      const keepsWords = el.value === typed;
      const source = key === "how_heard" || key === "how_heard_detail";
      if (keepsWords && !source) {
        return { status: "review", value: typed, reason: sawOptions ? "Typed in; no suggestion matched, so check it" : "Typed in; check the suggestion list" };
      }
      if (el.value) typeInto(el, "");
      if (sawOptions || source) {
        el.focus && el.focus();
        if (d.kind === "combobox") pointerClick(el);
        const ready = nearSearch ? answer() : undefined;
        typeInto(el, nearSearch || "");
        const near = await pick(await waitForOptions(el, ctx, 14, ready), true);
        if (near) return near;
        if (el.value) typeInto(el, "");
        if (keepsWords) typeInto(el, typed);
        close();
        if (keepsWords) return { status: "review", value: typed, reason: "Typed in; check the suggestion list" };
      }
      return { status: "needs", reason: `No option clearly matches your saved answer (${display(key, value)}); pick it yourself` };
    }

    if (d.kind === "listbox") {
      if (!pointerClick(el)) return { status: "needs", reason: "Its list opens with a button that could send the form; pick it yourself" };
    } else {
      fire(el, "mousedown", "MouseEvent");
      fire(el, "keydown", "KeyboardEvent", { key: "ArrowDown", code: "ArrowDown" });
    }
    const drawnAtOnce = d.kind === "combobox" && el.classList.contains("select__input");
    let found = await waitForOptions(el, ctx, drawnAtOnce ? 1 : 6);
    if (!found.length && drawnAtOnce && el.getAttribute("aria-expanded") !== "false") found = await waitForOptions(el, ctx);
    const closed = d.kind === "listbox" && el.getAttribute("aria-expanded") === "false";
    const pressed = !found.length && (d.kind === "combobox" || closed) && pointerClick(el, closed);
    if (pressed) found = await waitForOptions(el, ctx);
    if (!found.length && d.kind === "listbox" && !(ctx.lists && ctx.lists.slow)) found = await waitForOptions(el, ctx, 12);
    if (!found.length) {
      if (ctx.lists) ctx.lists.slow = true;
      close();
      return { status: "needs", reason: "Couldn't open its list; pick it yourself" };
    }
    const done = (await pick(found)) || (await pick(found, true));
    if (!done) close();
    if (pressed && ctx.lists && !el.hasAttribute("aria-expanded")) {
      await (ctx.wait || wait)(1600);
      if (openOptions(el).length) {
        ctx.lists.slow = true;
        close();
      }
    }
    if (done) return done;
    return { status: "needs", reason: noMatch(key, value) };
  }

  function noMatch(key, value) {
    const declined = value === "declined" || (Array.isArray(value) && value[0] === "declined");
    return declined ? "This list has no way to decline: pick an answer yourself" : `No option clearly matches your saved answer (${display(key, value)})`;
  }

  function display(key, value) {
    if (Array.isArray(value)) return value.join(", ");
    return String(value).replace(/_/g, " ");
  }

  const AGE_ASKED = /\b(age|older|years old|18 or over)\b|\b(over|at least) 18( years)?$/;
  const WITH_PAPERS = /\b(working papers|work(ing)? permit)\b/i;
  const NEGATION = /\b(not|n't|no|never|don t|do not|won t|will not)\b/;

  // Cover letters. A saved letter (GET /autofill/cover-letter) goes into a
  // cover letter text box as text, or onto a file field as a file. The service
  // worker serves one format at a time; the file tries each until one works.
  const LETTER_FORMATS = ["pdf", "docx", "txt"];
  const LETTER_FILE_TYPES = {
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    txt: "text/plain",
  };

  /** Which letter it is and why it was picked, for the panel. */
  function describeLetter(letter, match) {
    const how = match === "job" ? "job-specific" : match === "default" ? "your default letter" : "your latest letter";
    return `${letter.name || "Cover letter"} (${how})`;
  }

  /**
   * The letter's file for a file field, PDF first, then Word, then plain
   * text. `ask` sends one message to the service worker and answers its reply
   * ({ok, data: {name, type, base64}}); `decode` turns base64 into bytes.
   */
  async function letterFile(letter, ask, decode) {
    for (const format of LETTER_FORMATS) {
      const reply = await ask({ type: "coverLetterFile", id: letter.id, format });
      if (reply && reply.ok && reply.data) {
        const name = String(letter.name || "Cover letter").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim() || "Cover letter";
        return { name: `${name}.${format}`, type: reply.data.type || LETTER_FILE_TYPES[format], bytes: decode(reply.data.base64) };
      }
      // A sign-in or network problem will not get better with another format.
      if (reply && reply.status !== 404 && reply.status !== 501 && reply.status !== 400 && reply.status !== 415) break;
    }
    return null;
  }

  /**
   * Puts a found letter ({letter, match}) into one cover letter field.
   * Answers a result for the panel, or null when the field is left alone.
   */
  function typedIn(d) {
    const now = String(d.el.value ?? d.el.textContent).trim();
    return /^\+\d{0,3}$/.test(now) ? "" : now;
  }

  function pickedSince(d, ctx) {
    if (d.kind === "buttons" || LIST_KINDS.has(d.kind)) return scan.filledNow(d);
    if (d.kind === "select") {
      const was = ctx.was && ctx.was.get(d.el);
      return Boolean(d.el.value && (was && d.el.contains(was) ? d.el.selectedOptions[0] !== was : d.el.selectedIndex > 0));
    }
    if (d.kind === "checkbox") return d.el.checked;
    return (d.kind === "radio" || d.kind === "checkboxes") && d.options.some((o) => o.el.checked);
  }

  async function applyLetter(d, key, found, ctx) {
    const { letter, match } = found;
    const label = describeLetter(letter, match);
    if (key === "cover_letter") {
      if (!letter.text) return { status: "needs", reason: "Your saved letter has no text; type it yourself" };
      if (typedIn(d)) return { status: "kept" };
      setText(d.el, letter.text);
      return { status: "review", value: label, reason: "Read the letter through before you submit", letter: { id: letter.id, match } };
    }
    const file = ctx.getCoverLetterFile ? await ctx.getCoverLetterFile(letter) : null;
    if (!file) return { status: "needs", reason: "Couldn't get the letter's file; attach it yourself" };
    const took = await attach(d.el, file, ctx.wait || wait);
    return took
      ? { status: took, value: file.name, reason: label, letter: { id: letter.id, match } }
      : { status: "needs", reason: "This page wouldn't take the file; attach it yourself" };
  }

  const US_WORK_KEYS = new Set(["work_authorized_us", "needs_sponsorship", "us_work_unsponsored", "work_authorization_status"]);

  /** Fills one field. Answers what happened, for the review panel. */
  const BLANK_REASONS = {
    "other-person": "About someone else: fill it in yourself",
    repeat: "Another job or school: fill it in yourself",
    preference: "Not in your saved data",
  };

  /**
   * A question with no saved answer. One the applicant answered since an
   * earlier look is theirs; one that already held an answer at first sight is
   * `preset`, maybe the page's own default, so nothing is submitted for them
   * (main.js).
   */
  const seenBlank = (globalThis.__jfhSeenBlank = globalThis.__jfhSeenBlank || new WeakSet());
  function heldAnswer(d) {
    return seenBlank.has(d.el) ? { status: "kept" } : { status: "kept", preset: true };
  }

  const LIST_ANSWERS = new Set(["select", "radio", "buttons", "checkboxes", "combobox", "listbox"]);

  async function agreeInList(d, m, facts, ctx) {
    if (d.filled) return d.required ? heldAnswer(d) : { status: "kept" };
    if (ctx.tickAgreements !== false && submit.agreementQuestion(submit.labelOf(d))) {
      const r = await fillOne(d, { ...m, key: "agreement" }, { ...facts, agreement: "yes" }, ctx);
      if (r.status === "filled") return { ...r, status: "review", reason: "Agreed for you: change it if you don't agree" };
    }
    return { status: "needs", soft: true, reason: "A consent or attestation: answer it yourself if it's true" };
  }

  async function answerTexts(d, m, facts, ctx) {
    const boxes = d.kind === "checkbox" ? [d.el] : d.options.map((o) => o.el);
    const box = d.kind === "checkbox" || (d.kind === "checkboxes" && boxes.length === 1) ? boxes[0] : null;
    const label = [submit.labelOf(d), ...(d.kind === "checkboxes" ? d.options.map((o) => o.label) : [])].join(" ").trim();
    const says = submit.textsAnswer(label, box, facts.text_messages);
    if (!says) return null;
    if (says === "leave") return fillOne(d, { ...m, via: "texts" }, facts, { ...ctx, tickAgreements: false });
    if (!box) {
      const r = await fillOne(d, { key: "text_messages", via: "saved" }, facts, ctx);
      return r.status === "needs" ? { ...r, soft: true } : r;
    }
    if (says === "yes") return fillOne(d, { key: "consent", via: "saved" }, facts, ctx);
    if (box.checked) return submit.typed(box) ? { status: "kept" } : { status: "needs", reason: "This box is ticked, but you saved No to text messages: untick it if you don't want them" };
    return d.required
      ? { status: "needs", reason: "You saved No to text messages, but this box is required: tick it yourself if you agree" }
      : { status: "filled", value: "Left unchecked" };
  }

  function asksTerms(d) {
    return d.kind === "checkbox" ? submit.bare(submit.labelOf(d)) && submit.asksTerms(d.section) : LIST_ANSWERS.has(d.kind) && submit.asksTerms(submit.labelOf(d));
  }

  const WORKED_HERE = [
    /^((have|did|were|are) you|(are|do) your?\b.{0,80} or have you)\b.*\b(ever|previously|previous|formerly|former|past|before)\b.*\b((work(ed)?|employed|interned|hired)( as an? \w+| or \w+| (full|part) time)? (for|at|by)|(employed|interned) with|(employee|contractor|intern) (of|at|for|with)|held an? (position|role|job) (at|with)|worked here)\b/,
    /^(have|did|were) you\b.*\b(work(ed)?|employed|interned) (for|at|by|with|here)\b.*\b(previously|before|in the past)$/,
    /^have you been employed by\b/,
    /^(have|did) you\b.*\bworked with us( before| previously| in the past)?$/,
    /^(are|were) you (an? )?((current|present) or )?(former|previous|past)( or (current|present))? (\w+ ){0,5}(employee|contractor|intern)\b/,
  ];
  const HAD_STAFF_ID = /^have you\b.*\b(ever|previously|before)\b.*\b(issued|assigned|given)\b.*\b(employee|associate|contractor|worker|staff) (id|identification|number|badge)\b/;
  const ANY_EMPLOYER = /\b(for|at|by|of|with) (an?|any(?! (time|of (our|its))\b)|the (us|u s|united states|federal|government))\b|\bgovernment\b|\bcompetitors?\b|\bterminated\b|\bdischarged\b|\bfederal\b|\bmilitary\b|\bat (least|heights?|nights?|sea)\b|\b(relatives?|spouse|family members?|applied|interviewed)\b/;
  const NAMED_ENTITY = /\b(for|at|by|of|with) an? (?=[A-Z])((?:[\w&.'\u2019-]+ ){1,4}(?:entity|affiliate|subsidiary)\b)/g;
  const companyWords = (name) => text.words(name || "").replace(/ (inc|llc|corp|ltd|co)$/, "");
  const says = (asked, name) => Boolean(name) && ` ${asked} `.includes(` ${name} `);

  function asksWorkedHere(label, employers = [], known = false) {
    const asked = text.words(String(label).replace(NAMED_ENTITY, "$1 $2")).replace(/^(\d+ )+/, "");
    return (known || ([...WORKED_HERE, HAD_STAFF_ID].some((said) => said.test(asked)) && !ANY_EMPLOYER.test(asked)))
      && !employers.some((name) => says(asked, companyWords(name)));
  }

  const APPLIED_HERE = /^have you (?:(?:ever|previously|already|before) )*applied (?:(?:to|with|at)|for (?:an? |any )?(?:\w+ )?(?:position|job|role|internship|employment|work)) /;
  const MORE_THAN_APPLIED = /\b(interview\w*|worked|employed|another|other|competitors?)\b/;
  const THIS_COMPANY = /\b(us|here|our (company|organi[sz]ation|firm|team)|this (company|organi[sz]ation|firm|employer))\b/;

  function asksAppliedHere(label, company) {
    const asked = text.words(label).replace(/^(\d+ )+/, "");
    return Boolean(company) && APPLIED_HERE.test(asked) && !MORE_THAN_APPLIED.test(asked) && (says(asked, company) || THIS_COMPANY.test(asked));
  }

  const tickedHere = (globalThis.__jfhTicked = globalThis.__jfhTicked || new WeakSet());

  function ownLinkRefused(d, facts) {
    if (!["text", "url"].includes(d.kind) || !d.filled || !d.el.closest("[aria-invalid='true'], .input-row--invalid")) return null;
    const plain = (link) => String(link).trim().replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "").toLowerCase();
    if (/^https?:\/\/(?!linkedin\.com\/)/i.test(d.el.value.trim())) return null;
    return Object.keys(facts).filter((key) => /_url$/.test(key)).map((key) => facts[key]).find((link) => /^https?:/i.test(link) && plain(link) === plain(d.el.value)) || null;
  }

  const uploadName = (asked) => text.brief(asked.replace(/([a-z])(?=[A-Z][a-z])/g, "$1 ").replace(/\s*\b(upload|attach|choose|select) (a )?files?\s*(or)?\s*drag\b.*$/i, ""), 120);
  const UNNAMED_FILE = /\b(drop|drag|upload|attach|add|browse|choose|select|attachments?|files?|documents?|additional|other|supporting|optional|misc|miscellaneous|here|your|an?|and|or)\b/g;

  const ENTRY_KEYS = new Set([
    "current_company", "current_title", "job_start_year", "job_start_month", "school", "degree", "field_of_study", "gpa",
    "graduation", "graduation_year", "graduation_month", "school_start_year", "school_start_month",
  ]);
  const ADDRESS_LISTS = new Set(["country", "state", "city", "county", "postal_code"]);

  function sameAnswer(key, a, b) {
    if (key === "phone") {
      const [x, y] = [a, b].map((v) => String(v).replace(/\D/g, "").slice(-10));
      return x === y;
    }
    const plain = (v) => String(v).toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/[^\p{L}\p{N}]+/gu, "");
    return plain(a) === plain(b);
  }

  function siteAnswer(d, key, facts, ctx) {
    const boxes = d.options && d.options.length && d.kind === "radio" ? d.options.map((o) => o.el) : [d.el];
    if (ctx.overwrite === false || !d.filled || ENTRY_KEYS.has(key) || boxes.some((el) => submit.typed(el)) || (ctx.abroad && US_WORK_KEYS.has(key))) return "";
    const value = options.factFor(key, facts);
    if (value == null || value === "" || Array.isArray(value)) return "";
    if (TEXT_KINDS.has(d.kind)) {
      const own = options.textFor(key, facts, d);
      const now = String(d.el.value ?? d.el.textContent).trim();
      if (!own || !now || (d.kind === "number" && !/^-?\d+(\.\d+)?$/.test(own))) return "";
      const recased = own !== now && key !== "email" && !/_url$/.test(key) && own.toLowerCase() === now.toLowerCase();
      return sameAnswer(key, own, now) && !recased ? "" : now;
    }
    if (d.kind === "combobox" && d.el.classList.contains("cx-select-input") && ADDRESS_LISTS.has(key)) {
      const now = d.el.value.trim();
      return now && options.choose(key, value, [{ label: now }], facts) < 0 ? now : "";
    }
    if (d.kind !== "select" && d.kind !== "radio") return "";
    const all = d.kind === "select" ? Array.from(d.el.options).map((o) => ({ label: text.cleanLabel(o.textContent || ""), el: o })) : d.options;
    const now = all.find((o) => (d.kind === "select" ? o.el === d.el.selectedOptions[0] : o.el.checked));
    const own = all[options.choose(key, value, all, facts)];
    return now && own && own.label !== now.label ? now.label : "";
  }

  const COMPANY_LISTS = new Set(["relatives_at", "referred_at"]);

  function screenerAnswer(key, facts, label) {
    const saved = (facts.screeners || {})[key];
    if (saved == null) return null;
    if (key === "criminal_record") return saved === "no" ? "no" : null;
    if (!Array.isArray(saved)) return saved;
    if (!saved.length) return "no";
    const asked = ` ${text.words(label)} `;
    return !COMPANY_LISTS.has(key) || saved.some((name) => text.words(name) && asked.includes(` ${text.words(name)} `)) ? "yes" : null;
  }

  async function fillScreener(d, m, facts, ctx) {
    const said = screenerAnswer(m.key, facts, d.label || d.aria);
    if (!said) return fillOne(d, { key: null, via: "none" }, facts, ctx);
    const r = await fillOne(d, { ...m, via: "saved" }, { ...facts, [m.key]: said }, ctx);
    return said === "yes" && r.status === "filled" ? { ...r, status: "review", reason: "From your saved Yes: check that it fits this question" } : r;
  }

  async function fillWider(d, m, facts, ctx) {
    const saved = (facts.screeners || {})[m.key];
    if (saved !== "no" && !(Array.isArray(saved) && !saved.length)) return fillOne(d, { key: null, via: "none" }, facts, ctx);
    const r = await fillOne(d, { ...m, via: "saved" }, { ...facts, [m.key]: "no" }, ctx);
    return r.status === "filled" ? { ...r, status: "review", reason: "From your saved No: this asks a little more than your answer covers, so check it" } : r;
  }

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  async function fillPicker(d, value, ctx) {
    const [iso, year, month, day] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value)) || [];
    if (!iso) return { status: "needs", reason: "This box needs a full date; pick it yourself" };
    for (const words of [`${day} ${MONTHS[month - 1]} ${year}`, `${month}/${day}/${year}`]) {
      d.el.focus();
      pointerClick(d.el);
      setNativeValue(d.el, words);
      fire(d.el, "input", "InputEvent", { inputType: "insertText", data: words });
      await (ctx.wait || wait)(300);
      const cell = Array.from(d.el.ownerDocument.querySelectorAll(`[role='gridcell'][title='${iso}']`)).find(shown);
      if (!cell) continue;
      pointerClick(cell.firstElementChild || cell);
      await (ctx.wait || wait)(300);
      d.el.blur();
      if (d.el.value) return { status: "filled", value: d.el.value };
    }
    setNativeValue(d.el, "");
    fire(d.el, "input", "InputEvent", { inputType: "deleteContentBackward" });
    d.el.blur();
    return { status: "needs", reason: "This date box wouldn't keep the date; pick it yourself" };
  }

  async function fillOne(d, m, facts, ctx) {
    const key = m.key;
    if (m.via === "screener") return fillScreener(d, m, facts, ctx);
    if (m.via === "screener-no") return fillWider(d, m, facts, ctx);
    if (facts.text_messages && m.via !== "texts" && m.via !== "saved" && (key === null || key === "consent") && (d.kind === "checkbox" || LIST_ANSWERS.has(d.kind))) {
      const texts = await answerTexts(d, m, facts, ctx);
      if (texts) return texts;
    }
    const link = ownLinkRefused(d, facts);
    if (link) {
      setText(d.el, link);
      return { status: "review", value: link, reason: "Wrote your link in full, as this site asks for" };
    }
    if (key === "work_location") {
      const location = facts.work_location || facts.location;
      const { city, state, country } = profile.splitLocation(location);
      const r = await fillOne(d, { ...m, key: "location" }, { ...facts, location, city, state, country }, ctx);
      return r.status === "filled" && !facts.work_location
        ? { ...r, status: "review", reason: "Your home location, as you saved no work location: check it" }
        : r;
    }
    if (!d.filled) seenBlank.add(d.el);
    if (key === "resume") {
      if (d.filled) return openStep(d.el) ? { status: "filled", value: d.el.files[0].name } : { status: "kept" };
      const file = ctx.getResume ? await ctx.getResume() : null;
      if (!file) return { status: "needs", reason: "No resume on your profile to attach" };
      if (file.error) return { status: "needs", reason: `Couldn't get your resume from HireLoop (${file.error}); attach it yourself` };
      const took = await attach(d.el, file, ctx.wait || wait);
      return took
        ? { status: took, value: file.name }
        : { status: "needs", reason: "This page wouldn't take the file; attach it yourself" };
    }
    if (key === "cover_letter_file" || key === "cover_letter") {
      if (d.filled) return { status: "kept" };
      const found = ctx.getCoverLetter ? await ctx.getCoverLetter() : null;
      if (found && found.letter) return applyLetter(d, key, found, ctx);
      if (key === "cover_letter_file") {
        return { status: "needs", soft: true, coverLetter: true, reason: ctx.getCoverLetter ? "No cover letter saved for this job: write one from the panel, or attach your own" : "Attach a cover letter yourself" };
      }
      return { status: "question", coverLetter: true, reason: "Written question: draft an answer and review it" };
    }
    if (key === "consent") {
      // Terms boxes are always ticked: the site's terms, privacy policy or data
      // processing only, never a fact about the applicant.
      if (LIST_ANSWERS.has(d.kind) && !(d.kind === "checkboxes" && d.options.length === 1)) return agreeInList(d, m, facts, ctx);
      const box = d.kind === "checkboxes" ? d.options[0].el : d.el;
      const label = d.kind === "checkboxes" ? `${submit.labelOf(d)} ${d.options[0].label}`.trim() : submit.labelOf(d);
      const ours = { status: "review", value: "Ticked", ticked: label.slice(0, submit.MAX_LABEL), reason: "Ticked for you: it agrees to something this site asks for. Untick it if you don't agree" };
      if (tickedHere.has(box)) return box.checked ? ours : { status: "needs", reason: "You unticked this box, so HireLoop left it" };
      if (d.filled && d.required) return heldAnswer(d);
      if (m.via === "saved" || (ctx.tickAgreements !== false && submit.agreementBox(label, box, d.required, d.section))) {
        if (d.filled) return { status: "kept" };
        if (!check(box)) return { status: "needs", reason: "This box wouldn't take a click; tick it yourself" };
        tickedHere.add(box);
        return ours;
      }
      return { status: "needs", soft: true, reason: "A consent or attestation: tick it yourself if it's true" };
    }
    if (key === "question") {
      return d.filled ? { status: "kept" } : { status: "question", reason: "Written question: draft an answer and review it" };
    }
    if (key === null && d.kind === "file" && m.via !== "site-autofill") {
      if (d.filled) return { status: "kept" };
      const asked = (d.near || d.label || "").trim();
      if (!d.required && !text.words(asked).replace(UNNAMED_FILE, "").trim()) return { status: "never" };
      return { status: "needs", reason: `Not your resume: attach this document yourself (${uploadName(asked) || "upload"})` };
    }
    if (key === null && m.via !== "other-person" && asksTerms(d)) return fillOne(d, { key: "consent", via: "rule" }, facts, ctx);
    if (key === null) {
      if (d.filled && d.required) return heldAnswer(d);
      if (!d.filled && facts.never_worked_here != null && m.via !== "other-person" && LIST_ANSWERS.has(d.kind) && asksWorkedHere(d.label, facts.past_employers, m.via === "previous-worker")) {
        const r = facts.never_worked_here ? await fillOne(d, { ...m, key: "worked_here" }, { ...facts, worked_here: "no" }, ctx) : {};
        if (r.status === "filled") return { ...r, key: "worked_here", status: "review", reason: "Answered No, as set in HireLoop: change it if you have worked here" };
        return { key: "worked_here", status: "needs", reason: r.reason || "Needs your input: answer it here, or set your answer in HireLoop" };
      }
      const company = companyWords(facts.form_company);
      if (!d.filled && facts.never_worked_here && facts.applied_companies && m.via !== "other-person" && LIST_ANSWERS.has(d.kind) && asksAppliedHere(d.label, company)) {
        if (facts.applied_companies.map(companyWords).some((name) => says(company, name) || says(name, company))) {
          return { key: "applied_here", status: "needs", reason: "Your tracker has an application to this company: answer it yourself" };
        }
        const r = await fillOne(d, { ...m, key: "applied_here" }, { ...facts, applied_here: "no" }, ctx);
        if (r.status === "filled") return { ...r, key: "applied_here", status: "review", reason: "Answered No: your tracker has no application to this company. Change it if you applied elsewhere" };
        return { ...r, key: "applied_here" };
      }
      return d.required ? { status: "needs", reason: BLANK_REASONS[m.via] || "Required, and not in your saved data" } : { status: "unmatched" };
    }
    const coded = key === "phone" && TEXT_KINDS.has(d.kind) && /^\+\d{1,3}$/.test(String(d.el.value ?? "").trim());
    const theirs = coded ? "" : siteAnswer(d, key, facts, ctx);
    if (d.filled && !coded && !theirs) return { status: "kept" };
    if (theirs) {
      const r = await fillOne({ ...d, filled: false }, m, facts, { ...ctx, replacing: theirs });
      const done = r.status === "filled" || (r.status === "review" && !/^Typed in/.test(r.reason || ""));
      if (!done && d.kind === "combobox" && d.el.value.trim() !== theirs) setText(d.el, theirs);
      return done ? { ...r, status: "review", reason: `The site had put "${theirs.slice(0, 60)}" here; this is your saved answer` } : { status: "needs", reason: r.status === "needs" ? r.reason : `The site put "${theirs.slice(0, 60)}" here, and its list has no match for your saved answer (${display(key, options.factFor(key, facts))})` };
    }

    if (ctx.abroad && US_WORK_KEYS.has(key) && !/\bunited states\b|\bu\.?s\.?a?\b/i.test(d.label)) {
      return { status: "needs", reason: "Your saved answer is about the United States; this job looks to be elsewhere" };
    }
    const value = options.factFor(key, facts);
    if (value == null && key === "preferred_name" && d.required && TEXT_KINDS.has(d.kind) && facts.first_name) {
      const name = /\bfull\b/i.test(d.label) ? [facts.first_name, facts.last_name].filter(Boolean).join(" ") : facts.first_name;
      if (typedIn(d)) return { status: "kept" };
      setText(d.el, name);
      return { status: "review", value: name, reason: "Your own name: change it if you go by another" };
    }
    if (value == null && key === "age_18_or_over" && AGE_ASKED.test(text.words(d.label))) {
      const r = await fillOne(d, m, { ...facts, age_18_or_over: "yes" }, ctx);
      return r.status === "filled" ? { ...r, status: "review", reason: "Answered Yes because you saved no answer: change it if you are under 18" } : r;
    }
    if (value === "no" && key === "age_18_or_over" && WITH_PAPERS.test(d.label)) {
      return { status: "needs", reason: "It also asks about working papers: answer it yourself" };
    }
    if (value == null || value === "" || (Array.isArray(value) && !value.length)) {
      return { status: "needs", soft: true, reason: "Not in your saved data" };
    }

    if (!ctx.replacing && pickedSince(d, ctx)) return { status: "kept" };

    if (d.kind === "checkboxes") {
      const picks = options.chooseMany(key, value, d.options, facts);
      if (!picks.length) return { status: "needs", soft: value === "declined", reason: noMatch(key, value) };
      for (const i of picks) {
        if (!check(d.options[i].el)) return { status: "needs", reason: "This option wouldn't take a click; pick it yourself" };
      }
      return { status: "filled", value: picks.map((i) => d.options[i].label).join("; ") };
    }

    if (PICK_KINDS.has(d.kind)) {
      if (d.kind === "select") d.options = Array.from(d.el.options).map((o) => ({ label: text.cleanLabel(o.textContent || ""), value: o.value, el: o }));
      const exact = options.choose(key, value, d.options, facts);
      const index = exact >= 0 ? exact : options.closest(key, value, d.options, facts);
      if (index < 0) return { status: "needs", soft: value === "declined", reason: noMatch(key, value) };
      const opt = d.options[index];
      if (d.kind === "select") selectOption(d.el, opt.el);
      else if (d.kind === "buttons") {
        if (!pointerClick(opt.el)) return { status: "needs", reason: "That choice is a button that could send the form; pick it yourself" };
      } else if (!check(opt.el)) return { status: "needs", reason: "This option wouldn't take a click; pick it yourself" };
      return exact >= 0 ? { status: "filled", value: opt.label } : { status: "review", value: opt.label, reason: nearReason(key, value) };
    }

    if (d.kind === "checkbox") {
      if (!profile.YES_NO.has(key) || NEGATION.test(text.words(d.label))) {
        return { status: "needs", soft: true, reason: "A checkbox: tick it yourself if it applies" };
      }
      if (value === "yes") {
        return check(d.el) ? { status: "filled", value: "Checked" } : { status: "needs", reason: "Wouldn't take a click" };
      }
      return { status: "filled", value: "Left unchecked" };
    }

    if (LIST_KINDS.has(d.kind)) return pickFromList(d, key, value, { ...ctx, facts });

    if (TEXT_KINDS.has(d.kind)) {
      const now = typedIn(d);
      if (now && now !== ctx.replacing) return { status: "kept" };
      if (d.picker) return fillPicker(d, value, ctx);
      // A phone box the page started with its own "+44": the code belongs in it.
      const own = options.textFor(key, facts, d);
      const otherCode = coded && facts.phone_country && String(d.el.value).trim() !== facts.phone_country;
      const words = otherCode && own && !/^(\+|00)/.test(own) ? `${facts.phone_country} ${own}` : own;
      if (words == null && key === "expected_pay") {
        return { status: "needs", reason: "You saved an hourly rate; this asks for a salary. Type it yourself" };
      }
      const limit = words == null ? options.limitFor(key, facts, d) : 0;
      if (limit) {
        return { status: "needs", reason: `This box takes at most ${limit} character${limit === 1 ? "" : "s"}, and your saved answer is longer; type a shorter one yourself` };
      }
      if (words == null) return { status: "needs", reason: "Your saved answer doesn't fit a text box; type it yourself" };
      if (d.kind === "number" && !/^-?\d+(\.\d+)?$/.test(words)) return { status: "needs", reason: "Expects a number" };
      setText(d.el, words);
      // A date box can open its own calendar on focus (Ashby's). Escape or a
      // press outside it closes it but makes Ashby drop the typed date (live
      // Quora posting, 2026-12-12), so only take the focus away: the date
      // stays, and the calendar may stay open until the person moves on.
      if ((key === "graduation" || key === "earliest_start" || key === "today") && d.el.blur) d.el.blur();
      if (key === "graduation" && /^\d{4}-\d{2}$/.test(value) && /\d\D\d+\D\d/.test(words)) {
        await (ctx.wait || wait)(100);
        if (d.el.value) return { status: "review", value: words, reason: "You saved only the month, so this says the 1st: check the day" };
        const [year, month] = value.split("-");
        const monthYear = `${month}/${year}`;
        setText(d.el, monthYear);
        d.el.blur();
        await (ctx.wait || wait)(100);
        if (!d.el.value) return { status: "needs", reason: "This box wouldn't take your graduation date; type it yourself" };
        return { status: "filled", value: monthYear };
      }
      return coded ? { status: "filled", value: words, coded } : { status: "filled", value: words };
    }
    return { status: "needs", reason: "A field this helper can't fill" };
  }

  /**
   * Fills every field in `fields` (from scan) that the applicant's `facts`
   * answer. Answers one result per field: {d, key, status, value, reason}.
   * Statuses: filled, review, kept, needs, question, unmatched, never.
   */
  const STOPPED = "Not filled: you stopped it";

  async function agreeToNotice(doc, results, ctx) {
    if (ctx.tickAgreements === false || (ctx.stopped && ctx.stopped())) return;
    const notice = submit.noticeButton(doc);
    if (!notice || tickedHere.has(notice.box)) return;
    tickedHere.add(notice.box);
    if (!safeClick(notice.el)) return;
    results.push({
      d: { kind: "notice", label: notice.title, aria: "", placeholder: "", name: "", required: false, options: [], el: notice.box },
      key: "notice", status: "review", value: "Agreed", ticked: notice.said.slice(0, submit.MAX_LABEL),
      reason: "Agreed for you: it is the site's privacy notice or terms",
    });
    await (ctx.wait || wait)(300);
  }

  const unnamedLicenses = (doc) => Array.from(doc.querySelectorAll(".apply-flow-profile-item-tile__summary[data-profile-item-invalid='true']")).filter((tile) => {
    const title = tile.querySelector(".apply-flow-profile-item-tile__summary-title");
    return title && /^unnamed licen[cs]e$/i.test(title.textContent.trim());
  });

  async function removeUnnamedLicenses(doc, results, ctx) {
    const found = unnamedLicenses(doc);
    if (!found.length || (ctx.stopped && ctx.stopped())) return;
    const place = found[0].closest(".apply-flow-block, section, form") || doc.body;
    for (let left = found.length; left > 0; left--) {
      const [tile] = unnamedLicenses(doc);
      const remove = tile && tile.querySelector(".apply-flow-profile-item-tile__delete-icon");
      if (!remove || !safeClick(remove)) break;
      await (ctx.wait || wait)(300);
      if (unnamedLicenses(doc).length >= left) break;
    }
    const kept = unnamedLicenses(doc).length;
    const removed = found.length - kept;
    results.push({
      d: { kind: "notice", label: "Unnamed licenses", aria: "", placeholder: "", name: "", required: false, options: [], el: kept ? unnamedLicenses(doc)[0] : place },
      key: "licenses",
      ...(kept
        ? { status: "needs", reason: "The site read a license from your resume without its name: name it, or remove it with its X" }
        : { status: "review", value: `Removed ${removed}`, reason: "The site read them from your resume without a name. Add any license you want listed" }),
    });
  }

  async function fillAll(fields, facts, ctx = {}) {
    const results = [];
    const matches = matcher.matchAll(fields);
    ctx = { ...ctx, lists: ctx.lists || {}, was: new Map(fields.filter((d) => d.kind === "select").map((d) => [d.el, d.el.selectedOptions[0]])) };
    for (const [i, d] of fields.entries()) {
      const m = matches[i];
      await agreeToNotice(d.el.ownerDocument, results, ctx);
      if (m.key === "never") {
        results.push({ d, key: "never", status: "never" });
        continue;
      }
      if (ctx.stopped && ctx.stopped()) {
        const left = d.filled ? { status: "kept" } : d.required ? { status: "needs", reason: STOPPED } : { status: "unmatched" };
        results.push({ d, key: m.key, via: m.via, ...left });
        continue;
      }
      let r;
      try {
        r = await fillOne(d, m, facts, ctx);
      } catch (err) {
        r = { status: "needs", reason: "Something went wrong filling this one; fill it yourself" };
      }
      // An optional field the saved data doesn't answer is listed, not flagged.
      if (r.status === "needs" && r.soft && !d.required) r = { ...r, status: "unmatched" };
      if (m.via === "signed-name" && r.status === "filled") r = { ...r, status: "review", reason: "Your name on the disability form, which signs it: check it" };
      if (m.key === "phone_type" && r.status === "filled") r = { ...r, status: "review", reason: "Set to mobile: change it if your number isn't one" };
      // A fact worked out from saved ones (profile.js, to_check) is marked to check.
      if (r.status === "filled" && facts.to_check && facts.to_check[m.key]) r = { ...r, status: "review", reason: facts.to_check[m.key] };
      const result = { d, key: m.key, via: m.via, ...r };
      if (["filled", "review", "needs", "question"].includes(r.status) && ctx.mark !== false) mark(d, r.status);
      if (r.status === "kept" && ctx.mark !== false) turnGreen(d);
      results.push(result);
      if (m.key === "resume" && r.status === "filled") await (ctx.wait || wait)(300);
    }
    if (fields.length) await agreeToNotice(fields[0].el.ownerDocument, results, ctx);
    dropRepeatedCode(results, facts);
    return results;
  }

  const formOf = (el) => el.form || el.closest("form") || el.ownerDocument;
  const went = (r) => r.status === "filled" || r.status === "review";

  function shownCode(d) {
    if (d.kind === "select") return d.el.selectedOptions[0] ? d.el.selectedOptions[0].textContent : "";
    if (TEXT_KINDS.has(d.kind)) return d.el.value || "";
    return scan.comboText(d.el);
  }

  function holdsCode(r, facts) {
    if (went(r)) return true;
    if (r.status !== "kept") return false;
    const held = shownCode(r.d).replace(/\s+/g, " ").trim();
    const codes = held.match(/\+\d[\d -]*/g);
    if (codes) return codes.length === 1 && codes[0].replace(/[ -]+/g, "") === facts.phone_country;
    return Boolean(held) && (`+${held}` === facts.phone_country || text.words(held) === text.words(facts.phone_country_name || ""));
  }

  const nationalBox = (d) => /(^|\s)tel-national(\s|$)/i.test(d.autocomplete || "");

  /**
   * A phone box on the same form as a country code box this fill set, or that the
   * page already set to the same code, gets
   * the number without its code ("20 7946 0958", not "+44 20 7946 0958"),
   * so the code isn't sent twice; so does a box marked
   * autocomplete="tel-national". Only when the number is written with the
   * code the fill uses (`phone_national`, profile.js).
   */
  function dropRepeatedCode(results, facts) {
    if (!facts.phone_national) return;
    const codes = results.filter((r) => r.key === "phone_country" && r.d && r.d.el && holdsCode(r, facts));
    for (const r of results) {
      if (r.key !== "phone" || !went(r) || r.coded || !r.d || !TEXT_KINDS.has(r.d.kind) || !r.d.el.isConnected) continue;
      if (!nationalBox(r.d) && !codes.some((c) => formOf(c.d.el) === formOf(r.d.el))) continue;
      const words = options.textFor("phone", { ...facts, phone: facts.phone_national }, r.d);
      if (!words || words === r.value) continue;
      setText(r.d.el, words);
      r.value = words;
    }
  }

  const sameWords = (a, b) => String(a).toLowerCase().replace(/\s+/g, " ").trim() === String(b).toLowerCase().replace(/\s+/g, " ").trim();
  const NOT_FROM_BANK = new Set(["never", "consent", "resume", "cover_letter", "cover_letter_file", "worked_here", "applied_here", "notice", "licenses"]);
  const NOT_THEIRS = new Set(["other-person", "repeat", "follow-up", "personal", "signature"]);

  function unanswered(r, facts) {
    if (r.status === "question") return !r.coverLetter && !NOT_FROM_BANK.has(r.key);
    if (r.status !== "needs" && r.status !== "unmatched") return false;
    if (!r.key) return !NOT_THEIRS.has(r.via);
    return !NOT_FROM_BANK.has(r.key) && (facts.screeners || {})[r.key] == null && options.factFor(r.key, facts) == null;
  }

  async function fromBank(d, answer, ctx) {
    const list = [].concat(answer);
    const optionFor = (a) => d.options.find((o) => sameWords(o.label, a));
    if (d.kind === "checkboxes") {
      if (d.options.length < 2) return null;
      const picks = list.map(optionFor);
      if (!picks.length || !picks.every(Boolean) || !picks.every((o) => check(o.el))) return null;
      return picks.map((o) => o.label).join("; ");
    }
    if (list.length !== 1) return null;
    const [value] = list;
    if (d.kind === "select") {
      const option = Array.from(d.el.options).find((o) => !o.disabled && sameWords(text.cleanLabel(o.textContent || ""), value));
      if (!option) return null;
      selectOption(d.el, option);
      return text.cleanLabel(option.textContent || "");
    }
    if (d.kind === "radio" || d.kind === "buttons") {
      const option = optionFor(value);
      return option && (d.kind === "radio" ? check(option.el) : pointerClick(option.el)) ? option.label : null;
    }
    if (LIST_KINDS.has(d.kind)) {
      const out = await pickFromList(d, null, value, { ...ctx, exact: true });
      return out.status === "filled" ? out.value : null;
    }
    if (!TEXT_KINDS.has(d.kind) || d.picker) return null;
    const max = d.maxLength || d.el.maxLength;
    if ((max > 0 && value.length > max) || (d.kind === "number" && !/^-?\d+(\.\d+)?$/.test(value))) return null;
    setText(d.el, value);
    return boxValue(d.el) ? value : null;
  }

  async function fillFromBank(results, bank, facts, ctx) {
    const answers = typeof require === "function" ? require("./answers.js") : globalThis.__jfh.answers;
    const askedAs = (d) => answers.wording(answers.question(d));
    const asked = new Map();
    for (const r of results) if (r.d && r.d.el) asked.set(askedAs(r.d), (asked.get(askedAs(r.d)) || new Set()).add(r.d.el));
    for (const r of results) {
      if (ctx.stopped && ctx.stopped()) return;
      const d = r.d;
      if (!d || !d.el || !d.el.isConnected || !unanswered(r, facts)) continue;
      if (["password", "file", "checkbox"].includes(d.kind) || d.filled || holdsAnswer(d) || answers.sensitiveField(d) || ctx.skip(d)) continue;
      const label = submit.labelOf(d);
      if (submit.agreementQuestion(label) || submit.asksTerms(label)) continue;
      const key = askedAs(d);
      if (!key || answers.oneOff(key, r) || asked.get(key).size > 1 || !Object.hasOwn(bank, key)) continue;
      const { answer, own } = bank[key];
      if (TEXT_KINDS.has(d.kind) && (ctx.draft || []).some((a) => a.question === answers.question(d) && a.answer !== answer)) continue;
      let value = null;
      try {
        value = await fromBank(d, answer, ctx);
      } catch {
        continue;
      }
      if (value === null) continue;
      if (own !== true) ctx.written.add(d.el);
      Object.assign(r, {
        status: "review", value, soft: undefined,
        reason: own === true ? "From your Answer Bank: you answered this on an earlier application" : "From your Answer Bank: HireLoop AI or Claude wrote this, so check it",
      });
      mark(d, "review");
    }
  }

  /**
   * Fills the page, then looks again: answering one question often shows
   * another (sponsorship after authorization, race after "not Hispanic"),
   * and that one is filled in the same run. `scanFn` answers the page's
   * fields; each later pass fills only fields it hasn't seen and that are
   * still empty, and notes a required one that came with an answer (`preset`). Answers every pass's results in order.
   */
  async function fillPage(scanFn, facts, ctx = {}, passes = 3) {
    const seen = new Set();
    const results = [];
    for (let pass = 0; pass < passes; pass++) {
      if (pass && ctx.stopped && ctx.stopped()) break;
      if (pass) await (ctx.wait || wait)(300);
      let every = scanFn();
      if (results.some((r) => r.key === "country" && went(r) && r.d.el.classList.contains("cx-select-input"))) {
        for (let n = 0; n < 12 && !every.some((d) => !seen.has(d.el)) && !(ctx.stopped && ctx.stopped()); n++) {
          await (ctx.wait || wait)(250);
          every = scanFn();
        }
      }
      every.forEach((d, i) => {
        if (i) d.after = matcher.match(every[i - 1]).key;
      });
      const redrawn = results.some((r) => r.key === "resume" && r.status === "filled" && !r.d.el.isConnected);
      const fresh = every.filter((d) => !seen.has(d.el) && !(redrawn && d.kind === "file" && matcher.match(d).key === "resume") && !(pass && d.filled && !d.required));
      if (!fresh.length) break;
      fresh.forEach((d) => seen.add(d.el));
      const held = new Set(pass ? fresh.filter((d) => d.filled) : []);
      results.push(...(await fillAll(fresh, facts, ctx)).filter((r) => !held.has(r.d) || r.preset));
    }
    // A country code box and its phone box found on different passes.
    dropRepeatedCode(results, facts);
    if (!(ctx.stopped && ctx.stopped())) await refillLost(results, ctx);
    await checkDropped(results, facts, ctx);
    if (results.length) await removeUnnamedLicenses(results[0].d.el.ownerDocument, results, ctx);
    for (const r of results) {
      if (r.d.kind !== "combobox" || !r.d.el.isConnected || !r.d.el.classList.contains("cx-select-input")) continue;
      if (r.d.el.value.trim()) {
        if (r.key === "county" && facts.county && options.choose("county", facts.county, [{ label: r.d.el.value }], facts) < 0) {
          Object.assign(r, { status: "needs", value: undefined, reason: `This says ${r.d.el.value.trim()}, but your county is ${facts.county}. Change it, then check the city and postal code` });
          if (ctx.mark !== false) mark(r.d, "needs");
          continue;
        }
        if (r.status !== "needs" || !["city", "state", "county"].includes(r.key)) continue;
        Object.assign(r, { status: "review", value: r.d.el.value.trim(), reason: "The site set this from your postal code; check it" });
        if (ctx.mark !== false) mark(r.d, "review");
        continue;
      }
      if (!went(r)) continue;
      Object.assign(r, { status: "needs", value: undefined, reason: "This list dropped the answer; pick it yourself" });
      if (ctx.mark !== false) mark(r.d, "needs");
    }
    if (results.length) await agreeToNotice(results[0].d.el.ownerDocument, results, ctx);
    return results;
  }

  /**
   * Puts back the words of any box the page emptied after the fill. A page
   * whose script starts after the fill resets its boxes to its own state:
   * on Greenhouse (2026-12-13) React's hydration emptied First Name, Last
   * Name and Email about 70 ms after they were filled.
   */
  async function refillLost(results, ctx, tries = 2) {
    const typed = results.filter((r) => (r.status === "filled" || r.status === "review") && !r.letter && typeof r.value === "string" && r.value
      && r.d && r.d.el && r.d.el.tagName !== "SELECT" && ["text", "email", "tel", "url", "number", "textarea"].includes(r.d.kind));
    for (let n = 0; n < tries && typed.length; n++) {
      await (ctx.wait || wait)(1200);
      if (ctx.stopped && ctx.stopped()) return;
      const lost = typed.filter((r) => r.d.el.isConnected && (!String(r.d.el.value || "").trim() || (ctx.overwrite !== false && !submit.typed(r.d.el) && !sameAnswer(r.key, r.value, r.d.el.value))));
      if (!lost.length) return;
      for (const r of lost) setText(r.d.el, r.value);
    }
  }

  function showsPick(el, value) {
    for (let box = el.parentElement; box && box !== el.ownerDocument.body; box = box.parentElement) {
      if (Array.from(box.querySelectorAll("input:not([type='hidden']), select, textarea")).some((c) => c !== el)) return false;
      const copy = box.cloneNode(true);
      copy.querySelectorAll("[role='listbox'], [role='option']").forEach((n) => n.remove());
      if (` ${text.words(copy.textContent || "")} `.includes(` ${text.words(value)} `)) return true;
    }
    return false;
  }

  function dropped(r) {
    const { d, value } = r;
    if (!went(r) || typeof value !== "string" || !value || !d.el.isConnected || !shown(d.el)) return false;
    if (d.kind === "listbox") return !scan.filledNow(d);
    if (!["INPUT", "TEXTAREA"].includes(d.el.tagName) || d.el.classList.contains("cx-select-input")) return false;
    if (d.kind === "combobox") return !scan.filledNow(d) && !showsPick(d.el, value);
    return TEXT_KINDS.has(d.kind) && !String(d.el.value || "").trim();
  }

  async function checkDropped(results, facts, ctx) {
    if (results.some((r) => r.d.kind === "listbox" && dropped(r))) await (ctx.wait || wait)(1200);
    for (const r of results.filter(dropped)) {
      if (LIST_KINDS.has(r.d.kind) && !submit.typed(r.d.el) && !(ctx.stopped && ctx.stopped())) {
        const again = await fillOne({ ...r.d, filled: false }, { key: r.key, via: r.via }, facts, ctx);
        await (ctx.wait || wait)(600);
        if (went(again) && !dropped({ ...r, ...again })) {
          Object.assign(r, { value: again.value }, again.status === "review" ? { status: "review", reason: again.reason } : {});
          if (ctx.mark !== false) mark(r.d, r.status);
          continue;
        }
      }
      if (r.d.kind === "listbox") closeList(r.d.el);
      Object.assign(r, { status: "needs", value: undefined, reason: "This page dropped the answer; fill it in yourself" });
      if (ctx.mark !== false) mark(r.d, "needs");
    }
  }

  const CONTACT_STEP = new Set(["email", "phone", "phone_country"]);
  const SITE_PICKERS = new Set(["languages", "country", "location", "city", "state"]);

  /** What one fill left for the applicant: required fields, written questions, an account form. */
  function countLeft(all, account) {
    const results = all.filter((r) => r.key !== "notice");
    const done = results.filter((r) => ["filled", "kept", "review"].includes(r.status));
    const onlyContact = done.some((r) => r.key === "email") && done.every((r) => CONTACT_STEP.has(r.key));
    const onlyUpload = results.every((r) => r.status === "never" || (r.d && r.d.kind === "file"));
    const touched = results.some((r) => !["never", "unmatched"].includes(r.status) && !(done.includes(r) && SITE_PICKERS.has(r.key)));
    return {
      total: (touched ? results.filter((r) => r.status !== "never").length : 0) + (account ? account.results.length : 0),
      needs: results.filter((r) => r.status === "needs" && (!r.soft || (r.d && r.d.required))).length,
      questions: results.filter((r) => r.status === "question" && r.d && r.d.required).length,
      account: Boolean(account) || onlyContact || (onlyUpload && done.length > 0),
      // The terms boxes HireLoop ticked, kept on the application.
      ticked: [...new Set(all.filter((r) => r.ticked).map((r) => r.ticked))].slice(0, 20),
    };
  }

  return {
    countLeft, clearFilled, answered, watchAnswers, fillAll, fillPage, fillFromBank, fillOne, applyLetter, letterFile, describeLetter, isSubmitControl, safeClick, pointerClick, check,
    setText, setNativeValue, cutTo, typeInto, fire, shown, changedSince, optionText, selectOption, setFile, attach, showsUpload: (input, name) => showsFile(uploadBox(input), name), mark, fillAnswer, clearMarks, targetOf, ensureStyle, wait,
  };
});
