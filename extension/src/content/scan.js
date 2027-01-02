// Reads a page's form fields into plain descriptors: what kind of control,
// what the form calls it (label, aria, name, placeholder, autocomplete), its
// options, and whether it already holds a value. Walks open shadow roots
// (some job systems build forms from web components). Never changes the page.
(function (root, factory) {
  const text = typeof require === "function" ? require("./text.js") : root.__jfh.text;
  const api = factory(text);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { scan: api });
})(globalThis, function (text) {
  "use strict";

  const { cleanLabel, words } = text;
  const PANEL_HOST_ID = "jfh-panel-host";
  const QUESTION_HOST_ID = "jfh-question-buttons";
  const SKIP_INPUT_TYPES = new Set(["hidden", "submit", "button", "image", "reset", "search", "range", "color"]);
  const CONTROL_SELECTOR = "input, select, textarea, button, [contenteditable=''], [contenteditable='true'], [role='combobox'], [role='textbox']";
  const NO_TEXT_PARENTS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "OPTION", "SELECT", "TEXTAREA"]);

  /** Every element under `root`, open shadow roots included, in document order. */
  function allElements(root, out = []) {
    const list = root.querySelectorAll("*");
    for (const el of list) {
      if (el.id === PANEL_HOST_ID || el.id === QUESTION_HOST_ID) continue;
      out.push(el);
      if (el.shadowRoot) allElements(el.shadowRoot, out);
    }
    return out;
  }

  function insidePanel(el) {
    for (let n = el; n; n = n.parentNode || n.host) {
      if (n.id === PANEL_HOST_ID || n.id === QUESTION_HOST_ID) return true;
    }
    return false;
  }

  function textOf(el) {
    if (!el) return "";
    const t = typeof el.innerText === "string" && el.innerText ? el.innerText : el.textContent;
    return cleanLabel(t || "");
  }

  /** A label element's own words, without the text of controls inside it. */
  function labelText(label) {
    const copy = label.cloneNode(true);
    const slots = label.querySelectorAll("slot");
    copy.querySelectorAll("slot").forEach((slot, i) => {
      slot.textContent = slots[i].assignedNodes({ flatten: true }).map((n) => n.textContent).join(" ");
    });
    copy.querySelectorAll("select, option, textarea, input, button, [role='listbox'], [aria-hidden='true']").forEach((n) => n.remove());
    return cleanLabel(copy.textContent || "");
  }

  function byIds(el, attr) {
    const ids = (el.getAttribute(attr) || "").split(/\s+/).filter(Boolean);
    if (!ids.length) return "";
    const root = el.getRootNode ? el.getRootNode() : el.ownerDocument;
    const find = (id) => (root.getElementById ? root.getElementById(id) : root.querySelector(`#${CSS.escape(id)}`)) || el.ownerDocument.getElementById(id);
    return cleanLabel(ids.map((id) => {
      const n = find(id);
      return n ? labelText(n) : "";
    }).join(" "));
  }

  function isControl(n) {
    if (n.nodeType !== 1) return false;
    const tag = n.tagName;
    if (tag === "SELECT" || tag === "TEXTAREA" || tag === "BUTTON") return true;
    if (tag === "INPUT") return !SKIP_INPUT_TYPES.has((n.type || "").toLowerCase()) || n.type === "button";
    return n.isContentEditable === true || n.getAttribute("contenteditable") === "true";
  }

  const BLOCKS = "div, p, li, td, th, dd, dt, label, legend, h1, h2, h3, h4, h5, h6, section, form, body";

  function nearest(buffer) {
    const blocks = [];
    buffer.forEach(([t, block], i) => {
      if (i && block === buffer[i - 1][1]) blocks[blocks.length - 1] += ` ${t}`;
      else blocks.push(t);
    });
    if (blocks.join(" ").length > 400) {
      let from = blocks.findLastIndex(asks);
      if (from < 0) from = blocks.findIndex((b) => marked(b) || b.includes("?"));
      if (from > 0) blocks.splice(0, from);
      while (from < 0 && blocks.length > 1 && blocks.join(" ").length > 400) blocks.shift();
    }
    const label = cleanLabel(blocks.join(" "));
    return label.length <= 1500 ? label : `${label.slice(0, 600)} … ${label.slice(-600)}`;
  }

  /**
   * The words just before `el` inside one of its near ancestors: the label a
   * form draws as plain text beside the control. Text before another control
   * belongs to that control, so the buffer restarts at each one.
   */
  function precedingText(el, depth = 5, start = null) {
    const doc = el.ownerDocument;
    let container = start || el.parentElement;
    for (let level = 0; container && level < depth; level++, container = container.parentElement) {
      const walker = doc.createTreeWalker(container, 1 | 4); // elements and text
      let buffer = [];
      let node = walker.nextNode();
      let reached = false;
      while (node) {
        if (node === el) {
          reached = true;
          break;
        }
        if (node.nodeType === 1) {
          if (node.contains(el)) {
            node = walker.nextNode();
            continue;
          }
          if (isControl(node) && node.tagName !== "BUTTON") buffer = [];
          if (drawnAnswer(node)) {
            buffer = [];
            let next = walker.nextSibling();
            while (!next && walker.parentNode()) next = walker.nextSibling();
            node = next;
            continue;
          }
          if (node.tagName === "LABEL" && node.control && node.control !== el && !el.contains(node.control)) {
            // Another control's label: its words are that control's.
            buffer = [];
            let next = walker.nextSibling();
            while (!next && walker.parentNode()) next = walker.nextSibling();
            node = next;
            continue;
          }
          if (NO_TEXT_PARENTS.has(node.tagName)) {
            // skip the subtree
            let next = walker.nextSibling();
            while (!next && walker.parentNode()) next = walker.nextSibling();
            node = next;
            continue;
          }
        } else if (node.nodeType === 3) {
          const parent = node.parentElement;
          if (parent && !NO_TEXT_PARENTS.has(parent.tagName) && !(parent.closest && parent.closest("button"))) {
            const t = node.nodeValue.replace(/\s+/g, " ").trim();
            if (t) buffer.push([t, parent.closest(BLOCKS)]);
          }
        }
        node = walker.nextNode();
      }
      const label = nearest(buffer);
      if (reached && label) return label;
      // A container holding other fields is a form section: words above it
      // are a heading, not this field's label.
      if (Array.from(container.querySelectorAll(CONTROL_SELECTOR)).some((c) => c !== el && !el.contains(c) && isControl(c) && c.tagName !== "BUTTON")) break;
    }
    return "";
  }

  function automationOf(el) {
    const parts = [];
    for (let n = el, i = 0; n && n.nodeType === 1 && i < 3; n = n.parentElement, i++) {
      for (const attr of ["data-automation-id", "data-qa", "data-testid", "data-test", "data-field"]) {
        const v = n.getAttribute(attr);
        if (v) parts.push(v);
      }
      if (parts.length) break;
    }
    return parts.join(" ");
  }

  function nearText(el) {
    let box = el;
    for (let i = 0; i < 4 && box.parentElement && !box.parentElement.querySelector("input:not([type='file']):not([type='hidden']), select, textarea, input[type='file'] ~ input[type='file']") && box.parentElement.querySelectorAll("input[type='file']").length < 2; i++) box = box.parentElement;
    return cleanLabel((box.textContent || "").replace(/\s+/g, " ")).slice(0, 300);
  }

  function resumeStep(el) {
    const doc = el.ownerDocument;
    if (doc.querySelectorAll("input[type='file']").length > 1) return "";
    const step = doc.querySelector("[data-automation-id='progressBarActiveStep'], [data-automation-id='pageHeader']");
    return step && /autofill with resume\b/i.test(step.textContent || "") ? "resume" : "";
  }

  let labels = null;

  function labelsOf(el) {
    if (!labels) return Array.from(el.labels || []);
    if (!labels.has(el)) labels.set(el, Array.from(el.labels || []));
    return labels.get(el);
  }

  function labelFor(el) {
    const fromIds = byIds(el, "aria-labelledby");
    if (fromIds) return fromIds;
    if (labelsOf(el).length) {
      const t = cleanLabel(labelsOf(el).map(labelText).join(" "));
      if (t) return t;
    }
    if (el.id) {
      const root = el.getRootNode ? el.getRootNode() : el.ownerDocument;
      try {
        const l = root.querySelector && root.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (l) return labelText(l);
      } catch {
        /* an id CSS can't escape */
      }
    }
    const aria = cleanLabel(el.getAttribute("aria-label") || "");
    if (aria && UNNAMED.test(aria)) return ownLegend([el]) || precedingText(el, 10) || aria;
    if (aria && saysValue(el, aria)) return ownLegend([el]) || aria;
    return aria || precedingText(el);
  }

  const UNNAMED = /^(select|search|choose)( one| an option)?(\.\.\.|…)?( required)?$/i;

  function saysValue(el, aria) {
    return el.tagName === "BUTTON" && / required$/i.test(aria) && aria.replace(/ required$/i, "") === textOf(el);
  }

  function ownLegend(els) {
    for (let set = els[0].closest("fieldset"); set; set = set.parentElement && set.parentElement.closest("fieldset")) {
      const controls = Array.from(set.querySelectorAll("input:not([type='hidden']), select, textarea, button[aria-haspopup='listbox']"));
      if (controls.some((c) => !els.includes(c) && visible(c))) return "";
      const legend = set.querySelector(":scope > legend");
      if (legend) return labelText(legend);
    }
    return "";
  }

  function dateQuestion(el, label) {
    if (!/^(month|day|year)$/i.test(label)) return "";
    let box = el.parentElement;
    for (let i = 0; box && i < 6; i++, box = box.parentElement) {
      const parts = box.querySelectorAll("input[aria-label='month' i], input[aria-label='day' i], input[aria-label='year' i]");
      if (parts.length > 3) return "";
      if (parts.length === 3) return precedingText(box, 10);
    }
    return "";
  }

  /**
   * True for a hiring system's own "Autofill from resume" or "we'll automatically
   * fill" upload (Ashby's sits above the form, with no label; Paylocity's waits
   * in a hidden modal): it reads the file and overwrites the form
   * with its own guesses. Only on a page with another file field, so a page
   * whose one upload is called autofill (Workday's) still gets the resume.
   */
  function siteAutofill(el) {
    const doc = el.ownerDocument;
    const another = Array.from(doc.querySelectorAll("input[type=file]")).some((f) => {
      if (f === el) return false;
      const said = words(`${labelFor(f)} ${f.id} ${f.name}`);
      return /\b(resume|résumé|cv|curriculum vitae)\b/.test(said) && !/\bcover\b/.test(said) && !/\bauto ?fill\b/.test(words(labelFor(f)));
    });
    if (!another) return false;
    let n = el.parentElement;
    for (let i = 0; n && i < 5; i++, n = n.parentElement) {
      // Stop at a box that holds another file field: its words are not ours.
      if (n.querySelectorAll("input[type=file]").length > 1) return false;
      const t = (n.textContent || "").replace(/\s+/g, " ").trim();
      if (t.length > 300) return false;
      if (/\bauto-?fill\b|\bautomatically (?:fill|populate|complete)/i.test(t)) return true;
    }
    return false;
  }

  const MATCH_UPLOAD = /\b(how (well )?you match|see your match|match(es|ed)? you (with|to) (this|the|a|open)|(personali[sz]ed|recommended) jobs?|job recommendations?)\b/;

  const REQUIRED_MARK = /[*✱]|\(\s*required\s*\)/i;
  const STAR_NOTE = /(?:\bfields? (?:marked|with)\b|\brequired (?:fields? )?(?:are )?marked\b)[^.]*[*✱][^.]*|[*✱]\)?\s*(?:indicates|denotes|marks|=)[^.]*/gi;

  function asks(s) {
    const t = s.replace(STAR_NOTE, "").trim();
    return /[a-z]/i.test(t) && /(\?|[*✱]|\(\s*required\s*\))$/i.test(t);
  }

  function marked(s) {
    return REQUIRED_MARK.test(String(s || "").replace(STAR_NOTE, ""));
  }

  // A star the page hides from screen readers (Workday's <abbr aria-hidden>
  // "*" in a label) still marks the field required for people.
  function starredLabel(el) {
    const root = el.getRootNode ? el.getRootNode() : el.ownerDocument;
    const ids = (el.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
    const nodes = ids.map((id) => el.ownerDocument.getElementById(id)).filter((n) => n && n !== el);
    if (labelsOf(el).length) nodes.push(...labelsOf(el));
    else if (el.id && root.querySelector) {
      try {
        const l = root.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (l) nodes.push(l);
      } catch {
        /* an id CSS can't escape */
      }
    }
    return nodes.some((n) => REQUIRED_MARK.test(n.textContent || "") || Boolean(n.querySelector("abbr[title*='required' i]")));
  }

  const REQUIRED_CLASS = /^(?:_|is[-_]?)?required(?:_[a-z0-9]{4,8}(?:_\d+)?)?$/i;

  function requiredClass(n) {
    return Array.from(n.classList || []).some((c) => REQUIRED_CLASS.test(c));
  }

  function markedRequired(el) {
    let n = el.parentElement;
    for (let i = 0; n && i < 4; i++, n = n.parentElement) {
      const labels = Array.from(n.children).filter((c) => c.tagName === "LABEL");
      const own = labels.find((c) => c.control && (c.control === el || el.contains(c.control)))
        || labels.filter((c) => !c.control && c.compareDocumentPosition(el) & 4).pop();
      if (own) return requiredClass(own) || (labels.length === 1 && n.tagName !== "FORM" && requiredClass(n));
    }
    return false;
  }

  function isRequired(el, label) {
    if (el.required || el.getAttribute("aria-required") === "true" || marked(label)) return true;
    if (starredLabel(el) || markedRequired(el)) return true;
    // One box of a group the form marks required as a whole ("From*" over
    // its month and year boxes).
    const group = el.closest && el.closest("[role='group'][aria-labelledby], [role='group'][aria-label]");
    if (!group) return false;
    if (group.getAttribute("aria-required") === "true") return true;
    return REQUIRED_MARK.test(byIds(group, "aria-labelledby") || group.getAttribute("aria-label") || "");
  }

  function styleHidden(el) {
    const win = el.ownerDocument.defaultView;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement || (n.getRootNode && n.getRootNode().host)) {
      if (n.hidden) return true;
      const s = win.getComputedStyle(n);
      if (s.display === "none" || s.visibility === "hidden") return true;
    }
    return false;
  }

  function visible(el) {
    if (typeof el.checkVisibility === "function" && el.ownerDocument.defaultView.navigator.userAgent.indexOf("jsdom") < 0) {
      return el.checkVisibility({ visibilityProperty: true });
    }
    return !styleHidden(el);
  }

  function usable(el) {
    return !el.disabled && !el.readOnly && el.getAttribute("aria-disabled") !== "true" && el.getAttribute("aria-readonly") !== "true";
  }

  function drawnAnswer(el) {
    return el.getAttribute("role") === "radio" && !["INPUT", "BUTTON"].includes(el.tagName) && !el.querySelector("input");
  }

  function namelessSet(el) {
    const nameless = "input[type='radio']:not([name]), input[type='radio'][name='']";
    for (let n = el.parentElement; n && !/^(FORM|BODY)$/.test(n.tagName); n = n.parentElement) {
      if (n.querySelectorAll(nameless).length > 1) return n;
    }
    return null;
  }

  function radioSet(el) {
    for (let n = el; n; n = n.assignedSlot || n.getRootNode().host) {
      const set = n.closest("[role='radiogroup']");
      if (set) return set.querySelector("input[type='radio']") ? null : set;
    }
    return null;
  }

  const saysRequired = (label) => /\brequired$|[^\s\w]required$/i.test(label);
  const plainLabel = (label) => label.replace(/\s*required$/i, "").replace(/^\d{1,2}[.)]\s+/, "");

  function drawnRadios(set) {
    const said = byIds(set, "aria-labelledby") || cleanLabel(set.getAttribute("aria-label") || "") || precedingText(set, 6);
    const d = base(set, "buttons", plainLabel(said));
    d.aria = "";
    d.required = d.required || saysRequired(said) || Boolean(set.closest("[required]"));
    return d;
  }

  function drawnOption(el) {
    const label = cleanLabel(el.getAttribute("aria-label") || "") || textOf(el) || (el.shadowRoot ? cleanLabel(Array.from(el.shadowRoot.querySelectorAll("label, slot")).map((n) => n.textContent).join(" ")) : "") || cleanLabel(el.getAttribute("label") || "");
    return { label, value: label, el };
  }

  function shadowList(el) {
    if (el.getAttribute("role") !== "button" || !el.hasAttribute("aria-expanded")) return null;
    const root = el.getRootNode();
    return root.host ? root.querySelector("[role='listbox']") : null;
  }

  function shadowSelect(el) {
    const root = el.getRootNode();
    const names = (el.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean)
      .map((id) => root.getElementById(id)).filter((n) => n && !el.contains(n));
    const said = cleanLabel(names.map(labelText).join(" ")) || cleanLabel(root.host.getAttribute("label") || "") || precedingText(root.host, 6);
    const d = base(el, "listbox", plainLabel(said));
    d.required = d.required || saysRequired(said) || root.host.hasAttribute("required") || shadowList(el).getAttribute("aria-required") === "true";
    d.filled = listFilled(el);
    return d;
  }

  function drawnRadio(input) {
    return input.type === "radio" && input.parentElement ? input.parentElement.closest("[role='radio']") : null;
  }

  function optionLabel(input) {
    if (input.labels && input.labels.length) {
      const labels = Array.from(input.labels);
      const shown = cleanLabel(labels.map(labelText).join(" ")) || cleanLabel(labels.map((l) => l.textContent || "").join(" "));
      if (shown) return shown;
    }
    const aria = input.getAttribute("aria-label") || byIds(input, "aria-labelledby");
    if (aria) return cleanLabel(aria);
    const drawn = drawnRadio(input);
    const said = drawn && cleanLabel(drawn.getAttribute("aria-label") || byIds(drawn, "aria-labelledby") || textOf(drawn));
    if (said) return said;
    const next = input.nextSibling;
    if (next && (next.nodeType === 3 || next.nodeType === 1)) {
      const t = cleanLabel(next.textContent || "");
      if (t) return t;
    }
    return cleanLabel(input.value || "");
  }

  /** The element holding every member of a group, nearest first. */
  function commonAncestor(els) {
    let n = els[0].parentElement;
    while (n && !els.every((e) => n.contains(e))) n = n.parentElement;
    return n;
  }

  function requiredGroup(els, label) {
    const asked = words(label);
    for (let n = commonAncestor(els), i = 0; n && i < 6; n = n.parentElement, i++) {
      if (Array.from(n.querySelectorAll("input:not([type='hidden']), select, textarea")).some((e) => !els.includes(e))) return false;
      if (n.getAttribute("aria-required") === "true") return true;
      for (const c of n.children) {
        if (c.contains(els[0])) break;
        const said = c.textContent || "";
        if (marked(said) && (/^\s*[*✱]\s*$/.test(said) || (asked && words(said).includes(asked)))) return true;
      }
    }
    return false;
  }

  const PICK_HINT = /^(please )?(select|check|choose|mark|tick|pick) (all|any)( of the (following|options|boxes))?( (that|which))?( may)? (apply|applies)$/;

  function groupLabel(els) {
    const box = commonAncestor(els);
    if (!box) return "";
    const set = box.closest("fieldset, [role='radiogroup'], [role='group']");
    const label = groupWords(els, box, set);
    if (!PICK_HINT.test(words(label))) return label;
    for (let n = set || box, i = 0; n.parentElement && i < 4; n = n.parentElement, i++) {
      const above = precedingText(n, 1);
      if (above && !PICK_HINT.test(words(above))) return above.includes(label) ? above : `${above} ${label}`;
    }
    return label;
  }

  function groupWords(els, box, set) {
    if (set) {
      const legend = set.querySelector(":scope > legend");
      if (legend) return labelText(legend);
      const named = byIds(set, "aria-labelledby") || cleanLabel(set.getAttribute("aria-label") || "");
      if (named) return named;
    }
    return ownLegend(els) || precedingText(els[0], 1, box) || precedingText(box, 3);
  }

  const HEADING = "h1, h2, h3, h4, h5, h6, [role='heading'], legend";
  let headings = new WeakMap();

  function headingIn(s) {
    if (s.matches(HEADING)) return cleanLabel(s.textContent || "");
    if (s.querySelector(CONTROL_SELECTOR)) return null;
    const inner = s.querySelectorAll(HEADING);
    if (inner.length) return cleanLabel(inner[inner.length - 1].textContent || "");
    // Greenhouse titles its Education block with a plain paragraph
    // (live, 2026-12-12): a short line of text with no field in it.
    const words = cleanLabel(s.textContent || "");
    return s.tagName !== "LABEL" && words && words.length <= 40 ? words : null;
  }

  function headingBefore(el) {
    const passed = [];
    let found = null;
    for (let s = el; s && found === null; s = s.previousElementSibling) {
      if (headings.has(s)) {
        found = headings.get(s);
        break;
      }
      passed.push(s);
      if (s.previousElementSibling) found = headingIn(s.previousElementSibling);
    }
    for (const s of passed) headings.set(s, found);
    return found;
  }

  /**
   * The heading of the form section a field sits in ("Education"): its
   * fieldset's legend, a named group, or the nearest heading before it.
   * Matching uses it only to tell which date a split date box asks for.
   */
  function sectionOf(el) {
    // Start from the box that holds the field and its label, so the field's
    // own words (react-select's "Select...") aren't taken for a heading.
    const labelEl = labelsOf(el)[0] || (el.getAttribute("aria-labelledby") && el.ownerDocument.getElementById(el.getAttribute("aria-labelledby").split(/\s+/)[0]));
    let start = el.parentElement;
    if (labelEl) while (start && !start.contains(labelEl)) start = start.parentElement;
    for (let n = start || el.parentElement, i = 0; n && n.tagName !== "BODY" && i < 8; n = n.parentElement, i++) {
      if (n.tagName === "FIELDSET") {
        const legend = n.querySelector(":scope > legend");
        if (legend) return cleanLabel(legend.textContent || "");
      }
      if (/^(group|region)$/.test(n.getAttribute("role") || "")) {
        const named = byIds(n, "aria-labelledby") || cleanLabel(n.getAttribute("aria-label") || "");
        if (named) return named;
      }
      const found = headingBefore(n);
      if (found !== null) return found;
    }
    return "";
  }

  function base(el, kind, label) {
    const aria = cleanLabel(el.getAttribute("aria-label") || "");
    return {
      kind,
      inputType: el.tagName === "INPUT" ? (el.type || "text").toLowerCase() : el.tagName.toLowerCase(),
      el,
      label,
      aria: aria !== label && !UNNAMED.test(aria) && !saysValue(el, aria) ? aria : "",
      name: el.getAttribute("name") || "",
      id: el.id || "",
      placeholder: el.getAttribute("placeholder") || "",
      autocomplete: el.getAttribute("autocomplete") || "",
      automation: automationOf(el),
      section: sectionOf(el),
      asks: dateQuestion(el, label),
      required: isRequired(el, label),
      options: [],
      filled: false,
    };
  }

  function selectFilled(sel) {
    const opt = sel.options[sel.selectedIndex];
    if (!opt) return false;
    if (!opt.value && sel.selectedIndex === 0) return false;
    if (text.isPlaceholder(opt.textContent || "") || text.isNoAnswer(opt.textContent || "")) return false;
    return !/^(select|choose|please|--)/i.test((opt.textContent || "").trim()) || Boolean(opt.value && sel.selectedIndex > 0);
  }

  const PICKED = "[class*='singleValue'], [class*='single-value'], [class*='multiValue'], [class*='multi-value']";

  function comboPicked(el) {
    const boxes = [el.parentElement && el.parentElement.closest("[class*='control']"), el.closest("[class*='container']"), el.parentElement];
    const own = (box) => !Array.from(box.querySelectorAll("input:not([type='hidden']), select, textarea")).some((c) => c !== el && visible(c));
    const box = boxes.find((b) => b && own(b) && b.querySelector(PICKED));
    return box ? box.querySelector(PICKED) : null;
  }

  function typedCombo(el) {
    return Boolean(el.value && el.value.trim() && !(words(el.value) && text.isPlaceholder(el.value)));
  }

  function comboFilled(el) {
    return typedCombo(el) || Boolean(comboPicked(el));
  }

  function comboText(el) {
    return typedCombo(el) ? el.value : textOf(comboPicked(el) || el);
  }

  function listFilled(el) {
    return !text.isPlaceholder(textOf(el));
  }

  function pressed(el) {
    return el.getAttribute("aria-pressed") === "true" || el.getAttribute("aria-checked") === "true" || /\b(active|selected|is-selected|checked)\b/.test(el.className);
  }

  function filledNow(d) {
    if (d.kind === "listbox") return listFilled(d.el);
    if (d.kind === "combobox") return comboFilled(d.el);
    return d.kind === "buttons" && d.options.some((o) => pressed(o.el));
  }

  function drawnList(el) {
    return el.getAttribute("role") === "combobox" && !["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName)
      && !el.isContentEditable && !el.querySelector("input:not([type='hidden']), select, textarea");
  }

  function checkboxGroup(el) {
    const box = el.closest("fieldset, [role='group']");
    if (!box) return null;
    const controls = Array.from(box.querySelectorAll("input:not([type='hidden']), select, textarea"));
    return controls.length > 1 && controls.every((c) => c.type === "checkbox") ? box : null;
  }

  const BUTTON_ANSWERS = /^(yes|no|y|n|true|false|i do|i don t|i am|i am not|decline|prefer not to say)$/;

  const JOB_ALERT = /\bjob alerts?|\bemail jobs to me/i;
  const APPLICATION_CONTROLS = "input[type=file], input[type=password], input[type=checkbox], textarea";

  function namesApplicant(input) {
    return input.type === "tel" || /\b(name|phone)\b/.test(words(`${labelFor(input)} ${input.name} ${input.id} ${input.getAttribute("autocomplete") || ""}`));
  }

  function advances(form) {
    return Array.from(form.querySelectorAll("button, input[type=submit], input[type=button]")).some((b) => /\b(next|continue|apply)\b/i.test(b.value || b.textContent || ""));
  }

  function jobAlert(el) {
    const own = labelFor(el);
    const form = el.closest("form");
    if (!/\balerts?\b/i.test(own) && (el.tagName === "SELECT" || isRequired(el, own) || (form && advances(form)))) return false;
    if (form && (form.querySelector(APPLICATION_CONTROLS) || Array.from(form.querySelectorAll("input:not([type=hidden])")).some(namesApplicant))) return false;
    for (let n = el.parentElement, i = 0; n && n.tagName !== "BODY" && i < 5; n = n.parentElement, i++) {
      if (n.querySelector(APPLICATION_CONTROLS) || n.querySelectorAll("input:not([type=hidden]):not([type=submit]):not([type=button]), select").length > 3) return false;
      if (Array.from(n.querySelectorAll("input:not([type=hidden])")).some(namesApplicant)) return false;
      const box = n.cloneNode(true);
      box.querySelectorAll("select, option, [role='listbox']").forEach((x) => x.remove());
      const said = (box.textContent || "").replace(/\s+/g, " ").trim();
      if (said.length > 300) return false;
      if (JOB_ALERT.test(said)) return true;
    }
    return false;
  }

  /**
   * The form fields on the page (or under `root`), each a descriptor with
   * its element. Radios and multi-checkboxes sharing a name are one group.
   */
  function scan(root) {
    headings = new WeakMap();
    labels = new WeakMap();
    try {
      return read(root);
    } finally {
      labels = null;
    }
  }

  function read(root) {
    const doc = root.ownerDocument || root;
    const out = [];
    const grouped = new Map();
    const answerGroups = new Set();
    const radioSets = new Map();
    const elements = allElements(root.body || root);

    for (const el of elements) {
      if (insidePanel(el)) continue;
      const tag = el.tagName;
      if (drawnAnswer(el)) {
        const set = radioSet(el);
        if (!set || !visible(el) || el.getAttribute("aria-disabled") === "true") continue;
        if (!radioSets.has(set)) {
          radioSets.set(set, drawnRadios(set));
          out.push(radioSets.get(set));
        }
        const d = radioSets.get(set);
        d.options.push(drawnOption(el));
        d.filled = d.filled || pressed(el);
        continue;
      }
      if (shadowList(el)) {
        if (visible(el) && usable(el)) out.push(shadowSelect(el));
        continue;
      }
      if ((tag === "SELECT" || (tag === "INPUT" && !/^(checkbox|radio|file|password|hidden)$/i.test(el.type))) && jobAlert(el)) continue;
      if (tag === "INPUT") {
        const type = (el.type || "text").toLowerCase();
        if (SKIP_INPUT_TYPES.has(type)) continue;
        if (type === "file") {
          if (el.disabled) continue;
          const d = base(el, "file", labelFor(el));
          d.filled = Boolean(el.files && el.files.length);
          d.accept = el.getAttribute("accept") || "";
          d.siteAutofill = siteAutofill(el);
          d.near = nearText(el);
          d.step = resumeStep(el);
          d.siteMatch = !d.required && !el.closest("form") && MATCH_UPLOAD.test(words(d.near));
          out.push(d);
          continue;
        }
        if (type === "radio" || type === "checkbox") {
          if (el.disabled || answerGroups.has(el.parentElement)) continue;
          const form = el.form || el.closest("form") || doc;
          const box = type === "checkbox" && checkboxGroup(el);
          const key = box || (el.name ? `${type}:${el.name}` : (type === "radio" && namelessSet(el)) || el);
          let bucket = grouped.get(form);
          if (!bucket) grouped.set(form, (bucket = new Map()));
          if (!bucket.has(key)) bucket.set(key, { type, els: [], at: out.length });
          bucket.get(key).els.push(el);
          out.push({ placeholderFor: bucket.get(key) });
          continue;
        }
        if (!visible(el) || !usable(el)) continue;
        // A stand-in a widget keeps for the browser's required check (react-select's
        // requiredInput on Greenhouse): hidden from people and from Tab, never a field.
        if (el.getAttribute("aria-hidden") === "true" && el.getAttribute("tabindex") === "-1") continue;
        // Lever's location box (input.location-input) searches as you type and
        // empties itself unless a suggestion is picked: a search list, too.
        const picker = el.getAttribute("role") === "combobox" && el.getAttribute("aria-haspopup") === "dialog" && /\bdate\b/i.test(`${el.placeholder} ${el.getAttribute("aria-label") || ""}`);
        const combo = el.getAttribute("role") === "combobox" || /list|both/.test(el.getAttribute("aria-autocomplete") || "") || el.classList.contains("location-input");
        const kind = type === "password" ? "password" : picker ? "text" : combo ? "combobox" : ["email", "tel", "url", "number", "date", "month"].includes(type) ? type : "text";
        const d = base(el, kind, labelFor(el));
        d.filled = kind === "combobox" ? comboFilled(el) : Boolean(el.value && el.value.trim());
        if (picker) d.picker = true;
        out.push(d);
      } else if (tag === "SELECT") {
        if (!usable(el)) continue;
        if (!visible(el) && !el.closest("[class*='select']")) continue;
        const d = base(el, "select", labelFor(el));
        d.options = Array.from(el.options).map((o) => ({ label: cleanLabel(o.textContent || ""), value: o.value, el: o }));
        const drawn = out[out.length - 1];
        if (drawn && drawn.kind === "listbox" && !d.options.some((o) => o.label) && drawn.label.startsWith(d.label.replace(/\W+$/, ""))) {
          drawn.required = drawn.required || d.required;
          continue;
        }
        d.multiple = el.multiple;
        d.filled = selectFilled(el);
        out.push(d);
      } else if (tag === "TEXTAREA") {
        if (!visible(el) || !usable(el)) continue;
        const d = base(el, "textarea", labelFor(el));
        d.filled = Boolean(el.value && el.value.trim());
        d.maxLength = el.maxLength > 0 ? el.maxLength : null;
        out.push(d);
      } else if ((tag === "BUTTON" && el.getAttribute("aria-haspopup") === "listbox") || drawnList(el)) {
        if (el.closest("[data-automation-id='header'], [role='banner'], nav")) continue;
        if (!visible(el) || !usable(el)) continue;
        const d = base(el, "listbox", labelFor(el));
        d.filled = listFilled(el);
        out.push(d);
      } else if ((el.isContentEditable || el.getAttribute("contenteditable") === "true") && !(el.parentElement && el.parentElement.closest("[contenteditable='true']"))) {
        if (!visible(el)) continue;
        const d = base(el, "editable", labelFor(el));
        d.filled = Boolean(textOf(el));
        out.push(d);
      } else if (tag !== "BUTTON" && el.children.length >= 2 && el.children.length <= 4) {
        const kids = Array.from(el.children).filter((k) => !(k.tagName === "INPUT" && /^(checkbox|hidden)$/.test(k.type)));
        if (kids.length < 2 || kids.length > 3) continue;
        if (kids.every((k) => k.tagName === "BUTTON" && BUTTON_ANSWERS.test(words(textOf(k))))) {
          if (!visible(el)) continue;
          answerGroups.add(el);
          const d = base(el, "buttons", precedingText(el, 4));
          d.required = d.required || marked(d.label);
          d.options = kids.map((k) => ({ label: textOf(k), value: textOf(k), el: k }));
          d.filled = kids.some(pressed);
          out.push(d);
        }
      }
    }

    // Groups replace their first member's place, in document order.
    const result = [];
    for (const item of out) {
      if (!item.placeholderFor) {
        result.push(item);
        continue;
      }
      const g = item.placeholderFor;
      if (g.done) continue;
      g.done = true;
      const shown = g.els.filter((e) => visible(e) || (e.labels && Array.from(e.labels).some(visible)) || (drawnRadio(e) && visible(drawnRadio(e))));
      if (!shown.length) continue;
      if (g.type === "checkbox" && g.els.length === 1) {
        const el = g.els[0];
        const d = base(el, "checkbox", labelFor(el));
        d.filled = el.checked;
        result.push(d);
        continue;
      }
      const label = groupLabel(g.els);
      const d = base(g.els[0], g.type === "radio" ? "radio" : "checkboxes", label);
      d.aria = "";
      d.id = "";
      if (new Set(g.els.map((e) => e.name)).size > 1) Object.assign(d, { name: "", automation: "" });
      d.els = g.els;
      d.required = d.required || g.els.some((e) => e.required) || marked(label) || requiredGroup(g.els, label);
      d.options = g.els.map((e) => ({ label: optionLabel(e), value: e.value, el: e }));
      d.filled = g.els.some((e) => e.checked);
      result.push(d);
    }
    result.forEach((d, i) => (d.uid = i));
    return result;
  }

  /** Frames on the page that look like an embedded application form. */
  const JOB_SYSTEM_HOSTS = /(^|\.)(greenhouse\.io|lever\.co|ashbyhq\.com|myworkdayjobs\.com|myworkdaysite\.com|smartrecruiters\.com|jobvite\.com|icims\.com|workable\.com|eightfold\.ai)$/;

  /** Frames on the page that look like an embedded application form: http(s) only, by host name. `shown`: not those the page hides. */
  function embeddedForms(doc, shown = false) {
    return Array.from(doc.querySelectorAll("iframe[src]")).filter((f) => !shown || visible(f)).map((f) => f.src).filter(isFormAddress);
  }

  function isFormAddress(src) {
    try {
      const u = new URL(src);
      return (u.protocol === "https:" || u.protocol === "http:") && JOB_SYSTEM_HOSTS.test(u.hostname);
    } catch {
      return false;
    }
  }

  function watchEmbedded(doc, onLoad) {
    const loaded = (event) => {
      if (event.target.tagName === "IFRAME" && isFormAddress(event.target.src)) onLoad();
    };
    doc.addEventListener("load", loaded, true);
    return () => doc.removeEventListener("load", loaded, true);
  }

  return { scan, allElements, comboText, labelFor, precedingText, embeddedForms, isFormAddress, watchEmbedded, visible, filledNow, pressed, shadowList, PANEL_HOST_ID, QUESTION_HOST_ID };
});
