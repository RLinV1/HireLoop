// Workday's application pages, which the general fill can't do alone:
// - repeatable Work Experience, Education and Websites panels, one per entry
//   in the applicant's bank, added with the section's own "Add" button;
// - prompts (a search box that searches on Enter, options in nested
//   categories, each pick shown as a pill): school, field of study, skills;
// - dates split into Month / Day / Year spin buttons;
// - a disability question asked as separate checkboxes;
// - the step name, so the next step can be filled when the applicant moves on.
// It never presses Save and Continue, Next, Submit or Create Account: every
// click goes through fill.safeClick, and the one key it sends is Enter into a
// prompt's own search box outside any form (searchEnter).
(function (root, factory) {
  const req = typeof require === "function";
  const deps = {
    text: req ? require("./text.js") : root.__jfh.text,
    options: req ? require("./options.js") : root.__jfh.options,
    matcher: req ? require("./matcher.js") : root.__jfh.matcher,
    fill: req ? require("./fill.js") : root.__jfh.fill,
    submit: req ? require("./submit.js") : root.__jfh.submit,
  };
  const api = factory(deps);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { workday: api });
})(globalThis, function (deps) {
  "use strict";

  const { text, options, matcher, fill, submit } = deps;
  const { cleanLabel, words } = text;
  const HOSTS = /(^|\.)(myworkdayjobs\.com|myworkdaysite\.com|myworkday\.com)$/;
  const MARKERS = "[data-automation-id='applyFlowPage'], [data-automation-id='pageFooterNextButton'], [data-automation-id='bottom-navigation-next-button']";
  const MAX_PANELS = 8;
  const MAX_SKILLS = 30;
  const PICK_MS = 4000;
  const NONE_CHECKS = 6;

  /** A Workday tenant's page, or a page built the way Workday builds its application. */
  function isWorkday(doc) {
    const host = (doc.location && doc.location.hostname) || "";
    return HOSTS.test(host) || Boolean(doc.querySelector(MARKERS));
  }

  function drawn(doc) {
    const at = doc.location || {};
    if (!HOSTS.test(at.hostname || "") || !/\/apply(\/|$)/.test(at.pathname || "")) return true;
    if (loading(doc)) return false;
    return Boolean(doc.querySelector("[data-automation-id='errorContainer'], [data-automation-id='errorMessage']"))
      || Array.from(doc.querySelectorAll("[data-automation-id='applyFlowPage']")).some((page) => page.querySelector("input, select, textarea, button"));
  }

  /** The name of the step on screen ("My Experience"), or "" between steps. */
  function stepName(doc) {
    if (loading(doc)) return "";
    const n = doc.querySelector("[data-automation-id='progressBarActiveStep'], [data-automation-id='pageHeader']");
    return n ? cleanLabel(n.textContent || "") : "";
  }

  function loading(doc) {
    const spin = doc.querySelector("[data-automation-id='loadingSpinner'], [data-automation-id='loading']");
    return Boolean(spin && !spin.hidden && fill.shown(spin));
  }

  const halted = (ctx) => Boolean(ctx && ctx.stopped && ctx.stopped());
  const wait = (ctx, ms) => (ctx.wait || fill.wait)(ms);

  async function until(ctx, test, ms = 3000, step = 100) {
    for (let t = 0; t <= ms; t += step) {
      const v = test();
      if (v) return v;
      await wait(ctx, step);
    }
    return null;
  }

  // ---------- small pieces ----------

  function labelOf(el) {
    const ids = (el.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
    const doc = el.ownerDocument;
    const own = ids.map((id) => doc.getElementById(id)).filter((n) => n && n !== el).map((n) => n.textContent || "").join(" ");
    if (cleanLabel(own)) return cleanLabel(own);
    if (el.labels && el.labels.length) return cleanLabel(el.labels[0].textContent || "");
    if (el.id) {
      const l = doc.querySelector(`label[for="${el.id.replace(/["\\]/g, "\\$&")}"]`);
      if (l) return cleanLabel(l.textContent || "");
    }
    const wrap = el.closest("[data-automation-id^='formField-']");
    const l = wrap && wrap.querySelector("label, legend");
    return l ? cleanLabel(l.textContent || "") : cleanLabel(el.getAttribute("aria-label") || "");
  }

  function desc(el, kind, label, extra = {}) {
    return { el, kind, label, aria: "", name: "", id: el.id || "", placeholder: "", autocomplete: "", automation: "", required: /[*✱]|\(\s*required\s*\)/i.test(label) || el.getAttribute("aria-required") === "true", options: [], filled: false, ...extra };
  }

  const month = (v) => (v ? String(v).slice(5, 7) : "");
  const year = (v) => (v ? String(v).slice(0, 4) : "");

  // ---------- prompts ----------

  function promptBox(input) {
    return input.closest("[data-automation-id='multiSelectContainer']") || input.parentElement;
  }

  function isPrompt(el) {
    return el.tagName === "INPUT" && (el.getAttribute("data-automation-id") === "searchBox" || Boolean(el.closest("[data-automation-id='multiSelectContainer']")));
  }

  function pills(input) {
    const box = promptBox(input);
    return box ? Array.from(box.querySelectorAll("[data-automation-id='selectedItem']")) : [];
  }

  function pillText(p) {
    return cleanLabel(p.getAttribute("title") || p.getAttribute("data-automation-label") || p.textContent || "").replace(/\s*×$/, "");
  }

  /** The options a prompt shows now: its own list, else any open Workday popup. */
  function promptOptions(input) {
    const doc = input.ownerDocument;
    const ok = (o) => fill.shown(o) && !o.closest("[data-automation-id='selectedItemList'], [data-automation-id='multiSelectContainer'], #jfh-panel-host")
      && o.getAttribute("data-automation-id") !== "selectedItem";
    const list = input.getAttribute("aria-controls") && doc.getElementById(input.getAttribute("aria-controls"));
    let found = list ? Array.from(list.querySelectorAll("[role='option']")).filter(ok) : [];
    if (!found.length) found = Array.from(doc.querySelectorAll("[role='option']")).filter(ok);
    return found;
  }

  function noItems(input) {
    return Array.from(input.ownerDocument.querySelectorAll("[data-automation-id='promptNoItems']")).filter(fill.shown);
  }

  function promptOptionText(o) {
    return cleanLabel(o.getAttribute("data-automation-label") || fill.optionText(o)).replace(/\s+(not )?checked$/i, "");
  }

  /**
   * Enter in a Workday prompt's search box runs its search. Workday's prompts
   * stand outside any form, so the key can't send one; any other box is
   * refused.
   */
  function searchEnter(input) {
    if (!input || input.tagName !== "INPUT" || input.form || input.closest("form") || !isPrompt(input)) return false;
    for (const type of ["keydown", "keyup"]) fill.fire(input, type, "KeyboardEvent", { key: "Enter", code: "Enter", keyCode: 13, which: 13 });
    return true;
  }

  function closePrompt(input) {
    fill.fire(input, "keydown", "KeyboardEvent", { key: "Escape", code: "Escape", keyCode: 27 });
  }

  /**
   * Picks `value` in a prompt: type it; if the list doesn't filter as you
   * type, search with Enter; pick the option that clearly says it (opening
   * a category when that's what matched). Answers the picked label or null.
   */
  async function pickInPrompt(input, key, value, facts, ctx, search = value, names = null, near = false) {
    const landed = () => { const now = pills(input); return now.length ? pillText(now[now.length - 1]) : null; };
    if (landed()) return landed();
    let clicked = false;
    const choose = (list) => {
      const labels = list.map(promptOptionText);
      if (names) return list.length ? names.map((n) => labels.findIndex((l) => words(l) === n)).find((i) => i >= 0) ?? -1 : -1;
      return list.length ? options[near ? "closest" : "choose"](key, value, labels.map((label) => ({ label })), facts) : -1;
    };
    fill.pointerClick(input);
    input.focus && input.focus();
    fill.typeInto(input, search);
    const real = (list) => list.filter((o) => o.getAttribute("data-automation-id") !== "promptNoItems");
    let found = real(await until(ctx, () => { const f = promptOptions(input); return f.length ? f : null; }, 500) || []);
    let index = choose(found);
    if (index < 0) {
      // The list on screen before Enter is stale until the search answers:
      // wait for a new one (Adobe keeps its categories up while you type).
      const changed = fill.changedSince(found, promptOptionText);
      const staleNone = new Set(noItems(input));
      if (searchEnter(input)) {
        let none = 0;
        const fresh = await until(ctx, () => {
          if (landed()) return [];
          const f = promptOptions(input);
          if (real(f).length && changed(f)) return f;
          none = noItems(input).some((n) => !staleNone.has(n)) ? none + 1 : 0;
          return none > NONE_CHECKS ? [] : null;
        }, 4000);
        if (landed()) {
          closePrompt(input);
          return landed();
        }
        found = real(fresh || promptOptions(input));
        index = choose(found);
      }
    }
    for (let depth = 0; depth < 3 && index >= 0; depth++) {
      const chosen = found[index];
      const label = promptOptionText(chosen);
      const opened = fill.changedSince(found, promptOptionText);
      if (!fill.pointerClick(chosen.querySelector("[data-automation-id='promptOption']") || chosen)) break;
      clicked = true;
      await until(ctx, () => landed() || opened(promptOptions(input)), PICK_MS);
      if (landed()) {
        closePrompt(input);
        return label;
      }
      // A category: its own list opened in place of the first.
      found = real(promptOptions(input).filter((o) => o !== chosen));
      index = choose(found);
    }
    if (clicked) await until(ctx, landed, 800);
    if (input.value) fill.typeInto(input, "");
    closePrompt(input);
    return landed();
  }

  const skillName = (s) => String(s).toLowerCase().replace(/\s+/g, " ").trim();
  const sameSkill = (option, skill) => option === skill || (option.startsWith(`${skill} (`) && /^( \([^()]*\))+$/.test(option.slice(skill.length)));
  const looseSkill = (s) => skillName(s).replace(/^apache /, "").replace(/(.{2})[. ]?js$/, "$1").replace(/[\s./_-]+/g, "");
  function closeSkill(option, skill) {
    const noted = /^(.+?)((?: \([^()]+\))+)$/.exec(option);
    const names = noted ? [noted[1], ...noted[2].slice(2, -1).split(") (")] : [];
    return [option, ...names].some((o) => looseSkill(o) === looseSkill(skill));
  }
  function nearestSkill(found, skill) {
    if (skill.length < 3) return null;
    return found.filter((x) => x.name.startsWith(`${skill} `) || x.name.replace(/( \([^()]*\))+$/, "").endsWith(` ${skill}`))
      .sort((a, b) => a.name.length - b.name.length)[0] || null;
  }
  const hasSkill = (input, skill) => pills(input).some((p) => {
    const have = skillName(pillText(p));
    return sameSkill(have, skillName(skill)) || closeSkill(have, skill);
  });

  /** Searches one skill and picks the option that is that skill, with or without a bracketed note. Answers the closest option's name when it took that instead. */
  async function addSkill(input, skill, ctx) {
    const doc = input.ownerDocument;
    const want = skillName(skill);
    const staleOptions = new Set(promptOptions(input));
    const staleNone = new Set(noItems(input));
    const rows = (fresh) => promptOptions(input)
      .filter((o) => o.getAttribute("data-automation-id") !== "promptNoItems" && !(fresh && staleOptions.has(o)))
      .map((o) => ({ o, name: skillName(promptOptionText(o)) }));
    const best = (fresh) => { const r = rows(fresh); return r.find((x) => x.name === want) || r.find((x) => sameSkill(x.name, want)) || r.find((x) => closeSkill(x.name, want)); };
    if (input.value) fill.typeInto(input, "");
    closePrompt(input);
    fill.pointerClick(input);
    input.focus && input.focus();
    fill.typeInto(input, skill);
    if (!searchEnter(input)) return null;
    let others = 0;
    const answered = () => noItems(input).some((n) => !staleNone.has(n)) || (rows(true).length && ++others > 5);
    const hit = await until(ctx, () => best(true) || (answered() ? "none" : null), 6000, 100);
    const own = hit === "none" ? null : hit || best(false);
    const row = own || nearestSkill(rows(true), want);
    if (!row) return null;
    const near = own ? null : promptOptionText(row.o);
    const mark = row.o.getAttribute("aria-label") || "";
    if (/checked$/i.test(mark) && !/not checked$/i.test(mark)) return near;
    const added = () => (own ? hasSkill(input, skill) : pills(input).some((p) => skillName(pillText(p)) === row.name));
    fill.pointerClick(row.o.querySelector("[data-automation-id='promptOption']") || row.o);
    await until(ctx, added, PICK_MS);
    return added() ? near : null;
  }

  async function fillSkills(input, d, key, values, ctx) {
    const before = pills(input).map(pillText);
    const closest = new Map();
    for (const v of values.slice(0, MAX_SKILLS)) {
      if (hasSkill(input, v)) continue;
      const near = await addSkill(input, v, ctx).catch(() => null);
      if (near) closest.set(v, near);
    }
    if (input.value) fill.typeInto(input, "");
    closePrompt(input);
    const now = pills(input).map(pillText);
    const missed = values.filter((v) => !hasSkill(input, v) && !closest.has(v));
    const reason = [
      missed.length ? `Not added: ${missed.join(", ")}; add them yourself` : "",
      closest.size ? `Closest match, check it: ${Array.from(closest, ([v, near]) => `${near} for ${v}`).join(", ")}` : "",
    ].filter(Boolean).join(". ") || undefined;
    if (!now.some((n) => !before.includes(n))) return missed.length ? { d, key, status: "needs", soft: true, reason } : { d, key, status: "kept", value: now.join("; ") };
    return { d, key, status: closest.size ? "review" : "filled", value: now.join("; "), reason };
  }

  async function fillPrompt(input, label, key, value, facts, ctx) {
    const d = desc(input, "prompt", label);
    if (key === "skills" && ctx.skipSkills) return { d, key: "workday_fill_skills", status: d.required && !pills(input).length ? "needs" : "unmatched", reason: "Skipped, as you chose in HireLoop" };
    if (key === "skills") {
      const saved = (Array.isArray(value) ? value : [value]).filter((v) => v != null && v !== "");
      if (saved.length) return fillSkills(input, d, key, saved, ctx);
    }
    if (pills(input).length) return { d, key, status: "kept", value: pills(input).map(pillText).join("; ") };
    const values = Array.isArray(value) ? value : [value];
    if (!values.length || values[0] == null || values[0] === "") {
      return { d, key, status: d.required ? "needs" : "unmatched", reason: d.required ? "Required, and not in your saved data" : undefined };
    }
    let picked = null;
    const names = options.workdayMajors(key, values[0]);
    for (const search of names) {
      picked = picked || await pickInPrompt(input, key, values[0], facts, ctx, search, names.map(words));
    }
    picked = picked || await pickInPrompt(input, key, values[0], facts, ctx);
    if (picked) return { d, key, status: "filled", value: picked };
    picked = await pickInPrompt(input, key, values[0], facts, ctx, values[0], null, true);
    if (picked) return { d, key, status: "review", value: picked, reason: `Closest option to your saved answer (${values[0]}); check it` };
    return { d, key, status: "needs", reason: `No option clearly matches your saved answer (${values[0]}); pick it yourself` };
  }

  // ---------- dates ----------

  /** The spin buttons of one date, by part ("Month", "Day", "Year"). */
  function dateParts(els) {
    const out = {};
    for (const el of els) {
      const a = `${el.getAttribute("data-automation-id") || ""} ${el.getAttribute("aria-label") || ""} ${el.id}`;
      const m = /month/i.test(a) ? "Month" : /day/i.test(a) ? "Day" : /year/i.test(a) ? "Year" : null;
      if (m && !out[m]) out[m] = el;
    }
    return out;
  }

  function dateInputsUnder(root) {
    return Array.from(root.querySelectorAll("input[data-automation-id^='dateSection'], input[role='spinbutton']"));
  }

  /** Types each part ({Month: "06", Year: "2025"}); answers whether every part took. */
  async function setDate(parts, want, ctx) {
    let ok = true;
    let last = null;
    for (const [part, v] of Object.entries(want)) {
      const el = parts[part];
      if (!el) continue;
      if (!v) {
        ok = false;
        continue;
      }
      fill.fire(el, "focus", "FocusEvent", { bubbles: false });
      fill.fire(el, "focusin", "FocusEvent");
      fill.typeInto(el, v);
      fill.fire(el, "change");
      last = el;
      await wait(ctx, 50);
      const got = String(el.value || "").replace(/\D/g, "");
      if (Number(got) !== Number(v)) ok = false;
    }
    if (last) {
      fill.fire(last, "blur", "FocusEvent", { bubbles: false });
      fill.fire(last, "focusout", "FocusEvent");
    }
    return ok;
  }

  // ---------- repeatable panels ----------

  const PANEL_ID = /^([A-Za-z]+)-(\d+)--([A-Za-z]+)$/;
  const SECTIONS = {
    workExperience: { title: /^work experience$/, one: "Work Experience" },
    education: { title: /^education$/, one: "Education" },
    webAddress: { title: /^websites?$/, one: "Website" },
  };

  /** The panels of one section, in page order: [{prefix, els: {field: [elements]}}]. */
  function panelsOf(doc, kind) {
    const map = new Map();
    for (const el of doc.querySelectorAll(`[id^="${kind}-"]`)) {
      const m = PANEL_ID.exec(el.id);
      if (!m || m[1] !== kind) continue;
      const prefix = `${m[1]}-${m[2]}--`;
      if (!map.has(prefix)) map.set(prefix, { prefix, doc, els: {} });
      const els = map.get(prefix).els;
      (els[m[3]] = els[m[3]] || []).push(el);
    }
    return Array.from(map.values()).filter((p) => Object.values(p.els).flat().some((el) => fill.shown(el) || el.type === "hidden"));
  }

  function filled(el) {
    if (el.tagName === "INPUT" && (el.type === "checkbox" || el.type === "radio")) return el.checked;
    if (el.tagName === "INPUT" && isPrompt(el)) return pills(el).length > 0;
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") return Boolean(el.value && el.value.trim());
    if (el.getAttribute("aria-haspopup") === "listbox") return !/^(select one)?$/i.test(cleanLabel(el.textContent || ""));
    return false;
  }

  function hasContent(panel) {
    return Object.values(panel.els).flat().some(filled);
  }

  const PANEL_BOX = /^(workExperience|education|webAddress)-\d+--/;

  /** Anything inside one of Workday's repeatable panels, decided by its id. */
  const inPanel = (el) => PANEL_BOX.test(el.id || "");

  function addButton(doc, kind) {
    const title = SECTIONS[kind].title;
    const heads = Array.from(doc.querySelectorAll("h2, h3, h4, legend, [role='heading']")).filter((h) => title.test(words(h.textContent || "")));
    for (const h of heads) {
      for (let box = h.parentElement, i = 0; box && i < 4; box = box.parentElement, i++) {
        const found = Array.from(box.querySelectorAll("button, [role='button']")).filter((b) =>
          b.getAttribute("data-automation-id") === "add-button" || /^add( another)?$/.test(words(b.textContent || "")));
        if (found.length === 1) return found[0];
        if (found.length > 1) break;
      }
    }
    return null;
  }

  /**
   * Makes sure a section has `count` panels, pressing its Add button (which
   * only adds an empty panel) as many times as it takes. Answers the panels.
   */
  async function ensurePanels(doc, kind, count, ctx) {
    let panels = panelsOf(doc, kind);
    for (let n = 0; panels.length < count && n < MAX_PANELS; n++) {
      const add = addButton(doc, kind);
      if (!add || !fill.safeClick(add)) break;
      const have = panels.length;
      const grown = await until(ctx, () => panelsOf(doc, kind).length > have, 3000);
      if (!grown) break;
      panels = panelsOf(doc, kind);
    }
    return panels;
  }

  function first(panel, ...names) {
    for (const n of names) {
      const el = (panel.els[n] || []).find((e) => e.tagName !== "DIV" || e.getAttribute("role") === "group");
      if (el) return el;
    }
    return null;
  }

  const replaces = (ctx, els) => ctx.overwrite !== false && !els.some((el) => submit.typed(el));
  const plain = (v) => String(v).toLowerCase().replace(/\s+/g, " ").trim();
  const sameText = (key, a, b) => plain(a) === plain(b) || (key !== "description" && squash(a) !== "" && squash(a) === squash(b));
  const siteHad = (was) => `Workday had put "${was.slice(0, 80)}" here; this is your saved answer`;

  function sameChoice(key, now, value) {
    if (options.workdayMajors(key, value).some((name) => words(name) === words(now))) return true;
    return ["choose", "closest"].some((how) => options[how](key, value, [{ label: now }], {}) >= 0);
  }

  async function replacePick(el, label, key, value, ctx) {
    const [pill] = pills(el);
    const was = pillText(pill);
    const d = desc(el, "prompt", label);
    const remove = pill.querySelector("[data-automation-id='DELETE_charm']");
    if (!remove || !fill.safeClick(remove) || !(await until(ctx, () => !pills(el).length, 2000))) return { d, key, status: "kept", value: was };
    const r = await fillPrompt(el, label, key, value, {}, ctx);
    if (pills(el).length) return { ...r, status: "review", reason: siteHad(was) };
    const back = await pickInPrompt(el, key, was, {}, ctx, was, [words(was)]);
    return { ...r, status: "needs", reason: `Workday's list has no match for your saved answer (${value}); ${back ? "it still says" : "it said"} "${was}"` };
  }

  async function replaceAnswer(el, label, key, value, ctx) {
    if (isPrompt(el)) {
      const now = pills(el);
      return now.length !== 1 || sameChoice(key, pillText(now[0]), value) ? null : replacePick(el, label, key, value, ctx);
    }
    if (el.getAttribute("aria-haspopup") === "listbox") {
      const was = cleanLabel(el.textContent || "");
      if (sameChoice(key, was, value)) return null;
      const d = desc(el, "listbox", label);
      const r = await fill.fillOne(d, { key }, { [key]: value }, { ...ctx, replacing: was });
      return r.status === "filled" || r.status === "review" ? { d, key, ...r, status: "review", reason: siteHad(was) } : { d, key, ...r };
    }
    const was = String(el.value).trim();
    if (sameText(key, was, value)) return null;
    fill.setText(el, String(value));
    return { d: desc(el, el.tagName === "TEXTAREA" ? "textarea" : "text", label), key, status: "review", value: String(value), reason: siteHad(was) };
  }

  async function panelText(results, panel, title, names, value, key) {
    if (halted(results.ctx)) return;
    const el = first(panel, ...names);
    if (!el || value == null || value === "") return;
    const label = `${title}: ${labelOf(el) || names[0]}`;
    if (filled(el)) {
      const replaced = key !== "school" && key !== "portfolio_url" && replaces(results.ctx, [el]) ? await replaceAnswer(el, label, key, value, results.ctx) : null;
      return results.push(replaced || { d: desc(el, "text", label), key, status: "kept" });
    }
    if (isPrompt(el)) {
      results.push(await fillPrompt(el, label, key, value, {}, results.ctx));
      return;
    }
    if (el.getAttribute("aria-haspopup") === "listbox") {
      const d = desc(el, "listbox", label);
      const r = await fill.fillOne(d, { key }, { [key]: value }, results.ctx);
      results.push({ d, key, ...r });
      return;
    }
    const d = desc(el, el.tagName === "TEXTAREA" ? "textarea" : "text", label);
    if (el.value && el.value.trim()) return results.push({ d, key, status: "kept" });
    fill.setText(el, String(value));
    results.push({ d, key, status: "filled", value: String(value) });
  }

  function dateBoxes(panel, name) {
    const els = [];
    for (const h of panel.els[name] || []) els.push(...(h.matches("input") ? [h] : dateInputsUnder(h)));
    if (!els.length) els.push(...Array.from(panel.doc.querySelectorAll(`[id^="${panel.prefix}${name}-"]`)).filter((e) => e.tagName === "INPUT"));
    return els;
  }

  async function panelDate(results, panel, title, name, want) {
    if (halted(results.ctx)) return;
    const holders = panel.els[name] || [];
    const els = dateBoxes(panel, name);
    const parts = dateParts(els.filter((e) => fill.shown(e)));
    if (!Object.keys(parts).length) return;
    const group = parts.Month ? parts.Month.closest("[role='group']") : null;
    const label = `${title}: ${labelOf(group || holders[0] || parts.Month || parts.Year) || name}`;
    const d = desc(parts.Month || parts.Year, "date", label, { els: Object.values(parts) });
    const asked = {};
    for (const p of Object.keys(parts)) asked[p] = want[p] || "";
    const was = Object.values(parts).map((e) => e.value).filter(Boolean).join("/");
    const known = Object.values(asked).every(Boolean);
    const same = Object.entries(parts).every(([p, e]) => Number(e.value) === Number(asked[p]));
    if (was && (!known || same || !replaces(results.ctx, Object.values(parts)))) return results.push({ d, key: "date", status: "kept" });
    if (!Object.values(asked).every(Boolean)) {
      return results.push({ d, key: "date", status: d.required ? "needs" : "unmatched", soft: true, reason: "Not in your saved data" });
    }
    const ok = await setDate(parts, asked, results.ctx);
    results.push(ok
      ? { d, key: "date", status: was ? "review" : "filled", value: [asked.Month, asked.Day, asked.Year].filter(Boolean).join("/"), reason: was ? siteHad(was) : undefined }
      : { d, key: "date", status: "needs", reason: "Workday wouldn't take the date as typed; type it yourself" });
  }

  function entriesOf(data, section) {
    const all = ((data.bank && data.bank.entries) || []).filter((e) => e.section === section);
    const key = (e) => (e.end_kind === "present" || e.end_kind === "expected" ? "9999" : String(e.end_month || "")) + String(e.start_month || "");
    return all.slice().sort((a, b) => key(b).localeCompare(key(a))).slice(0, MAX_PANELS);
  }

  function bullets(entry) {
    return (entry.bullets || []).slice().sort((a, b) => (a.position || 0) - (b.position || 0))
      .map((b) => (typeof b === "string" ? b : b.text)).filter(Boolean).map((t) => `• ${t}`).join("\n");
  }

  async function fillExperience(results, panel, n, e) {
    const title = `Work Experience ${n + 1}`;
    await panelText(results, panel, title, ["jobTitle"], e.title, "current_title");
    await panelText(results, panel, title, ["companyName", "company"], e.organization, "current_company");
    await panelText(results, panel, title, ["location"], e.location, "location");
    const current = first(panel, "currentlyWorkHere");
    const ended = dateBoxes(panel, "endDate").some((x) => x.value);
    if (current && e.end_kind === "present" && !current.checked && !ended) {
      fill.check(current);
      results.push({ d: desc(current, "checkbox", `${title}: I currently work here`), key: "current", status: current.checked ? "filled" : "needs", value: current.checked ? "Checked" : undefined, reason: current.checked ? undefined : "Wouldn't take a click" });
      await wait(results.ctx, 150);
    }
    await panelDate(results, panel, title, "startDate", { Month: month(e.start_month), Year: year(e.start_month) });
    if (e.end_kind !== "present") await panelDate(results, panel, title, "endDate", { Month: month(e.end_month), Year: year(e.end_month) });
    await panelText(results, panel, title, ["roleDescription", "description"], bullets(e), "description");
  }

  async function fillEducation(results, panel, n, e) {
    const title = `Education ${n + 1}`;
    await panelText(results, panel, title, ["school", "schoolName"], e.organization || e.title, "school");
    await panelText(results, panel, title, ["degree"], e.degree, "degree");
    await panelText(results, panel, title, ["fieldOfStudy"], e.field_of_study, "field_of_study");
    await panelText(results, panel, title, ["gradeAverage", "overallResult"], e.gpa != null ? String(e.gpa) : null, "gpa");
    await panelDate(results, panel, title, "firstYearAttended", { Year: year(e.start_month) });
    await panelDate(results, panel, title, "lastYearAttended", { Year: year(e.end_month) });
  }

  const ENDINGS = /\b(inc|incorporated|corp|corporation|co|company|llc|ltd|limited|the)\b/g;
  const squash = (v) => String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(ENDINGS, " ").replace(/\s+/g, " ").trim();
  const site = (v) => String(v || "").toLowerCase().replace(/^\s*[a-z]+:\/\//, "").replace(/^www\./, "").replace(/[?#].*$/, "").replace(/\/+$/, "").trim();

  function shown(panel, ...names) {
    const el = first(panel, ...names);
    if (!el) return "";
    if (isPrompt(el)) return pills(el).map(pillText).join(" ");
    if (el.getAttribute("aria-haspopup") === "listbox") return filled(el) ? cleanLabel(el.textContent || "") : "";
    return el.value || "";
  }

  const IDENTITY = {
    workExperience: {
      panel: (p) => [squash(shown(p, "jobTitle")), squash(shown(p, "companyName", "company"))],
      entry: (e) => [squash(e.title), squash(e.organization)],
    },
    education: {
      panel: (p) => [squash(shown(p, "school", "schoolName"))],
      entry: (e) => [squash(e.organization || e.title)],
    },
    webAddress: { panel: (p) => [site(shown(p, "url"))], entry: (u) => [site(u)] },
  };

  function sameStart(panel, entry) {
    const { Month, Year } = dateParts(dateBoxes(panel, "startDate"));
    return Boolean(Month && Year && Month.value && Year.value && entry.start_month)
      && Number(Month.value) === Number(month(entry.start_month)) && Number(Year.value) === Number(year(entry.start_month));
  }

  function misreadJob(kind, panel, have, entries, used, ctx) {
    if (kind !== "workExperience" || !have[1] || ctx.overwrite === false) return null;
    const hits = entries.filter((x) => !used.has(x) && x.key[1] === have[1] && sameStart(panel, x.entry));
    return hits.length === 1 ? hits[0] : null;
  }

  const sameEntry = (have, want) => have.some(Boolean) && have.every((v, i) => !v || v === want[i]);

  async function replaceJob(doc, results, prefix, entry) {
    const find = () => panelsOf(doc, "workExperience").find((p) => p.prefix === prefix);
    const boxesOf = (p) => [...Object.values(p.els).flat(), ...dateBoxes(p, "startDate"), ...dateBoxes(p, "endDate")];
    let panel = find();
    if (!panel || !replaces(results.ctx, boxesOf(panel))) return false;
    const was = [shown(panel, "jobTitle"), shown(panel, "companyName", "company")].filter(Boolean).join(" at ");
    for (const el of Object.values(panel.els).flat()) {
      if (el.matches("textarea, input:not([type=checkbox], [type=radio], [type=hidden])") && !isPrompt(el) && el.value) fill.setText(el, "");
    }
    const current = first(panel, "currentlyWorkHere");
    if (current && current.checked !== (entry.end_kind === "present")) {
      fill.safeClick(current);
      await wait(results.ctx, 150);
      if (entry.end_kind !== "present") await until(results.ctx, () => { const p = find(); return p && dateBoxes(p, "endDate").length; }, 2000);
    }
    panel = find();
    if (!panel) return false;
    const from = results.length;
    await fillExperience(results, panel, panelsOf(doc, "workExperience").findIndex((p) => p.prefix === prefix), entry);
    const dated = entry.start_month && (entry.end_kind === "present" || entry.end_month);
    for (const row of results.slice(from)) {
      if (row.status === "filled") Object.assign(row, { status: "review", reason: siteHad(was) });
      if (row.key === "date" && row.status === "kept" && !dated) Object.assign(row, { status: "review", reason: "Workday's date from another job may still be here; check it" });
    }
    return true;
  }

  async function fillSection(doc, kind, list, results, filler) {
    if (!list.length || halted(results.ctx)) return;
    const existing = panelsOf(doc, kind);
    if (!addButton(doc, kind) && !existing.length) return;
    const id = IDENTITY[kind];
    const entries = list.map((entry) => ({ entry, key: id.entry(entry) }));
    const used = new Set();
    const strays = [];
    const named = existing.filter(hasContent).map((panel) => ({ panel, have: id.panel(panel) }));
    const rank = ({ have }) => (!have.some(Boolean) ? 0 : entries.some((x) => sameEntry(have, x.key)) ? 2 : 1);
    named.sort((x, y) => rank(y) - rank(x));
    for (const { panel, have } of named) {
      if (halted(results.ctx)) return;
      const hit = entries.find((x) => !used.has(x) && sameEntry(have, x.key)) || entries.find((x) => sameEntry(have, x.key))
        || misreadJob(kind, panel, have, entries, used, results.ctx)
        || (have.some(Boolean) ? null : entries.find((x) => !used.has(x)));
      if (!hit) { strays.push(panel); continue; }
      used.add(hit);
      await filler(results, panel, existing.indexOf(panel), hit.entry);
    }
    const missing = entries.filter((x) => !used.has(x));
    let stray = strays.length;
    if (kind === "workExperience") {
      strays.sort((x, y) => existing.indexOf(x) - existing.indexOf(y));
      for (const { prefix } of strays) {
        if (!missing.length || halted(results.ctx)) break;
        if (!(await replaceJob(doc, results, prefix, missing[0].entry))) continue;
        missing.shift();
        stray--;
      }
    }
    if (stray) {
      if (missing.length) {
        const el = Object.values(existing[0].els).flat()[0];
        results.push({ d: desc(el, "section", SECTIONS[kind].one), key: kind, status: "needs", reason: `${missing.length} of your ${list.length} saved entries weren't found among the ones already on the page; check it for missing entries` });
      }
    } else if (missing.length) {
      const blank = existing.filter((p) => !hasContent(p)).length;
      const panels = await ensurePanels(doc, kind, existing.length + Math.max(0, missing.length - blank), results.ctx);
      const open = panels.filter((p) => !hasContent(p));
      for (let i = 0; i < open.length && i < missing.length && !halted(results.ctx); i++) {
        await filler(results, open[i], panels.indexOf(open[i]), missing[i].entry);
      }
      if (open.length < missing.length) {
        const el = Object.values((panels[0] || { els: {} }).els).flat()[0] || addButton(doc, kind);
        if (el) results.push({ d: desc(el, "section", SECTIONS[kind].one), key: kind, status: "needs", reason: `Only ${panels.length} of your ${list.length} entries fit; add the rest yourself` });
      }
    }
    panelsOf(doc, kind).forEach((p) => Object.values(p.els).flat().forEach((x) => {
      results.handled.add(x);
      dateInputsUnder(x).forEach((y) => results.handled.add(y));
    }));
  }

  // ---------- the page ----------

  function websites(data, doc) {
    const p = data.profile || {};
    const hasLinkedIn = Array.from(doc.querySelectorAll("input")).some((i) => /linked ?in/i.test(`${i.id} ${labelOf(i)}`));
    const urls = [hasLinkedIn ? null : p.linkedin_url, p.github_url, p.portfolio_url, p.other_url].filter(Boolean);
    return Array.from(new Set(urls));
  }

  /** A date the form asks to be today's (the signature date of a self-identification form). */
  const TODAY_LABEL = /^(date|today ?s date|current date|date signed|signature date|date of signature)$/;

  function today(ctx) {
    const d = ctx.now ? new Date(ctx.now) : new Date();
    return { Month: String(d.getMonth() + 1).padStart(2, "0"), Day: String(d.getDate()).padStart(2, "0"), Year: String(d.getFullYear()) };
  }

  async function loneDates(doc, results, ctx) {
    const groups = new Set();
    for (const el of doc.querySelectorAll("input[data-automation-id^='dateSection']")) {
      if (results.handled.has(el)) continue;
      const g = el.closest("[data-automation-id^='formField-']") || el.closest("[role='group'], [data-automation-id='dateInputWrapper']") || el.parentElement;
      if (g) groups.add(g);
    }
    for (const g of groups) {
      if (halted(ctx)) return;
      const els = dateInputsUnder(g).filter((e) => fill.shown(e));
      if (!els.length) continue;
      els.forEach((e) => results.handled.add(e));
      const own = els[0].labels && els[0].labels[0];
      const field = g.querySelector("label, legend") || own;
      const named = labelOf(g);
      const label = cleanLabel(field ? field.textContent : "") || (/^current value is/i.test(named) ? "" : named);
      const parts = dateParts(els);
      const d = desc(parts.Month || els[0], "date", label, { els });
      if (els.some((e) => e.value)) {
        results.push({ d, key: "date", status: "kept" });
        continue;
      }
      const asked = words(text.display(label).replace(/\((mm.*|required|optional)\)|,\s*required\b|:/gi, " "));
      const signId = /date ?signed|signature ?date/i.test(`${g.getAttribute("data-automation-id") || ""} ${els[0].id}`);
      if (signId || TODAY_LABEL.test(asked)) {
        const want = {};
        for (const p of Object.keys(parts)) want[p] = today(ctx)[p];
        const ok = await setDate(parts, want, ctx);
        results.push(ok
          ? { d, key: "date", status: "review", value: [want.Month, want.Day, want.Year].filter(Boolean).join("/"), reason: "Today's date; check it" }
          : { d, key: "date", status: "needs", reason: "Workday wouldn't take the date as typed; type it yourself" });
      } else {
        results.push({ d, key: "date", status: d.required ? "needs" : "unmatched", reason: "A date this helper can't place; type it yourself" });
      }
    }
  }

  /** A question asked as separate checkboxes under one legend, where one answer is ticked (disability). */
  async function checkboxSets(doc, facts, results, ctx) {
    for (const set of doc.querySelectorAll("fieldset, [role='group']")) {
      if (halted(ctx)) return;
      const boxes = Array.from(set.querySelectorAll("input[type='checkbox']")).filter((b) => !b.name && !results.handled.has(b));
      if (boxes.length < 2 || set.querySelector("fieldset") || boxes.some((b) => b.closest("fieldset, [role='group']") !== set)) continue;
      const labels = boxes.map((b) => cleanLabel((b.labels && b.labels[0] && b.labels[0].textContent) || ""));
      const all = words(labels.join(" "));
      const key = /\bdisabilit/.test(all) ? "disability_status" : /\bveteran\b/.test(all) ? "veteran_status" : null;
      if (!key) continue;
      boxes.forEach((b) => results.handled.add(b));
      const legend = set.querySelector("legend");
      const d = desc(boxes[0], "checkboxes", cleanLabel((legend && legend.textContent) || "") || (key === "disability_status" ? "Disability" : "Veteran status"), {
        els: boxes, options: boxes.map((b, i) => ({ label: labels[i], value: labels[i], el: b })),
      });
      d.required = d.required || /[*✱]|\(\s*required\s*\)/i.test(d.label);
      d.filled = boxes.some((b) => b.checked);
      const r = await fill.fillOne(d, { key }, facts, ctx);
      results.push({ d, key, ...r });
    }
  }

  async function prompts(doc, facts, results, ctx) {
    for (const input of doc.querySelectorAll("input")) {
      if (halted(ctx)) return;
      if (!isPrompt(input) || results.handled.has(input) || !fill.shown(input)) continue;
      results.handled.add(input);
      const label = labelOf(input);
      const m = /\bskills?\b/.test(words(label)) ? { key: "skills" } : matcher.match(desc(input, "combobox", label, { id: input.id }));
      if (!m.key || m.key === "never" || m.key === "question") {
        const d = desc(input, "prompt", label);
        results.push(pills(input).length ? { d, key: null, status: "kept" } : { d, key: null, status: d.required ? "needs" : "unmatched", reason: d.required ? "Required, and not in your saved data" : undefined });
        continue;
      }
      results.push(await fillPrompt(input, label, m.key, options.factFor(m.key, facts), facts, ctx));
    }
  }

  /**
   * Fills what is Workday's own on this step. Answers {results, handled}:
   * results for the review panel, and every element it dealt with, which the
   * general fill then leaves alone.
   */
  async function fillWorkday(doc, data, facts, ctx = {}) {
    const results = [];
    results.handled = new Set();
    results.ctx = ctx;
    await fillSection(doc, "workExperience", entriesOf(data, "experience"), results, fillExperience);
    await fillSection(doc, "education", entriesOf(data, "education"), results, fillEducation);
    await fillSection(doc, "webAddress", websites(data, doc), results, async (res, panel, n, url) => {
      await panelText(res, panel, `Website ${n + 1}`, ["url"], url, "portfolio_url");
    });
    await prompts(doc, facts, results, ctx);
    await loneDates(doc, results, ctx);
    await checkboxSets(doc, facts, results, ctx);
    const out = results.filter((r) => r && r.d);
    for (const r of out) {
      if (r.status === "needs" && r.soft && !r.d.required) r.status = "unmatched";
      if (r.status === "filled" && facts.to_check && facts.to_check[r.key]) Object.assign(r, { status: "review", reason: facts.to_check[r.key] });
      if (["filled", "review", "needs", "question"].includes(r.status) && ctx.mark !== false) fill.mark(r.d, r.status);
    }
    return { results: out, handled: results.handled };
  }

  /**
   * Calls `onStep` each time the applicant reaches another step (the step's
   * name changes once Workday has drawn it). Answers a function that stops.
   */
  function followSteps(doc, onStep, { settle = 700, busy = () => false, name = stepName, from = name(doc) } = {}) {
    const W = doc.defaultView;
    let last = from;
    let timer = null;
    const check = () => {
      timer = null;
      const now = name(doc);
      if (!now || now === last) return;
      if (busy()) {
        timer = W.setTimeout(check, settle);
        return;
      }
      last = now;
      onStep(now);
    };
    const obs = new W.MutationObserver(() => {
      if (timer) W.clearTimeout(timer);
      timer = W.setTimeout(check, settle);
    });
    obs.observe(doc.body, { childList: true, subtree: true, characterData: true });
    timer = W.setTimeout(check, settle);
    return () => {
      obs.disconnect();
      if (timer) W.clearTimeout(timer);
    };
  }

  return { drawn, isWorkday, stepName, fillWorkday, followSteps, searchEnter, panelsOf, inPanel, addButton, isPrompt, entriesOf, bullets, squash, until, desc };
});
