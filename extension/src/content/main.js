// Runs each time the applicant asks to fill the page (the toolbar button or
// the keyboard shortcut): reads their data through the extension's service
// worker, scans the page's fields, fills what their data answers, and draws
// the review panel. Injected on demand only (activeTab); there is no
// always-on content script.
(function () {
  "use strict";

  const ns = globalThis.__jfh;
  if (!ns || !ns.scan) return;

  function ask(message) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(message, (reply) => {
          if (chrome.runtime.lastError) resolve({ ok: false, error: chrome.runtime.lastError.message });
          else resolve(reply || { ok: false, error: "No answer from the extension." });
        });
      } catch (err) {
        resolve({ ok: false, error: String(err && err.message ? err.message : err) });
      }
    });
  }

  function fromBase64(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  const currentJob = () => ns.job.pageJob(document);
  const pageText = () => ns.job.pageText(document);

  // The resume file this tab's form gets; dropped when the applicant
  // switches resume in the panel.
  let resumeCache = null;

  async function getResume() {
    if (resumeCache) return resumeCache;
    const reply = await ask({ type: "resume" });
    // A failed fetch says why, and is asked again next time; no resume is null.
    if (!reply.ok) return { error: reply.error || "the server didn't answer" };
    if (!reply.data) return null;
    resumeCache = { name: reply.data.name, type: reply.data.type, bytes: fromBase64(reply.data.base64) };
    return resumeCache;
  }

  // Cover letters: the lookup is asked once per fill, and again after one is
  // written. Every call goes through the service worker.
  let letterLookup = null;

  function findLetter(fresh) {
    if (!letterLookup || fresh) {
      const job = currentJob();
      letterLookup = ask({ type: "coverLetter", pageUrl: location.href, company: job.company || null, title: job.title || null })
        .then((reply) => (reply.ok && reply.data && reply.data.letter ? reply.data : null));
    }
    return letterLookup;
  }

  const getLetterFile = (letter) => ns.fill.letterFile(letter, ask, fromBase64);

  /**
   * Fills or attaches `found` ({letter, match}) in every cover letter field
   * the fill left open. Answers one line for the panel.
   */
  async function useLetter(found, results) {
    const open = results.filter((r) => (r.key === "cover_letter" || r.key === "cover_letter_file") && ["needs", "question", "unmatched"].includes(r.status));
    if (!open.length) return "This form has no empty cover letter field to fill.";
    const label = ns.fill.describeLetter(found.letter, found.match);
    let done = 0;
    for (const r of open) {
      const out = await ns.fill.applyLetter(r.d, r.key, found, { getCoverLetterFile: getLetterFile });
      if (out.status === "filled" || out.status === "review") {
        done++;
        Object.assign(r, out);
        ns.fill.mark(r.d, out.status);
      }
    }
    return done
      ? `Added ${label} to ${done} field${done === 1 ? "" : "s"}. Read it through before you submit.`
      : "This page wouldn't take the letter; copy it from your HireLoop letters.";
  }

  /**
   * Attaches the newly chosen resume to every resume field this fill dealt
   * with (one it attached, or one it could not). Answers one line for the
   * panel.
   */
  async function swapResume(results, name) {
    const fields = results.filter((r) => r.key === "resume" && (r.status === "filled" || r.status === "needs"));
    if (!fields.length) return `This tab now uses ${name}. It is attached when a page asks for a resume.`;
    const file = await getResume();
    if (!file || file.error) return `Couldn't get that resume's file${file && file.error ? ` (${file.error})` : ""}; attach it yourself.`;
    let done = 0;
    for (const r of fields) {
      if (await ns.fill.attach(r.d.el, file, ns.fill.wait, true)) {
        done++;
        Object.assign(r, { status: "filled", value: file.name, reason: undefined });
        ns.fill.mark(r.d, "filled");
      }
    }
    return done
      ? `Attached ${file.name}. Check the page shows it before you submit.`
      : "This page wouldn't take the file; attach it yourself.";
  }

  // The facts an uploaded resume's header or entries give (GET /autofill/me,
  // docs/extension-resume.md): a resume switch refills these.
  const FROM_RESUME = new Set([
    "first_name", "middle_name", "last_name", "full_name", "email", "phone", "linkedin_url", "github_url",
    "portfolio_url", "location", "work_location", "city", "current_company", "current_title", "school", "degree", "field_of_study",
    "gpa", "graduation", "graduation_year", "graduation_month",
  ]);
  const TEXT_KINDS = new Set(["text", "textarea", "email", "tel", "url"]);

  /** Blanks each text field this fill set from the resume and nobody has
   *  changed since. Answers how many. */
  function clearFromResume(results) {
    let n = 0;
    for (const r of results) {
      if (r.status !== "filled" || !FROM_RESUME.has(r.key) || !r.d || !r.d.el) continue;
      const el = r.d.el;
      if (!TEXT_KINDS.has(r.d.kind) && !(el.tagName === "INPUT" && !el.type)) continue;
      if (String(el.value) !== String(r.value)) continue;
      ns.fill.setText(el, "");
      n++;
    }
    return n;
  }

  /**
   * Fills a Create Account or Sign In form with the applicant's saved account
   * for this site (the service worker names the site from this frame's own
   * address, never from the page). Answers what the panel shows, or null when
   * the page has no account form.
   */
  let saved = null;

  async function fillAccount(job) {
    saved = null;
    if (!ns.account) return null;
    const found = ns.account.find(ns.scan.scan(document), document);
    if (!found) return null;
    const view = { mode: found.mode, site: location.hostname, results: [] };
    if (found.mode === "change") return view;
    if (found.mode === "signup") {
      const reply = await ask({ type: "siteAccountForSignup", label: job.company || "", maxLength: ns.account.maxLength(found) });
      if (!reply.ok) return { ...view, error: reply.error || "Couldn't make an account for this site." };
      saved = reply.data.account;
      view.created = reply.data.created;
      view.login = reply.data.account.login;
      view.results = ns.account.fill(found, reply.data.account, ns.fill.setText);
      if (ns.codeWatch) ns.codeWatch[ns.control.stopped ? "stop" : "start"]();
      if (ns.stopWatchingAccount) ns.stopWatchingAccount();
      ns.stopWatchingAccount = ns.account.watch(document, reply.data.account, {
        read: () => ns.account.find(ns.scan.scan(document), document),
        isSubmitControl: ns.fill.isSubmitControl,
        onTyped: (typed) => ask({ type: "siteAccountTyped", label: job.company || "", ...typed }),
      });
    } else {
      const reply = await ask({ type: "siteAccountsForSignIn" });
      if (!reply.ok) return { ...view, error: reply.error || "Couldn't read your saved accounts." };
      const list = reply.data || [];
      view.count = list.length;
      if (!list.length) return view;
      view.login = list[0].login;
      if (list.length === 1) saved = list[0];
      view.results = ns.account.fill(found, list[0], ns.fill.setText);
    }
    for (const r of view.results) if (r.status !== "kept") ns.fill.mark(r.d, r.status);
    return view;
  }

  const SAYS_AFTER_MS = 5000;

  async function signInForThem(ctl, account) {
    if (!saved || !ns.submit) return;
    const found = () => ns.account.find(ns.scan.scan(document), document);
    account.notPressed = ns.submit.signInBlocked(document, found(), saved);
    if (account.notPressed) return;
    const reply = await ask({ type: "signInPress", login: saved.login });
    if (ctl !== ns.control || ctl.stopped) return;
    account.notPressed = reply.ok ? reply.data : reply.error;
    if (!account.notPressed) account.pressed = ns.submit.pressSignIn(document, found(), saved);
  }

  async function createForThem(ctl, account, results) {
    if (!saved || !ns.submit) return;
    const found = () => ns.account.find(ns.scan.scan(document), document);
    account.notPressed = ns.submit.createBlocked(document, found(), saved, results);
    if (account.notPressed) return;
    const reply = await ask({ type: "createAccountPress", login: saved.login });
    const allowed = reply.ok && !reply.data;
    if (ctl !== ns.control || ctl.stopped) {
      if (allowed) await ask({ type: "createAccountNotPressed", login: saved.login });
      return;
    }
    account.notPressed = reply.ok ? reply.data : reply.error;
    if (account.notPressed) {
      account.said = ns.submit.pageSays(document);
      return;
    }
    account.pressed = ns.submit.pressCreateAccount(document, found(), saved, results);
    if (account.pressed) return;
    account.notPressed = ns.submit.createBlocked(document, found(), saved, results);
    await ask({ type: "createAccountNotPressed", login: saved.login });
  }

  function sayAfterPress(ctl, view) {
    setTimeout(() => {
      const said = ns.submit.pageSays(document);
      if (ctl !== ns.control || !said) return;
      view.account.said = said;
      ns.review.show(view);
    }, SAYS_AFTER_MS);
  }

  /**
   * On Workday, once the applicant has asked for a fill, each next step is
   * filled when they reach it (they press Save and Continue; the helper never
   * does). Closing the panel pauses it, and opening it again resumes it.
   */
  function followWorkday() {
    if (ns.stopFollowing) return;
    // A step the applicant already filled (they pressed Fill on it) is not
    // filled again: a second, late run could still be going when they press
    // Save and Continue, and would then mark the next step's fields.
    const stop = ns.workday.followSteps(document, (step) => {
      if (step !== ns.filledStep) run(true);
    }, { busy: () => Boolean(ns.running), ...(ns.filledStep ? { from: ns.filledStep } : {}) });
    ask({ type: "followTab", on: true });
    ns.stopFollowing = () => {
      stop();
      ask({ type: "followTab", on: false });
      ns.stopFollowing = null;
    };
  }

  function followSmart() {
    if (ns.stopFollowing) return;
    const stop = ns.workday.followSteps(document, () => run(true), { name: ns.smartrecruiters.stepName, busy: () => Boolean(ns.running) });
    ns.stopFollowing = () => {
      stop();
      ns.stopFollowing = null;
    };
  }

  const oracleStep = () => (ns.submit.emailStep(document) ? "email" : location.pathname);

  async function awaitCode(ctl, results) {
    const email = ns.submit && ns.submit.emailStep && ns.submit.emailStep(document);
    if (!email || ctl.stopped || !results.some((r) => ["filled", "review"].includes(r.status) && r.d && r.d.el && email.contains(r.d.el))) return;
    const reply = await ask({ type: "codeWait" });
    if (reply.ok && reply.data === true && ns.codeWatch) ns.codeWatch[ctl.stopped ? "stop" : "start"]();
  }

  function followOracle(from) {
    if (ns.stopFollowing) return;
    const stop = ns.workday.followSteps(document, () => run(true), { name: oracleStep, from, busy: () => Boolean(ns.running) });
    ns.stopFollowing = () => {
      stop();
      ns.stopFollowing = null;
    };
  }

  function trackJob() {
    const j = currentJob();
    return { company: j.company || "", title: j.title || "", url: location.href };
  }

  const unsavedScreener = (key) => Boolean(ns.facts) && (ns.facts.screeners || {})[key] == null;

  function scanNow() {
    const fields = ns.scan.scan(document);
    if (ns.answers) ns.answers.remember(fields, (ns.before ||= new WeakMap()), ns.submit && ns.submit.typed);
    return fields;
  }

  function answersNow() {
    try {
      return ns.answers ? ns.answers.collect(document, ns.questionButton && ns.questionButton.written, { unsaved: unsavedScreener, before: ns.before }) : [];
    } catch {
      return [];
    }
  }

  function attachedNow() {
    try {
      return ns.answers ? ns.answers.attachedNow(ns.results) : {};
    } catch {
      return {};
    }
  }

  /**
   * Auto-track: once the applicant has asked for a fill, their own press
   * of Submit is watched for (never made). At that press the form's answers
   * are read, before the page moves on, and handed to the service worker,
   * which keeps them for that tab. When the page then says the application
   * went in, the service worker adds the job to their tracker as Applied and
   * saves the answers, unless they turned it off in the side panel. A
   * full-page submit is read by the service worker instead, from what
   * submitAttempt left.
   */
  function watchSubmit() {
    if (ns.stopWatchingSubmit || !ns.submitted) return;
    ns.stopWatchingSubmit = ns.submitted.watch(document, {
      isSubmitControl: ns.fill.isSubmitControl,
      onAttempt: (seen = {}) =>
        ask({ type: "submitAttempt", job: trackJob(), answers: answersNow(), attached: attachedNow(), said: seen.count }),
      onConfirmed: () => {
        if (ns.stopDrafts) ns.stopDrafts();
        return ask({ type: "submitConfirmed", job: trackJob() });
      },
    });
  }

  ns.control ||= { stopped: false };
  ns.stopFill = () => {
    ns.control.stopped = true;
    if (ns.stopFollowing) ns.stopFollowing();
    if (ns.codeWatch) ns.codeWatch.stop();
    stopAwaitingForm();
  };

  async function run(followed = false) {
    // One fill at a time per frame: a second injection while one runs is a no-op,
    // unless that one was stopped and has not finished yet.
    if (ns.running && !ns.control.stopped) return;
    const mine = { stopped: false };
    ns.control = mine;
    ns.running = true;
    // The queue's Submit for me asks the frame's running fill, whose state
    // (submitFor, handsOff) lives in this injection's closure. A second
    // injection that returned above must not replace it.
    ns.autoSubmit = autoSubmit;
    try {
      await runOnce(mine, followed);
    } finally {
      if (ns.control === mine) ns.running = false;
    }
  }

  /**
   * The page's fields, waiting up to `ms` for a form that a page script is
   * still drawing: Auto Apply fills a tab when it says "complete", and
   * Ashby's form (Ramp, 2026-12-13) appears only after that.
   */
  async function fieldsSoon(ms = 10000) {
    const drawn = () => !ns.workday || ns.workday.drawn(document);
    if (!drawn()) ms = 30000;
    let fields = ns.scan.scan(document);
    if ((fields.length && drawn()) || !document.body) return fields;
    await new Promise((resolve) => {
      let timer = null;
      const observer = new MutationObserver(() => {
        if (!drawn() || !ns.scan.scan(document).length) return;
        observer.disconnect();
        clearTimeout(timer);
        // A moment more for the rest of the form to follow its first field.
        setTimeout(resolve, 800);
      });
      timer = setTimeout(() => {
        observer.disconnect();
        resolve();
      }, ms);
      observer.observe(document.body, { childList: true, subtree: true });
    });
    fields = ns.scan.scan(document);
    return fields;
  }

  /**
   * Waits for a freshly loaded page's own script to take over its form.
   * Auto Apply fills a tab as soon as it says "complete", and Greenhouse's
   * React page (2026-12-13) then reset every box it had filled and ignored
   * what was typed into its lists, about 450 ms after the page began.
   */
  async function pageSettled(sinceStart = 2000) {
    if (document.readyState !== "complete") {
      // A page whose last picture never arrives still gets filled.
      await new Promise((resolve) => {
        window.addEventListener("load", resolve, { once: true });
        setTimeout(resolve, 8000);
      });
    }
    const left = sinceStart - performance.now();
    if (left > 0) await new Promise((resolve) => setTimeout(resolve, left));
  }

  function stopAwaitingForm() {
    if (ns.stopAwaiting) ns.stopAwaiting();
    ns.stopAwaiting = null;
  }

  function awaitForm() {
    stopAwaitingForm();
    ns.stopAwaiting = ns.applyLink.watch(
      document,
      () => ns.applyLink.isForm(ns.scan.scan(document)) || ns.scan.embeddedForms(document).length > 0,
      () => run(),
      { busy: () => Boolean(ns.running) },
    );
  }

  const FRAMES_MS = 60000;

  function followFrames() {
    if (ns.stopFrames) return;
    const fillFrames = () => ask({ type: "fillFrames" });
    ns.stopFrames = ns.scan.watchEmbedded(document, fillFrames);
    setTimeout(() => {
      ns.stopFrames();
      ns.stopFrames = null;
    }, FRAMES_MS);
    if (ns.scan.embeddedForms(document).length) fillFrames();
  }

  async function runOnce(ctl, followed) {
    const isTop = window.top === window;
    const isForm = isTop || ns.scan.isFormAddress(location.href);
    if (isTop) {
      // Watch the applicant's own Submit from the start, so a press while
      // the page settles still counts.
      watchSubmit();
      followFrames();
    }
    if (isForm) await pageSettled();
    ns.questionButton.remove();
    stopAwaitingForm();
    const step = ns.workday && ns.workday.isWorkday(document) ? ns.workday.stepName(document) : null;
    if (step !== null) ns.filledStep = step;
    if (isForm) await fieldsSoon();
    const fields = scanNow();
    // A frame with no form says nothing; the top page always answers.
    if (!isTop && !fields.length) return;
    if (!ns.unfilled || ns.unfilled.url !== location.href) ns.unfilled = { url: location.href, text: ns.job.jobText(document) };
    if (isTop && ns.job.closedPosting(location.href, pageText())) {
      if (ctl !== ns.control) return;
      ns.review.show({ job: currentJob(), embedded: [], targetOf: ns.fill.targetOf, onRefill: () => run(), onClose: () => {}, error: "This job posting is closed." });
      ask({ type: "queueFill", counts: { total: 0, needs: 0, questions: 0, account: false, closed: true } });
      return;
    }

    watchSubmit();
    const job = currentJob();
    const base = {
      job,
      embedded: isTop ? ns.scan.embeddedForms(document) : [],
      targetOf: ns.fill.targetOf,
      onRefill: () => run(),
      onClose: () => {
        ns.questionButton.remove();
        ns.fill.clearMarks(document);
        if (ns.stopFollowing) ns.stopFollowing();
        stopAwaitingForm();
      },
    };
    const page = ns.applyLink && isTop && !base.embedded.length ? ns.applyLink.look(document, fields, ns.scan.visible) : null;

    const [bundle, chosen] = await Promise.all([ask({ type: "bundle", fresh: !followed, bank: true }), ask({ type: "fillChoices" })]);
    const choices = (chosen.ok && chosen.data) || {};
    if (ctl !== ns.control) return;
    if (!bundle.ok) {
      ns.review.show({ ...base, error: bundle.error || "Couldn't read your saved data." });
      ask({ type: "queueFill", counts: { total: fields.length, needs: fields.length, questions: 0, account: false } });
      return;
    }
    const data = bundle.data;
    const facts = (ns.facts = ns.profile.buildFacts(data));
    facts.form_company = job.company;
    const never = (data.answers || {}).workday_never_worked_here === "yes";
    if (never || (ns.workday && ns.workday.isWorkday(document))) facts.never_worked_here = never;
    let profileUrl = null;
    try {
      profileUrl = data.web_url ? new URL("/profile", data.web_url).href : null;
    } catch {
      profileUrl = null;
    }
    // The job system's own account form first (Create Account, Sign In):
    // its boxes are filled from the account saved on the applicant's server
    // and left out of the general fill below.
    const stopped = () => ctl.stopped;
    const account = ctl.stopped ? null : await fillAccount(job);
    const skip = new Set(account ? account.results.map((r) => r.d.el) : []);
    ns.filledSteps = ns.filledSteps || new Set();
    const overwrite = choices.overwriteSite !== false && !(followed && ns.filledSteps.has(step));
    if (step) ns.filledSteps.add(step);
    // Workday's own parts first (repeatable panels, prompts, split dates);
    // the general fill leaves every element they dealt with alone.
    const workday = ns.workday && ns.workday.isWorkday(document) && !ctl.stopped ? await ns.workday.fillWorkday(document, data, facts, { stopped, tickAgreements: choices.tickAgreements, skipSkills: !ns.profile.doesForSite(data, "workday_fill_skills", choices.workdaySkills), overwrite }) : null;
    if (workday) workday.handled.forEach((el) => skip.add(el));
    const smart = ns.smartrecruiters && ns.smartrecruiters.isSmartRecruiters(document) && !ctl.stopped ? await ns.smartrecruiters.fillSmartRecruiters(document, data, facts, { stopped, getResume }) : null;
    if (smart) smart.handled.forEach((el) => skip.add(el));
    const ownForm = !ns.applyLink || ns.applyLink.ownForm(fields, isTop ? ns.scan.embeddedForms(document, true) : []);
    const own = (d) => ownForm && !skip.has(d.el) && !(d.els || []).some((el) => skip.has(el)) && !(workday && [d.el, ...(d.els || [])].some(ns.workday.inPanel)) && !(smart && [d.el, ...(d.els || [])].some(ns.smartrecruiters.inPanel));
    const results = [
      ...(workday ? workday.results : []),
      ...(smart ? smart.results : []),
      ...(await ns.fill.fillPage(() => scanNow().filter(own), facts, { abroad: ns.matcher.abroad(pageText(), fields.map((d) => d.label)), getResume, getCoverLetter: () => findLetter(false), getCoverLetterFile: getLetterFile, stopped, tickAgreements: choices.tickAgreements, overwrite })),
    ];
    if (smart && ctl === ns.control && !ctl.stopped) {
      results.push(...(await ns.smartrecruiters.fillEntries(document, data, facts, { stopped })));
      await ns.smartrecruiters.checkResume(document, results, { stopped });
    }
    const bank = data.answer_bank;
    if (bank && Object.keys(bank).length && !account && ns.answers && ctl === ns.control && !ctl.stopped) {
      const kept = await ask({ type: "draftGet", job: trackJob() });
      await ns.fill.fillFromBank(results, bank, facts, {
        stopped,
        written: ns.questionButton.written,
        draft: kept.ok && Array.isArray(kept.data) ? kept.data : [],
        skip: (d) => ns.questionButton.isFollowUp(d) || [d.label, d.aria, d.placeholder].some(ns.questionButton.botCheck)
          || Boolean(workday && ns.workday.inPanel(d.el)) || Boolean(smart && ns.smartrecruiters.inPanel(d.el)),
      });
    }
    if (isTop) await awaitCode(ctl, results);
    if (ctl !== ns.control) return;
    if (account) account.ticked = results.some((r) => r.ticked);
    if (workday && isTop && !ctl.stopped) followWorkday();
    if (smart && isTop && !ctl.stopped) followSmart();
    if (account && account.mode === "signup" && data.auto_apply && data.auto_apply.create_account_for_me && !ctl.stopped) await createForThem(ctl, account, results);
    if (account && account.mode === "signin" && data.auto_apply && data.auto_apply.create_account_for_me && !ctl.stopped) await signInForThem(ctl, account);

    const writer = {
      draft: async (r) => {
        const { maxWords, note } = ns.questionButton.draftSize(r.d);
        const reply = await ask({
          type: "draft",
          question: ns.text.display(r.d.label || r.d.aria || r.d.placeholder || "") + note,
          pageText: pageText(),
          company: job.company || null,
          title: job.title || null,
          maxWords,
        });
        if (!reply.ok) throw new Error(reply.error || "Couldn't draft an answer.");
        return reply.data;
      },
      askClaude: async ({ questions }) => {
        const reply = await ask({
          type: "claudeAsk",
          pageUrl: location.href,
          company: job.company || null,
          title: job.title || null,
          posting: pageText(),
          questions: questions.map(({ id, r }) => ({
            id,
            question: ns.text.display(r.d.label || r.d.aria || r.d.placeholder || "") || "Written question",
            max_length: r.d.maxLength || null,
            required: Boolean(r.d.required),
          })),
        });
        if (!reply.ok) throw new Error(reply.error || "Couldn't send the questions to your HireLoop.");
        return reply.data;
      },
      answers: async (id) => {
        const reply = await ask({ type: "claudeAnswers", id });
        if (!reply.ok) throw new Error(reply.error || "Couldn't read Claude's answers.");
        return reply.data;
      },
      cancel: async (id) => {
        await ask({ type: "claudeCancel", id });
      },
      aiStatus: async () => {
        const reply = await ask({ type: "aiStatus" });
        if (!reply.ok) throw new Error(reply.error || "Couldn't check HireLoop AI.");
        return reply.data;
      },
      fillAnswer: ns.fill.fillAnswer,
    };

    const view = {
      ...base,
      results,
      account,
      notice: [
        data.resume && (data.from_resume || []).length ? `Details from ${data.resume.filename}.` : null,
        workday ? "Each next step fills itself." : null,
        ctl.stopped ? "Stopped. Press Fill again to finish." : null,
      ].filter(Boolean).join(" ") || undefined,
      webUrl: profileUrl,
      onPanel: (open) => {
        if (open) {
          if (workday && isTop && ctl === ns.control && !ctl.stopped) followWorkday();
          return;
        }
        if (ns.stopFollowing) ns.stopFollowing();
        stopAwaitingForm();
      },
      onWriteLetter: async () => {
        const reply = await ask({ type: "coverLetterWrite", pageUrl: location.href, company: job.company || null, title: job.title || null, posting: pageText() });
        if (!reply.ok) throw new Error(reply.error || "Couldn't write a cover letter.");
        return reply.data;
      },
      onLetterLookup: async (id) => {
        const reply = await ask({ type: "coverLetter", pageUrl: location.href, company: job.company || null, title: job.title || null });
        if (!reply.ok) throw new Error(reply.error || "Couldn't look for the letter.");
        const found = reply.data && reply.data.letter;
        return found && found.id === id && found.status === "ready" ? reply.data : null;
      },
      onUseLetter: async (found) => {
        // A written letter is always {id, ...}; the lookup hands {letter, match}.
        const wrapped = found.letter ? found : { letter: found, match: "job" };
        return useLetter(wrapped, results);
      },
      onResumes: async () => {
        const reply = await ask({ type: "resumes" });
        if (!reply.ok) throw new Error(reply.error || "Couldn't read your resumes.");
        return reply.data;
      },
      onChooseResume: async (option) => {
        const reply = await ask({ type: "chooseResume", choice: { kind: option.kind, id: option.id, name: option.name } });
        if (!reply.ok) throw new Error(reply.error || "Couldn't switch the resume.");
        resumeCache = null;
        const line = await swapResume(results, option.name);
        // The details the old resume gave go back to blank (unless the
        // applicant changed them), and the fill runs again from the new one.
        const cleared = clearFromResume(results);
        if (cleared) setTimeout(() => run(), 0);
        return cleared ? `${line} Refilling your name, contact and jobs from ${option.name}.` : line;
      },
      onClear: async () => {
        if (ns.running) throw new Error("HireLoop is still filling. Press Cancel first, or wait.");
        ns.stopFill();
        ns.questionButton.remove();
        submitFor = handsOff = false;
        const { cleared, left } = ns.fill.clearFilled(results, ns.questionButton.written);
        const names = left.slice(0, 5).map((r) => ns.text.brief(r.d.label || r.d.aria || r.d.name || "a field", 60));
        view.notice = [
          cleared ? `Cleared ${cleared} field${cleared === 1 ? "" : "s"}.` : "Nothing to clear.",
          left.length ? `Change ${left.length === 1 ? "this one" : "these"} yourself: ${names.join("; ")}${left.length > names.length ? ` and ${left.length - names.length} more` : ""}.` : null,
        ].filter(Boolean).join(" ");
        if (recount) recount(true);
        ns.questionButton.show(document, results, writer);
        ns.review.show(view);
      },
      onScore: async ({ resume, refine }) => {
        const page = globalThis.jfhAts.pageRequest({ title: job.title, text: pageText() });
        const reply = await ask({ type: "atsScore", ...page, resume, refine: Boolean(refine) });
        if (!reply.ok) throw new Error(reply.error || "Couldn't score your resume.");
        return reply.data;
      },
    };
    ns.review.show(view);
    if (account && account.pressed) sayAfterPress(ctl, view);
    ns.results = results;
    if (ns.stopWatchingAnswers) ns.stopWatchingAnswers();
    ns.stopWatchingAnswers = ns.fill.watchAnswers(document, results, () => ns.review.show(view));
    ns.questionButton.show(document, results, writer);
    // Auto Apply's queue (src/queue.js) marks the tab Ready or Needs you from
    // this count. Outside a queue tab the service worker ignores it.
    // Submit for me (Settings > Auto Apply): the queue presses Submit only on
    // a form this frame filled completely, with one final Submit and no bot
    // check, account form or further steps (src/content/submit.js).
    const fresh = !account && !ctl.stopped ? await ask({ type: "bundle", fresh: true }) : null;
    if (ctl !== ns.control) return;
    const choice = (fresh && fresh.ok && fresh.data && fresh.data.auto_apply) || {};
    const maySubmit = choice.submit_for_me === true && !account && !ctl.stopped;
    handsOff = maySubmit && choice.submit_for_me === true && choice.submit_without_review === true;
    submitFor = maySubmit && (handsOff || !workday);
    const tally = () => {
      const counts = ns.fill.countLeft(results, account);
      if (ctl.stopped) counts.needs = Math.max(counts.needs, 1);
      counts.submit = submitFor && !results.some((r) => r.preset) && !unread(results) && ns.submit.canSubmit(document, handsOff);
      counts.waits = submitFor && !counts.submit ? whyWaits(results) : null;
      counts.more = !(handsOff && (workday || ns.submit.emailStep(document))) && ns.submit.moreSteps(document);
      if (handsOff && workday) {
        counts.account = false;
        if (!counts.total && (counts.submit || ns.submit.canContinue(document))) counts.total = 1;
      }
      if (followed && !workday && !counts.total) counts.total = counts.needs = 1;
      return counts;
    };
    let counts = tally();
    const report = () => ask({ type: "queueFill", counts, page }).then((reply) => {
      if (page && reply.ok && reply.data && !ctl.stopped) awaitForm();
      return reply.ok ? reply.data : null;
    });
    recount = (cleared = false) => {
      if (ctl !== ns.control || (ctl.stopped && !cleared)) return;
      counts = tally();
      if (!counts.submit) report();
    };
    const complete = (c) => c.total > 0 && !c.needs && !c.questions && !results.some((r) => r.preset) && !unread(results);
    const moveOn = (state) => {
      const email = !workday && ns.submit.emailStep(document);
      if (!handsOff || !(workday || email) || state !== "ready" || ctl !== ns.control || ctl.stopped || !complete(counts)) return false;
      const stepNow = () => (workday ? ns.workday.stepName(document) : oracleStep());
      const step = stepNow();
      if (!ns.submit.pressNext(document)) return false;
      if (email) followOracle(step);
      setTimeout(() => {
        if (ctl === ns.control && stepNow() === step) ask({ type: "queueFill", counts: { ...counts, needs: 1 }, page });
      }, SUBMIT_WAIT_MS);
      return true;
    };
    let queued = null;
    writer.onSettled = async () => {
      if (!handsOff || ctl !== ns.control || ctl.stopped || !ns.fill.answered(results).length) return;
      ns.review.show(view);
      counts = tally();
      queued = report();
      moveOn(await queued);
    };
    if (!counts.total && base.embedded.length) setTimeout(report, FRAME_REPORT_MS);
    else queued = report();
    keepAnswers(results, account, view).then(async () => {
      if (handsOff && ns.fill.answered(results).length) {
        counts = tally();
        queued = report();
      }
      if (moveOn(await queued)) return;
      const submits = counts.submit && (await queued) === "ready";
      if (ctl === ns.control && !ctl.stopped && !submits) ns.questionButton.answerAll();
    });
  }

  const FRAME_REPORT_MS = 45000;
  // How long a Submit pressed for the applicant may take to say it went in.
  const SUBMIT_WAIT_MS = 20000;
  let submitFor = false;
  let handsOff = false;
  let recount = null;
  const odd = (results) => ns.questionButton.holdsOdd(results, pageText);
  const unread = (results) => (handsOff ? ns.questionButton.holdsGaps(results) || odd(results) : ns.questionButton.holdsWritten(results));

  function whyWaits(results) {
    if (ns.submit.blocked(document, handsOff) === "bot_check") return "submit_captcha";
    if (unread(results)) return handsOff && odd(results) ? "submit_odd" : "submit_answers";
    return results.some((r) => r.preset) ? "submit_prefilled" : null;
  }

  /**
   * The queue's ask to press this frame's Submit (src/queue.js, Submit for
   * me). Checked again here: the page may have changed since the fill.
   * Answers whether it pressed; a press the page never confirms is reported
   * back so the job shows Needs you.
   */
  function autoSubmit() {
    if (!submitFor || !ns.submit || ns.running || unread(ns.results)) return false;
    watchSubmit();
    const arm = ns.stopWatchingSubmit && ns.stopWatchingSubmit.arm;
    if (!arm) return false;
    const pressed = ns.submit.pressSubmit(document, arm, handsOff);
    if (!pressed) {
      if (recount) recount();
      return false;
    }
    submitFor = false;
    setTimeout(() => {
      if (ns.stopWatchingSubmit && ns.stopWatchingSubmit.confirmed && ns.stopWatchingSubmit.confirmed()) return;
      ask({ type: "queueSubmitStuck", reason: ns.submit.blocked(document, handsOff) || (ns.submit.finalSubmit(document) ? "still_open" : "unknown") });
    }, SUBMIT_WAIT_MS);
    return true;
  }

  async function keepAnswers(results, account, view) {
    if (!ns.answers || !ns.answers.starts(results, account)) return;
    try {
      await ask({ type: "formStarted", job: trackJob() });
      const saved = await ask({ type: "draftGet", job: trackJob() });
      const back = saved.ok && Array.isArray(saved.data) && saved.data.length
        ? ns.answers.restore(document, saved.data, { fillAnswer: ns.fill.fillAnswer, written: ns.questionButton.written, isBot: ns.questionButton.botCheck })
        : 0;
      if (back) {
        const line = "Your saved answers from last time are back. Read them before you submit.";
        ns.review.show({ ...view, notice: [view.notice, line].filter(Boolean).join(" ") });
      }
      if (ns.stopDrafts) ns.stopDrafts();
      ns.stopDrafts = ns.answers.autosave(document, {
        written: ns.questionButton.written,
        unsaved: unsavedScreener,
        before: ns.before,
        send: async (draft) => (await ask({ type: "draftSave", job: trackJob(), ...draft })).data === true,
      });
    } catch {
      return;
    }
  }

  run();
})();
