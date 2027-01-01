(function (root, factory) {
  const req = typeof require === "function";
  const deps = {
    options: req ? require("./options.js") : root.__jfh.options,
    scan: req ? require("./scan.js") : root.__jfh.scan,
    fill: req ? require("./fill.js") : root.__jfh.fill,
    workday: req ? require("./workday.js") : root.__jfh.workday,
  };
  const api = factory(deps);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { smartrecruiters: api });
})(globalThis, function (deps) {
  "use strict";

  const { options, scan, fill, workday } = deps;
  const { entriesOf, bullets, squash, until, desc } = workday;
  const LIST_MS = 5000;
  const SAVE_MS = 5000;
  const DRAW_MS = 3000;
  const UPLOAD_MS = 15000;
  const REFUSED_MS = 1000;

  const SECTIONS = {
    experience: {
      name: "Work experience",
      add: "add-experience",
      form: "experience-edit-form",
      save: "experience-save",
      saved: "experience-entry-title",
      complete: (e) => Boolean(e.title && e.start_month && (e.end_kind === "present" || e.end_month)),
      title: (e) => e.title,
      label: (e) => [e.title, e.organization].filter(Boolean).join(" at "),
      fill: fillExperience,
    },
    education: {
      name: "Education",
      add: "add-education",
      form: "education-edit-form",
      save: "education-save",
      saved: "education-entry-institution",
      complete: (e) => Boolean(e.organization || e.title),
      title: (e) => e.organization || e.title,
      label: (e) => e.organization || e.title,
      fill: fillEducation,
    },
  };
  const FORMS = new Set(Object.values(SECTIONS).map((s) => s.form));

  function isSmartRecruiters(doc) {
    const at = doc.location || {};
    return /(^|\.)(smartrecruiters\.com|smartr\.me)$/.test(at.hostname || "") && /^\/oneclick-ui\//.test(at.pathname || "");
  }

  const stepName = (doc) => (doc.querySelector("sr-screening-questions-form") ? "questions" : null);

  const named = (el) => el.getAttribute("data-test") || "";
  const every = (doc, name) => scan.allElements(doc).filter((el) => named(el) === name);
  const one = (doc, name) => every(doc, name)[0] || null;
  const within = (el) => (el ? [el, ...(el.shadowRoot ? scan.allElements(el.shadowRoot) : []), ...scan.allElements(el)] : []);
  const inside = (el, test) => within(el).find(test) || null;
  const field = (el) => inside(el, (n) => n.tagName === "TEXTAREA" || (n.tagName === "INPUT" && n.type === "text"));
  const halted = (ctx) => Boolean(ctx.stopped && ctx.stopped());

  function above(el, test) {
    for (let n = el; n; n = n.parentNode || n.host) if (n.nodeType === 1 && test(n)) return n;
    return null;
  }

  const inPanel = (el) => Boolean(above(el, (n) => FORMS.has(named(n))));

  function type(el, value) {
    fill.fire(el, "focus", "FocusEvent", { bubbles: false });
    fill.fire(el, "focusin", "FocusEvent");
    fill.typeInto(el, value);
  }

  function leave(el) {
    fill.fire(el, "change");
    fill.fire(el, "blur", "FocusEvent", { bubbles: false });
    fill.fire(el, "focusout", "FocusEvent");
  }

  const shownValue = (el) => el.getAttribute("value") || "";

  const optionText = (option) => {
    const root = option.getRootNode();
    return (option.textContent.trim() || (root.host ? root.host.textContent : "")).replace(/\s+/g, " ").trim();
  };

  async function pickFrom(el, value, ctx, choose) {
    const box = inside(el, (n) => n.tagName === "SPL-AUTOCOMPLETE");
    const input = box && field(box);
    if (!input || halted(ctx)) return false;
    type(input, value);
    const pick = () => {
      const list = within(box).filter((n) => n.getAttribute("role") === "option");
      const index = choose(list.map(optionText));
      return index >= 0 ? list[index] : null;
    };
    const option = await until(ctx, pick, LIST_MS);
    if (option && fill.safeClick(option) && (await until(ctx, () => shownValue(box), DRAW_MS))) return true;
    fill.typeInto(input, "");
    leave(input);
    return false;
  }

  const asTyped = (value) => (labels) => labels.findIndex((l) => l.toLowerCase() === String(value).replace(/\s+/g, " ").trim().toLowerCase());
  const asPlace = (value, facts) => (labels) => options.choose("location", value, labels.map((label) => ({ label: /cannot find your city/i.test(label) ? "" : label })), facts);

  function dateEnter(input) {
    if (!input || input.tagName !== "INPUT" || input.form || !above(input, (n) => n.tagName === "SPL-DATE-FIELD") || !inPanel(input)) return false;
    fill.fire(input, "keydown", "KeyboardEvent", { key: "Enter", code: "Enter", keyCode: 13 });
    return true;
  }

  async function setDate(el, value, ctx) {
    const box = inside(el, (n) => n.tagName === "SPL-DATE-FIELD");
    const input = box && field(box);
    if (!input || !value || halted(ctx)) return false;
    const day = `${String(value).slice(0, 7)}-01`;
    type(input, day);
    if (!dateEnter(input)) return false;
    leave(input);
    const [year, month] = day.split("-").map(Number);
    return Boolean(await until(ctx, () => {
      const got = new Date(shownValue(box));
      return got.getFullYear() === year && got.getMonth() === month - 1;
    }, DRAW_MS));
  }

  function setBox(el, value) {
    const input = field(el);
    if (input && value) fill.setText(input, fill.cutTo(String(value), input.maxLength));
  }

  async function fillExperience(doc, e, facts, ctx) {
    const missed = [];
    if (!(await pickFrom(one(doc, "job-title-autocomplete"), e.title, ctx, asTyped(e.title)))) missed.push("Title");
    if (e.organization && !(await pickFrom(one(doc, "company-autocomplete"), e.organization, ctx, asTyped(e.organization)))) missed.push("Company");
    if (e.location) await pickFrom(one(doc, "experience-form-location"), e.location, ctx, asPlace(e.location, facts));
    setBox(one(doc, "experience-description"), bullets(e));
    if (!(await setDate(one(doc, "experience-date-from"), e.start_month, ctx))) missed.push("From");
    if (e.end_kind === "present") {
      const now = inside(one(doc, "experience-current"), (n) => n.tagName === "INPUT" && n.type === "checkbox");
      if (!now || !fill.check(now)) missed.push("I currently work here");
    } else if (!(await setDate(one(doc, "experience-date-to"), e.end_month, ctx))) missed.push("To");
    return missed;
  }

  async function fillEducation(doc, e, facts, ctx) {
    const missed = [];
    const school = e.organization || e.title;
    if (!(await pickFrom(one(doc, "institution-autocomplete"), school, ctx, asTyped(school)))) missed.push("Institution");
    setBox(one(doc, "education-major"), e.field_of_study);
    setBox(one(doc, "education-degree"), e.degree);
    if (e.location) await pickFrom(one(doc, "education-form-location"), e.location, ctx, asPlace(e.location, facts));
    if (e.start_month && !(await setDate(one(doc, "education-date-from"), e.start_month, ctx))) missed.push("From");
    if (e.end_month && !(await setDate(one(doc, "education-date-to"), e.end_month, ctx))) missed.push("To");
    return missed;
  }

  const savedNames = (doc, section) => every(doc, section.saved).map((el) => {
    const copy = el.cloneNode(true);
    copy.querySelectorAll("[data-test$='-date']").forEach((n) => n.remove());
    return squash(copy.textContent);
  });

  const blank = (form) => within(form).every((n) => !/^(INPUT|TEXTAREA)$/.test(n.tagName) || (n.type === "checkbox" ? !n.checked : n.type === "number" || !n.value.trim()));

  const press = (el) => {
    const button = inside(el, (n) => n.tagName === "BUTTON");
    return Boolean(button && button.type === "button" && !button.disabled && fill.safeClick(button));
  };

  async function fillSection(doc, kind, list, facts, ctx, results) {
    const section = SECTIONS[kind];
    const add = one(doc, section.add);
    const open = () => one(doc, section.form);
    if (!list.length || (!add && !open())) return;
    const note = (status, reason, label = section.name, value) => {
      const el = field(open()) || one(doc, section.add) || add || open();
      results.push({ d: desc(el, "section", label), key: kind, status, reason, value });
    };
    if (open() && !blank(open())) return note("needs", "An entry is open here. Save or cancel it, then press Fill again");

    const saved = savedNames(doc, section);
    const mine = list.map((e) => ({ e, name: squash(section.title(e)) }));
    const left = mine.filter(({ name }) => {
      const at = saved.indexOf(name);
      if (at >= 0) saved.splice(at, 1);
      return at < 0;
    });
    if (left.length < mine.length) note("kept");
    if (!left.length) return;
    if (saved.length) return note("needs", `${left.length} of your ${list.length} saved entries aren't among the ones already here. Add the missing ones yourself`);

    left.sort((a, b) => section.complete(b.e) - section.complete(a.e));
    for (const [n, { e }] of left.entries()) {
      if (halted(ctx)) return;
      const label = `${section.name}: ${section.label(e) || "Untitled"}`;
      const more = left.length - n - 1;
      const rest = more ? ` Then press Fill again for the other ${more}` : "";
      if (!open() && !press(one(doc, section.add))) return note("needs", "Couldn't open a new entry. Add it yourself", label);
      if (!(await until(ctx, open, DRAW_MS))) return note("needs", "Couldn't open a new entry. Add it yourself", label);
      const missed = await section.fill(doc, e, facts, ctx);
      if (halted(ctx)) return;
      if (missed.length) return note("needs", `Fill in ${missed.join(", ")}, then press Save on this entry.${rest}`, label);
      if (!press(one(doc, section.save)) || !(await until(ctx, () => !open(), SAVE_MS))) return note("needs", `Check this entry and press Save.${rest}`, label);
      note("filled", undefined, label, "Added");
    }
  }

  function countryCode(doc, facts, results) {
    if (facts.phone_country && facts.phone_country !== "+1") return;
    for (const phone of scan.allElements(doc).filter((n) => n.tagName === "SPL-PHONE-FIELD")) {
      const list = inside(phone, (n) => n.tagName === "SPL-SELECT");
      const button = list && inside(list, (n) => n.tagName === "BUTTON" && n.getAttribute("role") === "combobox");
      if (!button || !["US", "CA"].includes(shownValue(list))) continue;
      results.handled.add(button);
      results.push({ d: desc(button, "listbox", "Country code"), key: "phone_country", status: "kept" });
    }
  }

  async function files(doc, facts, ctx, results) {
    const file = (n) => n.tagName === "INPUT" && n.type === "file";
    const parser = inside(one(doc, "apply-with-resume-container"), file);
    if (parser) results.handled.add(parser);
    const input = inside(one(doc, "resume-upload"), file);
    if (!input) return;
    results.handled.add(input);
    const d = desc(input, "file", "Resume *");
    results.push({ d, key: "resume", ...(await fill.fillOne(d, { key: "resume" }, facts, ctx)) });
  }

  async function checkResume(doc, results, ctx = {}) {
    const row = results.find((r) => r.key === "resume" && ["filled", "kept"].includes(r.status));
    const box = row && one(doc, "resume-upload");
    if (!box || halted(ctx)) return;
    const ended = await until(ctx, () => !box.hasAttribute("disabled"), UPLOAD_MS);
    const refused = await until(ctx, () => scan.allElements(doc).some((n) => n.tagName === "SPL-DIALOG" && n.hasAttribute("open")), REFUSED_MS);
    if (halted(ctx)) return;
    if (ended && !refused) return;
    Object.assign(row, { status: "needs", value: undefined, reason: refused
      ? "The site didn't take your resume. Close its message, delete the file in the Resume box, then attach it again"
      : "The site is still uploading your resume. Check it before you go on" });
    markAll([row], ctx);
  }

  function markAll(results, ctx) {
    if (ctx.mark !== false) results.filter((r) => ["filled", "needs"].includes(r.status)).forEach((r) => fill.mark(r.d, r.status));
  }

  async function fillSmartRecruiters(doc, data, facts, ctx = {}) {
    const results = [];
    results.handled = new Set();
    await files(doc, facts, ctx, results);
    countryCode(doc, facts, results);
    markAll(results, ctx);
    return { results, handled: results.handled };
  }

  async function fillEntries(doc, data, facts, ctx = {}) {
    const results = [];
    for (const kind of Object.keys(SECTIONS)) {
      if (!halted(ctx)) await fillSection(doc, kind, entriesOf(data, kind), facts, ctx, results);
    }
    markAll(results, ctx);
    return results;
  }

  return { isSmartRecruiters, stepName, fillSmartRecruiters, fillEntries, checkResume, inPanel };
});
