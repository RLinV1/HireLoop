(function (root, factory) {
  const api = factory((name) => (typeof require === "function" ? require(`./${name}.js`) : root.__jfh[name]));
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { answers: api });
})(globalThis, function (dep) {
  "use strict";

  const MAX_ANSWERS = 300;
  const MAX_QUESTION = 2000;
  const MAX_ANSWER = 20000;

  const NEVER_KEYS = new Set([
    "never", "race", "hispanic_latino", "gender", "sexual_orientation", "transgender", "pronouns", "disability_status", "veteran_status",
  ]);
  const NEVER_VIA = new Set(["personal", "signature", "bot-trap"]);

  const SENSITIVE = new RegExp(
    "\\b(" + [
      "passwords?", "passcodes?", "pin", "one time (code|passcode)", "otp", "verification code", "security code", "2fa", "mfa",
      "ssn", "social security", "social insurance", "national (id|identity|identification|insurance)", "government id",
      "tax (id|identification)", "identification number", "id number", "passport", "driver'?s? licen[cs]e", "driving licen[cs]e",
      "date of birth", "birth ?date", "birthday", "bday", "dob", "born",
      "bank", "routing", "iban", "swift (code|bic)", "sort code", "account number", "card number", "cardholder", "cvv", "cvc", "cc (number|csc|exp|name|type)", "expiry", "expiration date",
      "captcha", "recaptcha", "hcaptcha", "turnstile", "search",
      "race", "racial", "ethnic(ity|ities)?", "hispanic", "latin[oax]", "gender", "sex", "sexual", "orientation", "transgender", "trans", "pronouns?",
      "disabilit(y|ies)", "disabled", "veteran", "military", "armed forces", "age",
      "self ?identif\\w*", "voluntary", "eeo", "equal employment", "demographic", "cc ?305",
    ].join("|") + ")\\b",
  );
  function sensitiveText(...parts) {
    const { norm } = dep("text");
    return SENSITIVE.test(norm(parts.filter(Boolean).join(" ")));
  }

  function question(d) {
    const { display } = dep("text");
    return display(d.label || d.aria || d.placeholder || d.name || "").slice(0, MAX_QUESTION);
  }

  function sensitiveField(d) {
    if (dep("code").isCodeBox(d.el)) return true;
    const { match } = dep("matcher");
    const m = match(d);
    if (NEVER_KEYS.has(m.key) || NEVER_VIA.has(m.via)) return true;
    return sensitiveText(d.label, d.aria, d.section, d.name, d.id, d.placeholder, d.automation, d.autocomplete);
  }

  const labels = (els) => els.map((e) => dep("text").cleanLabel(e.textContent || "")).filter(Boolean);

  function pickedOptions(d) {
    if (d.kind === "radio" || d.kind === "checkboxes") return d.options.filter((o) => o.el.checked).map((o) => o.label);
    if (d.kind === "buttons") return d.options.filter((o) => o.el.getAttribute("aria-pressed") === "true" || /\b(active|selected|is-selected|checked)\b/.test(o.el.className)).map((o) => o.label);
    return [];
  }

  function comboText(el) {
    if (el.value && el.value.trim()) return [el.value.trim()];
    const box = el.closest("[class*='container'], [class*='control']") || el.parentElement;
    return box ? labels(Array.from(box.querySelectorAll("[class*='singleValue'], [class*='single-value'], [class*='multiValue'], [class*='multi-value']"))) : [];
  }
  function valueOf(d) {
    const el = d.el;
    let out = [];
    switch (d.kind) {
      case "password":
        return null;
      case "file":
        out = Array.from(el.files || []).map((f) => f.name);
        break;
      case "select":
        out = Array.from(el.selectedOptions || []).filter((o) => o.value || el.multiple).map((o) => dep("text").cleanLabel(o.textContent || ""));
        if (!el.multiple && !d.filled) out = [];
        break;
      case "radio":
      case "checkboxes":
      case "buttons":
        out = pickedOptions(d);
        break;
      case "checkbox":
        out = el.checked ? ["Yes"] : [];
        break;
      case "combobox":
        out = d.filled ? comboText(el) : [];
        break;
      case "listbox":
        out = d.filled ? [dep("text").cleanLabel(el.textContent || "")] : [];
        break;
      case "editable":
        out = [dep("text").cleanLabel(el.textContent || "")];
        break;
      default:
        out = [String(el.value || "").trim()];
    }
    out = out.map((v) => String(v).slice(0, MAX_ANSWER)).filter((v) => v.trim());
    if (!out.length) return null;
    return out.length === 1 ? out[0] : out;
  }
  function read(doc, written) {
    const { scan } = dep("scan");
    const answers = [];
    const asked = new Set();
    for (const d of scan(doc)) {
      if (!d.el || d.siteAutofill || d.kind === "password") continue;
      const q = question(d);
      if (!q || sensitiveField(d)) continue;
      asked.add(q);
      if (answers.length >= MAX_ANSWERS) continue;
      const answer = valueOf(d);
      if (answer == null) continue;
      answers.push({ question: q, answer, ai: Boolean(written && written.has(d.el)) });
    }
    return { answers, asked };
  }

  const collect = (doc, written) => read(doc, written).answers;

  const RESTORABLE = new Set(["textarea", "editable", "text"]);
  function restore(doc, saved, { fillAnswer, written, isBot }) {
    const { scan } = dep("scan");
    const free = scan(doc).filter((d) => d.el && !d.filled && !d.siteAutofill && RESTORABLE.has(d.kind)
      && ![d.label, d.aria, d.placeholder].some((t) => isBot(t)) && question(d) && !sensitiveField(d));
    let n = 0;
    for (const item of clean(saved)) {
      if (typeof item.answer !== "string") continue;
      const at = free.findIndex((d) => question(d) === item.question);
      if (at < 0) continue;
      const d = free[at];
      if (!fillAnswer(d, item.answer)) continue;
      free.splice(at, 1);
      if (item.ai && written) written.add(d.el);
      n++;
    }
    return n;
  }
  function attachedNow(results) {
    const state = { resume: null, letter: null };
    const held = (r) => {
      const f = r.d.el.files && r.d.el.files[0];
      return Boolean(f) && f.name === r.value;
    };
    const note = (name, value) => {
      if (value === false) {
        if (state[name] === null) state[name] = false;
      } else state[name] = value;
    };
    for (const r of results || []) {
      if (!r.d || !r.d.el || !r.d.el.isConnected) continue;
      if (r.key === "resume" && r.status === "filled") note("resume", held(r));
      else if (r.key === "cover_letter_file" && r.status === "filled" && r.letter) note("letter", held(r) ? r.letter.id : false);
      else if (r.key === "cover_letter" && r.status === "review" && r.letter) note("letter", String(r.d.el.value || "").trim() ? r.letter.id : false);
    }
    return state;
  }

  const DRAFT_MS = 3000;
  function autosave(doc, { send, written, delay = DRAFT_MS, trusted = (e) => e.isTrusted }) {
    const win = doc.defaultView;
    const seen = new Set();
    let last = JSON.stringify([[], []]);
    let timer = null;
    let busy = false;
    let again = false;
    async function flush() {
      if (busy) {
        again = true;
        return;
      }
      busy = true;
      try {
        const { answers, asked } = read(doc, written);
        const now = new Set(answers.map((a) => a.question));
        const emptied = [...seen].filter((q) => asked.has(q) && !now.has(q));
        const key = JSON.stringify([answers, emptied]);
        if (key === last) return;
        if (await send({ answers, emptied })) {
          last = key;
          now.forEach((q) => seen.add(q));
          emptied.forEach((q) => seen.delete(q));
        }
      } catch {
        last = "";
      } finally {
        busy = false;
      }
      if (again) {
        again = false;
        await flush();
      }
    }
    const later = () => {
      win.clearTimeout(timer);
      timer = win.setTimeout(flush, delay);
    };
    const typed = (event) => {
      if (trusted(event)) later();
    };
    const leaving = () => {
      win.clearTimeout(timer);
      flush();
    };
    const hidden = () => {
      if (doc.visibilityState === "hidden") leaving();
    };
    doc.addEventListener("input", typed, true);
    doc.addEventListener("change", typed, true);
    doc.addEventListener("visibilitychange", hidden, true);
    win.addEventListener("pagehide", leaving, true);
    later();
    return () => {
      win.clearTimeout(timer);
      doc.removeEventListener("input", typed, true);
      doc.removeEventListener("change", typed, true);
      doc.removeEventListener("visibilitychange", hidden, true);
      win.removeEventListener("pagehide", leaving, true);
    };
  }
  function starts(results, account) {
    if (account) return false;
    return (results || []).filter((r) => r.d && r.d.kind !== "file" && r.d.kind !== "password").length >= 2;
  }
  function clean(list) {
    const out = [];
    for (const item of Array.isArray(list) ? list : []) {
      if (out.length >= MAX_ANSWERS) break;
      if (!item || typeof item.question !== "string") continue;
      const q = item.question.replace(/\s+/g, " ").trim().slice(0, MAX_QUESTION);
      const given = Array.isArray(item.answer) ? item.answer : [item.answer];
      const a = given.filter((v) => typeof v === "string" && v.trim()).map((v) => v.slice(0, MAX_ANSWER));
      if (!q || !a.length || sensitiveText(q)) continue;
      out.push({ question: q, answer: Array.isArray(item.answer) ? a : a[0], ai: item.ai === true });
    }
    return out;
  }
  function keyed(list) {
    const seen = new Map();
    return list.map((item) => {
      const n = seen.get(item.question) || 0;
      seen.set(item.question, n + 1);
      return [`${n}\u0000${item.question}`, item];
    });
  }
  function merge(earlier, latest) {
    const all = new Map(keyed(earlier || []));
    for (const [key, item] of keyed(latest || [])) all.set(key, item);
    return Array.from(all.values()).slice(-MAX_ANSWERS);
  }

  return { collect, read, restore, attachedNow, autosave, clean, merge, starts, sensitiveText, MAX_ANSWERS, DRAFT_MS };
});
