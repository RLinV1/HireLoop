// Finds a hiring system's own account form on the page: Create Account
// (Workday, iCIMS, Taleo, SuccessFactors make you register before you
// apply) or Sign In. Pure reading: `find` takes scan()'s descriptors and
// answers which boxes take the email and which the password. main.js asks
// the service worker for the account (made and saved on the applicant's own
// server before anything is typed) and fills it with `fill`.
//
// It never presses anything itself and never touches a CAPTCHA or an emailed
// code. The filler ticks the terms box, and submit.js may press Create Account.
// A change-password form (current + new) is left alone.
(function (root, factory) {
  const req = typeof require === "function";
  const text = req ? require("./text.js") : root.__jfh.text;
  const api = factory(text, () => (req ? require("./code.js") : root.__jfh.code));
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { account: api });
})(globalThis, function (text, code) {
  "use strict";

  const { norm } = text;

  const CONFIRM = /\b(confirm|confirmation|verify|re ?enter|re ?type|retype|repeat|again)\b/;
  const CURRENT = /\b(current|old|existing)\b/;
  const NEW_PW = /\bnew\b/;
  const SIGN_UP = /\b(create (an |your |new )?account|create account|register|registration|sign ?up|new (user|candidate) account|join (now|us)?)\b/;
  const SIGN_IN = /\b(sign ?in|log ?in|login)\b/;
  const LOGIN = /\b(e ?mail|user ?name|user ?id|login( id| name)?)\b/;
  const NOT_LOGIN = /\b(opt|subscribe|newsletter|marketing|alerts?|referr|reference|emergency)\b/;

  function hay(d) {
    return norm([d.label, d.aria, d.name, d.id, d.placeholder, d.autocomplete, d.automation].filter(Boolean).join(" "));
  }

  /** The element that holds one account form, including Workday's dialogs. */
  function scopeOf(d, doc) {
    return d.el.form || d.el.closest("form, dialog, [role='form'], [role='dialog'], [data-automation-id='createAccountPage']") || doc;
  }

  function within(scope, d, doc) {
    return scope === doc || scope.contains(d.el) || d.el.form === scope;
  }

  /** The words of the buttons and headings that say what a form is for. */
  function purposeText(scope, doc) {
    const root = scope === doc ? doc.body || doc : scope;
    const picks = Array.from(root.querySelectorAll(
      "button, input[type=submit], input[type=button], [role=button], h1, h2, h3, legend, [data-automation-id]",
    )).filter((el) => !el.closest("#jfh-panel-host"));
    const buttons = [];
    const headings = [];
    for (const el of picks) {
      const t = norm(el.tagName === "INPUT" ? el.value : el.textContent || el.getAttribute("aria-label") || "");
      const auto = norm(el.getAttribute("data-automation-id") || "");
      if (/^H[1-3]$|^LEGEND$/.test(el.tagName)) headings.push(t);
      else if (el.tagName === "BUTTON" || el.tagName === "INPUT" || el.getAttribute("role") === "button") buttons.push(`${t} ${auto}`);
      else if (/button|submit|create|sign/.test(auto)) buttons.push(`${t} ${auto}`);
    }
    return { buttons, headings };
  }

  /**
   * The account form on the page, or null. Answers {mode, login, confirmLogin,
   * passwords, scope}: mode "signup" or "signin" (or "change", left alone);
   * login and confirmLogin are descriptors for the email boxes; passwords
   * every password box of the form, the confirm box included.
   */
  function find(fields, doc) {
    const passwords = fields.filter((d) => d.kind === "password");
    if (!passwords.length) return null;
    const scope = scopeOf(passwords[0], doc);
    const pws = passwords.filter((d) => within(scope, d, doc));
    const hays = pws.map(hay);

    if (hays.some((h) => CURRENT.test(h)) && hays.some((h) => NEW_PW.test(h) || CONFIRM.test(h))) {
      return { mode: "change", login: null, confirmLogin: null, passwords: pws, scope };
    }

    const logins = fields.filter((d) => within(scope, d, doc) && d.kind !== "password"
      && (d.kind === "email" || ((d.kind === "text" || d.kind === "combobox") && LOGIN.test(hay(d))))
      && !NOT_LOGIN.test(hay(d)) && !code().isCodeBox(d.el));
    const login = logins.find((d) => !CONFIRM.test(hay(d))) || null;
    const confirmLogin = logins.find((d) => d !== login && CONFIRM.test(hay(d))) || null;

    let mode = null;
    const autos = pws.map((d) => (d.autocomplete || "").toLowerCase());
    if (pws.length >= 2 || hays.some((h) => CONFIRM.test(h)) || autos.includes("new-password")) mode = "signup";
    else if (hays.some((h) => SIGN_UP.test(h))) mode = "signup";
    else if (autos.includes("current-password")) mode = "signin";
    else {
      const { buttons, headings } = purposeText(scope, doc);
      const up = (list) => list.some((t) => SIGN_UP.test(t));
      const inn = (list) => list.some((t) => SIGN_IN.test(t) && !SIGN_UP.test(t));
      // A form's own button says it best; a page heading next; one password
      // box with nothing else to go on is a sign-in.
      if (up(buttons) && !inn(buttons)) mode = "signup";
      else if (inn(buttons) && !up(buttons)) mode = "signin";
      else if (up(headings) && !inn(headings)) mode = "signup";
      else mode = "signin";
    }
    return { mode, login, confirmLogin, passwords: pws, scope };
  }

  /** The longest password every box of the form takes (its maxlength), or null. */
  function maxLength(found) {
    const caps = found.passwords.map((d) => d.el.maxLength).filter((n) => Number.isFinite(n) && n > 0);
    return caps.length ? Math.min(...caps) : null;
  }

  /**
   * Types the account into the form. `setText` is the filler's typing.
   * Answers one result per box, in the panel's shape: {d, key, status, value, reason}.
   * The password is never put in a result: the panel shows dots.
   */
  function fill(found, account, setText) {
    const results = [];
    for (const d of [found.login, found.confirmLogin].filter(Boolean)) {
      const now = (d.el.value || "").trim();
      if (!now) {
        setText(d.el, account.login);
        results.push({ d, key: "account_login", status: "filled", value: account.login });
      } else if (now.toLowerCase() === account.login.toLowerCase()) {
        results.push({ d, key: "account_login", status: "kept" });
      } else {
        results.push({ d, key: "account_login", status: "review", value: now,
          reason: `This box already had an email; your saved account uses ${account.login}` });
      }
    }
    for (const d of found.passwords) {
      if (d.el.value) {
        results.push({ d, key: "account_password", status: "kept" });
        continue;
      }
      if (d.el.maxLength > 0 && account.password.length > d.el.maxLength) {
        // The site's saved password is longer than this box takes: typing it
        // would cut it, and the site would keep a password nobody saved.
        results.push({ d, key: "account_password", status: "needs",
          reason: `Your saved password for this site is longer than this box allows (${d.el.maxLength}); see the Password Manager in HireLoop` });
        continue;
      }
      setText(d.el, account.password);
      results.push({ d, key: "account_password", status: d.el.value === account.password ? "filled" : "needs",
        value: "••••••••", reason: d.el.value === account.password ? "" : "This box wouldn't take the password; copy it from HireLoop" });
    }
    return results;
  }

  function typedIn(found) {
    if (!found || found.mode !== "signup" || !found.login) return null;
    const login = (found.login.el.value || "").trim();
    if (found.confirmLogin && found.confirmLogin.el.value.trim().toLowerCase() !== login.toLowerCase()) return null;
    const [password, ...rest] = found.passwords.map((d) => d.el.value);
    return login && password && rest.every((p) => p === password) ? { login, password } : null;
  }

  function sameAccount(a, b) {
    return b && a.password === b.password && a.login.toLowerCase() === b.login.toLowerCase();
  }

  function registrationWords(control) {
    return norm([control?.textContent, control?.getAttribute("aria-label"), control?.value,
      control?.getAttribute("data-automation-id")].filter(Boolean).join(" "));
  }

  function locallyValid(scope) {
    return !scope.matches("form:invalid") && !scope.querySelector(
      "input:invalid, select:invalid, textarea:invalid, input[type='checkbox'][aria-required='true']:enabled:not(:checked)",
    );
  }

  function watch(doc, account, { read, isSubmitControl, onTyped, trusted = (e) => e.isTrusted }) {
    let last = account;
    let saving = null;
    let next = null;
    const save = async (now) => {
      if (!now) return;
      if (saving) {
        next = sameAccount(now, saving) ? null : now;
        return;
      }
      if (sameAccount(now, last)) return;
      saving = now;
      try {
        if ((await onTyped(now))?.ok) last = now;
      } catch {
        // An identical edit can be retried after a failed save.
      } finally {
        saving = null;
        const queued = next;
        next = null;
        if (queued) void save(queued);
      }
    };
    const onClick = (event) => {
      if (!trusted(event) || !event.target?.closest) return;
      const el = event.target.closest("button, input, a, [role='button']");
      if (!el || event.defaultPrevented || !isSubmitControl(el) || !SIGN_UP.test(registrationWords(el))) return;
      // Native submit controls go through the validated submit event.
      if (el.form && (el.type === "submit" || el.type === "image")) return;
      const found = read();
      const scope = found?.scope;
      if (!scope || scope === doc || !scope.contains(el) || !locallyValid(scope)) return;
      void save(typedIn(found));
    };
    const onSubmit = (event) => {
      if (!trusted(event)) return;
      const found = read();
      const scope = found?.scope;
      if (!scope || scope !== event.target || !scope.matches("form") || !locallyValid(scope)) return;
      const said = registrationWords(event.submitter);
      if (SIGN_IN.test(said) && !SIGN_UP.test(said)) return;
      void save(typedIn(found));
    };
    doc.addEventListener("click", onClick, true);
    doc.addEventListener("submit", onSubmit, true);
    return () => {
      next = null;
      doc.removeEventListener("click", onClick, true);
      doc.removeEventListener("submit", onSubmit, true);
    };
  }

  return { find, fill, watch, maxLength, CONFIRM, SIGN_UP, SIGN_IN };
});
