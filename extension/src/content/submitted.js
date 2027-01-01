// Auto-track (openspec/specs/extension-autofill): tells when the applicant's
// own Submit went through, so the job lands on their applications tracker
// as Applied. It only watches: it never presses Submit or anything else
// (Auto Apply's Submit for me is src/content/submit.js, and arms this watch).
// Pure helpers plus a watcher; the service worker loads the helpers too
// (importScripts) to read a page it reached after a full-page submit.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { submitted: api });
})(globalThis, function () {
  "use strict";

  // What hiring systems say once an application is in. Checked only after
  // the applicant pressed a submit control themselves, and only when the
  // page didn't already say it before that press.
  const PHRASES = [
    /\bthank(s| you) for (applying|your (application|submission)|submitting|(completing|sending)( us| in)? your application|taking the time to apply)\b/i,
    /\bapplication (has been |was )?(successfully )?(submitted|received|sent)\b/i,
    /\b(we('ve| have)|we) (successfully )?(received|got) your application\b/i,
    /\byour application (has been|was|is) (successfully )?(submitted|sent|received|complete)\b/i,
    /\byour (submission|application( (for|to) [^.!?]{1,120}?)?) (has been|has now been|was|is now) (successfully )?(submitted|sent|received)\b/i,
    /\byour application is (in[.!]|on its way\b)/i,
    /\bsuccessfully (submitted|applied|completed your application)\b/i,
    /\byou('ve| have) (successfully )?applied\b(?! to \d)/i,
  ];

  const LATER = /\b(if|once|when|after|until|unless|before)\b[^.!?\n]*/gi;

  // Addresses hiring systems move to once the application is in.
  const PATHS = [
    { host: /(^|\.)greenhouse\.io$/, path: /\/confirmation\b|application_confirmation/i },
    { host: /(^|\.)lever\.co$/, path: /\/thanks\/?$/i },
    { host: /(^|\.)ashbyhq\.com$/, path: /\/application\/(success|submitted)\b/i },
    { host: /\.myworkdayjobs\.com$|\.myworkdaysite\.com$/, path: /\/(applicationSubmitted|submitted)\b/i },
    { host: /(^|\.)rippling\.com$/, path: /\/apply\/?\?(.*&)?step=confirmation(&|$)/i },
    { host: /(^|\.)smartrecruiters\.com$/, path: /\/(confirmation|thank-?you)\b/i },
  ];

  function said(text) {
    return saidCount(text) > 0;
  }

  /** How many times the page's words say the application went in. */
  function saidCount(text) {
    const t = String(text || "").replace(/\u2019/g, "'").replace(LATER, " ").replace(/\s+/g, " ");
    let n = 0;
    for (const re of PHRASES) n += (t.match(new RegExp(re.source, "gi")) || []).length;
    return n;
  }

  function hostOf(url) {
    try {
      return new URL(url).hostname;
    } catch {
      return "";
    }
  }

  /** Two addresses name the same page: the fragment doesn't count. */
  function samePage(a, b) {
    try {
      const x = new URL(a);
      const y = new URL(b);
      x.hash = "";
      y.hash = "";
      return x.href === y.href;
    } catch {
      return false;
    }
  }

  function confirmedUrl(url) {
    try {
      const u = new URL(url);
      return PATHS.some((p) => p.host.test(u.hostname) && p.path.test(u.pathname + u.search));
    } catch {
      return false;
    }
  }

  /**
   * Whether a page reached after the applicant's submit says the
   * application went in: its address, or its words. `before` is the page's
   * text when they pressed Submit (in the same page); only words it didn't
   * already have then count, so help text such as "once you've
   * successfully submitted" never reads as a confirmation.
   */
  function isConfirmation({ url, text, before }) {
    if (url && confirmedUrl(url)) return true;
    const now = saidCount(text);
    if (!now) return false;
    return before == null || now > saidCount(before);
  }

  /**
   * The service worker's check of one frame of the tab after the
   * applicant's submit, when the content script that saw the press may be
   * gone (a full-page submit). `frame` is {url, text, frameId}; `attempt` is
   * what the press noted: {url, count, top} (the pressing frame's address,
   * how often its words already said "submitted" then, and the tab's
   * address). Words count only on the page that was pressed when it now
   * says it more often than before, or on a page of the same site (or the
   * tab itself) that the tab moved to since. Another site's frame (an ad, a
   * widget) never counts by its words.
   */
  function frameConfirms(frame, attempt) {
    if (!frame) return false;
    if (frame.url && confirmedUrl(frame.url)) return true;
    const now = saidCount(frame.text);
    if (!now) return false;
    if (!attempt || !attempt.url) return false;
    if (samePage(frame.url, attempt.url)) return now > (Number(attempt.count) || 0);
    if (frame.frameId === 0 && attempt.top && !samePage(frame.url, attempt.top)) return true;
    return hostOf(frame.url) !== "" && hostOf(frame.url) === hostOf(attempt.url);
  }

  /**
   * The posting's own link for an application form's address, so the form,
   * its later steps and the posting are one job on the tracker: Lever's
   * /apply, Ashby's /application and Workday's /apply/... come off; query
   * and fragment are kept for the server's own matching rules.
   */
  function postingUrl(url) {
    let u;
    try {
      u = new URL(url);
    } catch {
      return String(url || "");
    }
    if (/(^|\.)lever\.co$/.test(u.hostname)) u.pathname = u.pathname.replace(/\/apply\/?$/i, "");
    else if (/(^|\.)ashbyhq\.com$/.test(u.hostname)) u.pathname = u.pathname.replace(/\/application(\/.*)?$/i, "");
    else if (/\.myworkdayjobs\.com$|\.myworkdaysite\.com$/.test(u.hostname)) u.pathname = u.pathname.replace(/\/apply(\/.*)?$/i, "");
    u.hash = "";
    return u.href;
  }

  /** The job to track: never blank, as the server refuses a blank one. */
  function trackedJob(job, url) {
    let host = "";
    try {
      host = new URL(url).hostname;
    } catch {
      host = "";
    }
    return {
      url: postingUrl(url),
      company: String((job && job.company) || host || "Unknown company").trim().slice(0, 200),
      title: String((job && job.title) || "Job application").trim().slice(0, 300),
    };
  }

  const WATCH_MS = 90 * 1000;

  /**
   * Watches `doc` for the applicant's own submit: a trusted click on a
   * control `isSubmitControl` names, or a trusted form submit. Each one
   * calls `onAttempt()` and then watches the page (its words and address)
   * for WATCH_MS; `onAttempt` gets {count}: how often the page's words
   * already said the application went in. `onConfirmed()` is called once when it says the
   * application went in. Answers a function that stops watching. `trusted`
 * is for tests: only a person's own click or submit counts.
   */
  function watch(doc, { isSubmitControl, onAttempt, onConfirmed, now = () => Date.now(), trusted = (e) => e.isTrusted }) {
    const win = doc.defaultView;
    let until = 0;
    let before = null;
    let done = false;
    let observer = null;
    let timer = null;

    const textOf = () => (doc.body && (doc.body.innerText || doc.body.textContent)) || "";

    function check() {
      if (done || now() > until) return stopLooking();
      if (isConfirmation({ url: win.location.href, text: textOf(), before })) {
        done = true;
        stopLooking();
        onConfirmed();
      }
    }

    function stopLooking() {
      if (observer) observer.disconnect();
      if (timer) win.clearInterval(timer);
      observer = null;
      timer = null;
    }

    function arm() {
      if (done) return;
      if (!until || now() > until) before = textOf();
      until = now() + WATCH_MS;
      onAttempt({ count: saidCount(before) });
      if (!observer && win.MutationObserver) {
        observer = new win.MutationObserver(check);
        observer.observe(doc.documentElement, { childList: true, subtree: true, characterData: true });
      }
      // Addresses change without a DOM change (history.pushState).
      if (!timer) timer = win.setInterval(check, 1000);
    }

    const onClick = (event) => {
      if (!trusted(event)) return;
      const el = event.target && event.target.closest && event.target.closest("button, input, a, [role='button'], label");
      if (el && isSubmitControl(el)) arm();
    };
    const onSubmit = (event) => {
      if (trusted(event)) arm();
    };
    doc.addEventListener("click", onClick, true);
    doc.addEventListener("submit", onSubmit, true);
    const stop = () => {
      doc.removeEventListener("click", onClick, true);
      doc.removeEventListener("submit", onSubmit, true);
      stopLooking();
    };
    // Auto Apply's Submit for me presses Submit itself (src/content/submit.js):
    // that press is not a person's, so it starts the watch by name.
    stop.arm = arm;
    stop.confirmed = () => done;
    return stop;
  }

  return { isConfirmation, frameConfirms, confirmedUrl, said, saidCount, postingUrl, trackedJob, watch, WATCH_MS };
});
