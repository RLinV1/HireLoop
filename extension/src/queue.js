// Auto Apply's queue in the browser: the web app's Auto Apply page asks the
// extension (through src/web/bridge.js) to open the applicant's queued jobs.
// Each opens in a background tab, is filled the same way as a fill the
// applicant asks for, and is marked Ready (every field it needs is filled) or
// Needs you, here and on the server (PUT .../fill), with the terms boxes the
// fill ticked. With Submit for me on (Settings > Auto Apply), a Ready tab
// whose one form has one final Submit and nothing that is the applicant's
// (no bot check, account form or later steps) gets that Submit pressed for
// them (src/content/submit.js); otherwise the applicant reviews the tab and
// presses Submit. A press the page never confirms shows Needs you. When the page then says the
// application went in, the server hears it (POST .../finish submitted), which
// also sends their Gmail notice. A tab the helper can't fill finishes as
// failed. A tab the applicant closes keeps its place in the queue. A page
// with no form is opened on its one plain Apply link; a button is never
// pressed, and the tab says why it waits (REASONS).
//
// Pure apart from `deps`, so the unit tests drive it with a fake Chrome.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.jfhQueue = api;
})(globalThis, function () {
  "use strict";

  /** The most queue tabs filling or waiting at once. */
  const MAX_TABS = 5;
  // The most jobs /applications/next takes to skip (the server refuses more).
  const MAX_SKIP = 100;
  /** The most closed jobs remembered for the web app's Tab Closed row. */
  const MAX_CLOSED = 50;
  const MAX_PRESSED = 500;
  const GROUP = "HireLoop";
  const CLOSE_MS = 2000;
  const JOB_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const OPEN_STATES = new Set(["filling", "ready", "needs_you"]);
  /** Second-level names under a country code, so jobs.example.co.uk is example.co.uk. */
  const SECOND_LEVEL = new Set(["co", "com", "org", "net", "ac", "gov", "edu", "ne", "or"]);
  const REASONS = {
    press_apply: "Press Apply on this page when you are ready to apply. On some sites that sends it at once. HireLoop fills a form that opens here; if it doesn't, press Fill in the HireLoop side panel.",
    bot_check: "This site wants to check you are a person. Finish its check; if the form doesn't fill, press Fill in the HireLoop side panel.",
    press_fill: "HireLoop won't fill this page on its own. Press Fill in the HireLoop side panel.",
    site_down: "This site isn't answering. Try again later.",
    updated: "HireLoop was updated on this computer. Press Restart HireLoop in the HireLoop side panel, then press Fill.",
    press_next: "This step is filled, and more steps follow. Check it, then press Next on the page.",
    submit_captcha: "This site has a CAPTCHA, so HireLoop can't press Submit for you. Check the form and press Submit yourself.",
    submit_answers: "HireLoop AI wrote answers on this form. Read them, then press Submit yourself.",
    submit_odd: "An answer HireLoop AI wrote has a link, an email address, a phone number or words copied from the page. Check it, then press Submit yourself.",
    submit_prefilled: "This page filled in some answers by itself. Check them, then press Submit yourself.",
    submit_unsure: "HireLoop pressed Submit for this job, but the site didn't clearly say it went in. Look for a confirmation on the page or in your email before you submit it again.",
  };
  const SUBMIT_WAITS = new Set(["submit_captcha", "submit_answers", "submit_odd", "submit_prefilled", "submit_unsure"]);

  const WAITING = new Set(["press_apply", "bot_check", "press_fill", "site_down"]);
  const COMPANY_UNKNOWN = /(^|\.)(successfactors\.(com|eu)|sapsf\.(com|eu)|myworkdaysite\.com|paylocity\.com)$/;
  const SHARED_HOSTS = /(^|\.)(rippling\.com|paylocity\.com|ultipro\.com|dayforcehcm\.com|avature\.net|oraclecloud\.com)$/;
  const COMPANY_IN_PATH = /(^|\.)(greenhouse\.io|lever\.co|ashbyhq\.com|rippling\.com|jobvite\.com|smartrecruiters\.com|workable\.com|ultipro\.com|dayforcehcm\.com)$/;

  function companyOf(url) {
    if (!COMPANY_IN_PATH.test(url.hostname)) return "";
    const oneClick = /^\/oneclick-ui\/company\/([^/]+)/i.exec(url.pathname);
    if (oneClick) return oneClick[1].toLowerCase();
    const first = url.pathname.split("/").find((part) => part && !/^[a-z]{2}-[a-z]{2}$/i.test(part)) || "";
    return (first === "embed" ? url.searchParams.get("for") || "" : first).toLowerCase();
  }

  function companyUnknown(url) {
    if (COMPANY_UNKNOWN.test(url.hostname)) return true;
    if (/(^|\.)jobvite\.com$/.test(url.hostname)) return /^\/careers\//i.test(url.pathname);
    return /(^|\.)dayforcehcm\.com$/.test(url.hostname) && /\/candidateportal\//i.test(url.pathname);
  }

  const POSTINGS = [
    { host: /(^|\.)greenhouse\.io$/, id: /\/jobs\/(\d+)|[?&](?:token|gh_jid)=(\d+)/ },
    { host: /(^|\.)(lever\.co|ashbyhq\.com|rippling\.com)$/, id: /\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i },
    { host: /(^|\.)workable\.com$/, id: /\/j\/(\w+)/ },
    { host: /(^|\.)icims\.com$/, id: /\/jobs\/(\d+)/ },
    { host: /(^|\.)oraclecloud\.com$/, id: /\/job\/(\w+)/ },
    { host: /(^|\.)(myworkdayjobs|myworkdaysite)\.com$/, id: /\/job\/(?:[^?#]*\/)?[^/?#]*_([^/?#_]+)/ },
  ];

  function postingOf(url) {
    const host = hostOf(url);
    const system = POSTINGS.find((s) => s.host.test(host));
    const m = system && system.id.exec(url);
    return m ? (m[1] || m[2]).toLowerCase() : null;
  }

  function sameForm(a, b) {
    const parts = (url) => {
      const u = new URL(url);
      const ids = [...u.searchParams].filter(([name]) => /id$|job|req|posting|token/i.test(name)).map((pair) => pair.join("=")).sort();
      return [u.origin, u.pathname.replace(/\/+$/, ""), ...ids].join("\n");
    };
    try {
      return parts(a) === parts(b);
    } catch {
      return false;
    }
  }

  function ownsPage(entry, url) {
    const host = hostOf(url);
    if (!host) return true;
    const site = siteOf(host);
    const sites = Array.isArray(entry.sites) ? entry.sites : [siteOf(hostOf(entry.url))];
    if (!sites.includes(site)) return false;
    const kept = entry.postings ? entry.postings[site] : siteOf(hostOf(entry.url)) === site ? postingOf(entry.url) : null;
    const here = postingOf(url);
    return !kept || !here || kept === here;
  }

  /**
   * The part of a host name one company owns: careers.example.com and
   * jobs.example.com are both example.com. A rough rule without the public
   * suffix list; an IP address is its own site.
   */
  function siteOf(host) {
    const name = String(host || "").toLowerCase().replace(/\.$/, "");
    if (!name || /^[\d.]+$/.test(name) || name.includes(":")) return name;
    const labels = name.split(".");
    if (labels.length <= 2) return name;
    const [second, top] = labels.slice(-2);
    return labels.slice(top.length === 2 && SECOND_LEVEL.has(second) ? -3 : -2).join(".");
  }

  function hostOf(url) {
    try {
      return new URL(url).hostname.toLowerCase();
    } catch {
      return "";
    }
  }

  /**
   * One report per frame with a form: a careers page and the hiring
   * system's form inside it each say what they left empty, and the tab
   * needs you when any of them does.
   */
  function combine(reports) {
    const sum = (k) => reports.reduce((n, c) => n + ((c && c[k]) || 0), 0);
    const ticked = [...new Set(reports.flatMap((c) => (c && Array.isArray(c.ticked) ? c.ticked : [])))].slice(0, 20);
    return { total: sum("total"), needs: sum("needs"), questions: sum("questions"), account: reports.some((c) => c && c.account), ticked };
  }

  /**
   * The frame whose Submit may be pressed for the applicant: the one frame
   * with a form, when it says it has one final Submit and nothing of
   * theirs. A careers page and an embedded form both filled is never pressed.
   */
  function submitFrame(frames) {
    const withForm = Object.entries(frames || {}).filter(([, c]) => c && c.total > 0);
    if (withForm.length !== 1) return null;
    const [frameId, counts] = withForm[0];
    return counts.submit === true ? Number(frameId) : null;
  }

  /**
   * How a fill left a form: needs_you while a field it needs is empty
   * (a required field the applicant's data doesn't answer, a required
   * written question, an account form only they can send), else ready.
   * `counts` is what the content script reports; null for a page with no
   * form at all.
   */
  function fillState(counts) {
    if (!counts || !counts.total) return null;
    if (counts.account || counts.needs > 0 || counts.questions > 0) return "needs_you";
    return "ready";
  }

  const FORM_PAGES = [
    { host: /\.(myworkdayjobs|myworkdaysite)\.com$/, posting: /\/job\/(?:[^/]+\/)?[^/]+_[^/]+(?:\/apply)?\/?$/, cut: /(\/apply)?\/?$/, form: "/apply/applyManually" },
    { host: /^lifeattiktok\.com$/, posting: /^\/search\/\d+\/?$/, swap: [/^\/search\/(\d+)\/?$/, "/resume/$1"], form: "/apply" },
    { host: /^jobs\.(eu\.)?lever\.co$/, posting: /^\/[^/]+\/[0-9a-f-]{36}\/?$/i, form: "/apply" },
    { host: /^jobs\.ashbyhq\.com$/, posting: /^\/[^/]+\/[0-9a-f-]{36}\/?$/i, form: "/application" },
    { host: /^ats\.rippling\.com$/, posting: /^\/(?:[a-z]{2}-[a-z]{2}\/)?[^/]+\/jobs\/[0-9a-f-]{36}\/?$/i, form: "/apply" },
    { host: /^apply\.workable\.com$/, posting: /^\/(?:[^/]+\/)?j\/[0-9a-z]+\/?$/i, form: "/apply/" },
    { host: /\.oraclecloud\.com$/, posting: /^\/hcmUI\/CandidateExperience\/.*\/job\/\w+\/?$/, form: "/apply/email" },
    { host: /\.icims\.com$/, posting: /^\/jobs\/\d+\/[^/]+\/job\/?$/, cut: /\/job\/?$/, form: "/login" },
    { host: /^recruiting\.paylocity\.com$/, posting: /^\/recruiting\/jobs\/details\/\d+(\/.*)?$/i, swap: [/\/details\/(\d+).*$/i, "/Apply/$1"], form: "" },
    { host: /^jobs\.jobvite\.com$/, posting: /^\/[^/]+\/job\/[^/]+\/?$/, form: "/apply" },
  ];

  /** The address a queued application opens: the employer's form when the posting names one. */
  function formUrl(application) {
    const job = (application && application.job) || {};
    const raw = job.form_url || job.apply_url || "";
    let url;
    try {
      url = new URL(raw);
    } catch {
      return null;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;
    const page = FORM_PAGES.find((p) => p.host.test(url.hostname) && p.posting.test(url.pathname));
    if (page) url.pathname = url.pathname.replace(...(page.swap || [page.cut || /\/$/, ""])) + page.form;
    return url.href;
  }

  /**
   * The resume the applicant picked for this job on Up Next, from the
   * application's sent resume: {kind, id, name}, or null when it names none
   * (the fill then uses the server's pick, tailored else starred).
   */
  function resumeOf(application) {
    const sent = application && application.sent_resume;
    if (!sent) return null;
    const name = String(sent.name || "Resume");
    if (JOB_ID.test(String(sent.built_resume_id || ""))) return { kind: "built", id: sent.built_resume_id, name };
    if (JOB_ID.test(String(sent.uploaded_resume_id || ""))) return { kind: "uploaded", id: sent.uploaded_resume_id, name };
    return null;
  }

  /**
   * deps: {
   *   api(path, options), applicantId(), signedIn(), inject(tabId),
   *   permitted(url), chooseResume(tabId, choice),
   *   tabs: {create, update, remove, get}, windows: {update},
   *   store: {get(key), set(obj)}, badge(tabId, text, title),
   *   press(tabId, frameId): Submit for me's press in that frame, answers whether it pressed,
   *   submitMode(): the applicant's Submit for me choice now, read fresh, as one word
   * }
   */
  function create(deps) {
    let chain = Promise.resolve();
    const heard = new Map();
    /** One change at a time: two quick run/open calls never open a job twice. */
    function serial(work) {
      const next = chain.then(work, work);
      chain = next.catch(() => {});
      return next;
    }

    async function tabs() {
      return (await deps.store.get("queueTabs")) || {};
    }
    async function saveTabs(all) {
      await deps.store.set({ queueTabs: all });
    }
    async function closed() {
      return (await deps.store.get("queueClosed")) || [];
    }
    async function saveClosed(list) {
      await deps.store.set({ queueClosed: list.slice(-MAX_CLOSED) });
    }

    async function down() {
      return (await deps.store.get("queueDown")) || [];
    }
    async function saveDown(list) {
      await deps.store.set({ queueDown: list.slice(-MAX_CLOSED) });
    }

    function base(applicant) {
      return `/applicants/${applicant}/applications`;
    }

    async function next(applicant, skip, only) {
      const q = new URLSearchParams();
      for (const id of skip) q.append("skip", id);
      for (const id of only) q.append("only", id);
      const query = q.toString();
      return deps.api(`${base(applicant)}/next${query ? `?${query}` : ""}`);
    }

    function openJobs(all) {
      return Object.values(all).filter((t) => OPEN_STATES.has(t.state));
    }

    function answer(all, fill) {
      const open = openJobs(all);
      if (!open.length) return null;
      return { opened: true, jobId: open[0].jobId, jobIds: open.map((t) => t.jobId), url: open[0].url, fill };
    }

    async function group(tab, others) {
      if (!deps.tabs.group) return;
      try {
        for (const id of others) {
          const other = await getTab(Number(id));
          if (other && other.groupId >= 0 && other.windowId === tab.windowId) {
            await deps.tabs.group({ tabIds: [tab.id], groupId: other.groupId });
            return;
          }
        }
        const groupId = await deps.tabs.group({ tabIds: [tab.id], createProperties: { windowId: tab.windowId } });
        await deps.tabGroups.update(groupId, { title: GROUP, color: "purple" });
      } catch {
        return;
      }
    }

    /** run/open: fills the free tabs from the queue (the picked jobs first, and only them when given). */
    function open({ jobIds = [], windowId } = {}) {
      return serial(async () => {
        if (!(await deps.signedIn())) return { opened: false, reason: "signed_out" };
        const picked = (Array.isArray(jobIds) ? jobIds : []).filter((id) => JOB_ID.test(String(id))).slice(0, 50);
        const applicant = await deps.applicantId();
        const mode = deps.submitMode ? await deps.submitMode().catch(() => null) : null;
        if (mode === "denied") return { opened: false, reason: "not_allowed" };
        const all = await tabs();
        const started = [];
        let free = MAX_TABS - openJobs(all).filter((t) => t.reason !== "site_down").length;
        const skip = openJobs(all).map((t) => t.jobId);
        skip.push(...(await down()).filter((id) => !picked.includes(id) && !skip.includes(id)));
        let blocked = 0;
        // The server takes at most MAX_SKIP jobs to skip: past that, a queue of
        // jobs on sites not allowed yet stops here instead of failing.
        while (free > 0 && skip.length < MAX_SKIP) {
          const application = await next(applicant, skip, picked);
          if (!application || !application.job || !JOB_ID.test(String(application.job.id))) break;
          const jobId = application.job.id;
          skip.push(jobId);
          const url = formUrl(application);
          if (!url) {
            await finish(applicant, jobId, "failed");
            continue;
          }
          // A site the extension may not open (a plain http form, or a host
          // the user never allowed) skips this job only; it stays queued and
          // the next one opens.
          if (!(await deps.permitted(url))) {
            blocked++;
            continue;
          }
          const tab = await deps.tabs.create({ url, active: false, ...(Number.isInteger(windowId) ? { windowId } : {}) });
          await group(tab, Object.keys(await tabs()));
          // Up Next's resume for this job, set before the tab is filled: the
          // fill attaches it and the AI answers from it.
          const resume = resumeOf(application);
          if (resume && deps.chooseResume) await deps.chooseResume(tab.id, resume).catch(() => {});
          // Saved at once, over what is stored now: a fast page can finish
          // loading (and a broken one fail) while the rest still open.
          const now = await tabs();
          const replaced = Object.entries(now).filter(([, entry]) => entry.jobId === jobId);
          for (const [id] of replaced) delete now[id];
          now[tab.id] = {
            jobId, url, state: "filling", title: application.job.title || "", company: application.job.company || "",
            // The sites this tab may fill: the form's own, and the page it first lands on.
            sites: [siteOf(hostOf(url))],
            ...(mode ? { mode } : {}),
          };
          await saveTabs(now);
          // The server can offer a job again if it never received the failure.
          // Keep a tab the applicant has navigated elsewhere, without its old queue entry.
          for (const [id, entry] of replaced) {
            const old = await getTab(Number(id));
            if (entry.state === "failed" && old?.url === entry.url && (!old.pendingUrl || old.pendingUrl === entry.url)) {
              await deps.tabs.remove(old.id).catch(() => {});
            } else if (old) {
              deps.badge(old.id, "", "HireLoop");
            }
          }
          started.push(jobId);
          free--;
          // Chrome may have said "complete" before the tab was the queue's.
          const loadedTab = await getTab(tab.id);
          if (loadedTab && loadedTab.status === "complete" && !(await heard.get(tab.id))) loaded(tab.id).catch(() => {});
        }
        await fillAgain(picked, mode, started);
        if (!started.length && blocked) {
          throw new Error("Chrome is keeping HireLoop off job sites. Open chrome://extensions, press Details on HireLoop and set Site access to On all sites.");
        }
        if (started.length) {
          await saveClosed((await closed()).filter((id) => !started.includes(id)));
          await saveDown((await down()).filter((id) => !started.includes(id)));
        }
        const reply = answer(await tabs(), started.length ? "started" : "kept");
        return reply || { opened: false, reason: "queue_empty" };
      });
    }

    async function fillAgain(picked, mode, started) {
      const all = await tabs();
      const again = [];
      for (const [id, entry] of Object.entries(all)) {
        if (!OPEN_STATES.has(entry.state) || entry.pressed || entry.refilled || entry.reason === "site_down" || started.includes(entry.jobId)) continue;
        if (picked.length ? !picked.includes(entry.jobId) : !mode || entry.mode === mode) continue;
        if (mode) entry.mode = mode;
        again.push(Number(id));
      }
      if (!again.length) return;
      await saveTabs(all);
      for (const id of again) {
        const tab = await getTab(id);
        if (tab && tab.status === "complete") loaded(id).catch(() => {});
      }
    }

    async function getTab(tabId) {
      try {
        return deps.tabs.get ? await deps.tabs.get(tabId) : null;
      } catch {
        return null;
      }
    }

    /** run/status: each queue tab's job and state, and the jobs whose tab was closed unsubmitted. */
    async function status() {
      const all = Object.values(await tabs()).filter((t) => t.state !== "closed");
      return {
        jobIds: all.map((t) => t.jobId),
        jobs: all.map((t) => ({ jobId: t.jobId, state: t.state, ...(t.reason ? { reason: t.reason } : {}) })),
        closed: await closed(),
      };
    }

    async function tabOf(jobId) {
      const all = await tabs();
      const matches = Object.entries(all).filter(([, t]) => t.jobId === jobId);
      const entry = matches.find(([, t]) => OPEN_STATES.has(t.state)) || matches.at(-1);
      return entry ? Number(entry[0]) : null;
    }

    /** run/show: switches to the job's tab. */
    function show(jobId) {
      return serial(async () => {
        const tabId = await tabOf(jobId);
        if (tabId == null) return false;
        try {
          const tab = await deps.tabs.update(tabId, { active: true });
          if (tab && tab.windowId != null) await deps.windows.update(tab.windowId, { focused: true });
          return true;
        } catch {
          await forget(tabId, false);
          return false;
        }
      });
    }

    /** run/close: closes the job's tab; the application keeps its stage. */
    function close(jobId) {
      return serial(async () => {
        const tabId = await tabOf(jobId);
        if (tabId == null) return false;
        const all = await tabs();
        all[tabId].closing = true;
        await saveTabs(all);
        try {
          await deps.tabs.remove(tabId);
        } catch {
          /* already gone */
        }
        await forget(tabId, false);
        return true;
      });
    }

    async function forget(tabId, wasClosedByApplicant) {
      const all = await tabs();
      const entry = all[tabId];
      if (!entry) return;
      delete all[tabId];
      await saveTabs(all);
      if (entry.reason === "site_down") await saveDown([...(await down()).filter((id) => id !== entry.jobId), entry.jobId]);
      if (wasClosedByApplicant && !entry.closing && OPEN_STATES.has(entry.state)) {
        await saveClosed([...(await closed()).filter((id) => id !== entry.jobId), entry.jobId]);
      }
    }

    async function finish(applicant, jobId, outcome) {
      try {
        await deps.api(`${base(applicant)}/${jobId}/finish`, { method: "POST", body: { outcome } });
        return true;
      } catch {
        return false;
      }
    }

    async function setState(tabId, state, synced = true, reason) {
      const all = await tabs();
      if (!all[tabId]) return null;
      Object.assign(all[tabId], { state, synced, reason });
      await saveTabs(all);
      const labels = { ready: ["✓", "Ready for you to review and submit"], needs_you: ["!", "Needs you: some fields are empty"], failed: ["×", "Couldn't fill this form"], closed: ["×", "This job posting is closed"], applied: ["✓", "Submitted"] };
      const [text, label] = labels[state] || ["", ""];
      const title = REASONS[reason] || label;
      if (text) deps.badge(tabId, text, `HireLoop Auto Apply: ${title}`);
      return all[tabId];
    }

    function mayFill(entry, url) {
      const host = hostOf(url);
      const sites = Array.isArray(entry.sites) ? entry.sites : [siteOf(hostOf(entry.url))];
      return sites.includes(siteOf(host)) ? ownsPage(entry, url) : Boolean(deps.hiringHost && deps.hiringHost(host));
    }

    function keepsCompany(from, to) {
      const here = new URL(from);
      if (companyUnknown(here)) return false;
      if (to.hostname === here.hostname) return companyOf(to) === companyOf(here);
      const system = (host) => Boolean(deps.hiringHost && deps.hiringHost(host));
      return system(to.hostname) && !system(here.hostname) && !SHARED_HOSTS.test(here.hostname);
    }

    async function follow(tabId, link, from) {
      let url;
      try {
        url = new URL(link);
        if (!keepsCompany(from, url)) return false;
      } catch {
        return false;
      }
      const all = await tabs();
      const entry = all[tabId];
      if ((entry.state !== "filling" && !["site_down", "bot_check"].includes(entry.reason)) || entry.followed) return false;
      if (url.protocol !== "https:" || url.username || url.password || !mayFill(entry, url.href) || !(await deps.permitted(url.href))) return false;
      all[tabId] = { ...entry, followed: true, frames: {}, state: "filling", reason: undefined };
      await saveTabs(all);
      try {
        await deps.tabs.update(tabId, { url: url.href });
        return true;
      } catch {
        return false;
      }
    }

    /** Tells the server how the fill left the form, with the terms boxes it ticked. */
    async function report(tabId, jobId, state, reason, ticked = []) {
      const body = { state, ...(ticked.length ? { ticked } : {}) };
      const synced = await deps.applicantId()
        .then((applicant) => deps.api(`${base(applicant)}/${jobId}/fill`, { method: "PUT", body }))
        .then(() => true, () => false);
      const now = await tabs();
      if (now[tabId] && ticked.length) {
        if (synced) now[tabId].ticked = ticked;
        await saveTabs(now);
      }
      await setState(tabId, state, synced, reason);
      return state;
    }

    /**
     * Whether a page the tab loaded is still the job's form: the form's own
     * site, a hiring system's, or the page the posting's address first lands
     * on. Anywhere else the applicant went is left alone, so their details
     * never fill another site's form. A page it fills starts its reports afresh.
     */
    function pageAllowed(tabId, url) {
      return serial(async () => {
        const all = await tabs();
        const entry = all[tabId];
        if (!entry || !OPEN_STATES.has(entry.state)) return false;
        const host = hostOf(url);
        const sites = Array.isArray(entry.sites) ? entry.sites : [siteOf(hostOf(entry.url))];
        const postings = { ...(entry.postings || { [siteOf(hostOf(entry.url))]: postingOf(entry.url) }) };
        let ok = !url; // No address to read: Chrome itself keeps the fill to sites the extension may enter.
        if (host) {
          const site = siteOf(host);
          ok = !entry.landed || mayFill(entry, url);
          if (ok && !sites.includes(site)) sites.push(site);
          if (ok) postings[site] = postingOf(url) || (entry.landed && postings[site]) || null;
        }
        if (!ok) return false;
        all[tabId] = { ...entry, sites, postings, landed: true, frames: {} };
        await saveTabs(all);
        return true;
      });
    }

    /** A queue tab finished loading a page: fill it, unless it is done with or somewhere else. */
    async function loaded(tabId) {
      const open = tabs().then((all) => Boolean(all[tabId] && OPEN_STATES.has(all[tabId].state)));
      heard.set(tabId, open.catch(() => false));
      if (!(await open)) return;
      const tab = await getTab(tabId);
      if (!(await pageAllowed(tabId, (tab && tab.url) || ""))) {
        await serial(async () => {
          const now = (await tabs())[tabId];
          if (now && OPEN_STATES.has(now.state) && ((now.followed && now.state === "filling") || WAITING.has(now.reason))) {
            await report(tabId, now.jobId, "needs_you", "press_fill");
          }
        });
        return;
      }
      try {
        await deps.inject(tabId);
      } catch {
        // Retried once: a page can still be swapping in its form.
        try {
          await deps.inject(tabId);
        } catch (err) {
          await serial(async () => {
            const now = (await tabs())[tabId];
            if (!now || (now.state !== "filling" && now.reason !== "site_down")) return; // A later page of a form it already filled, or failed already.
            if (err && err.stale) {
              await setState(tabId, "needs_you", false, "updated");
              return;
            }
            if (/showing error page/i.test(err && err.message)) {
              await setState(tabId, "needs_you", false, "site_down");
              return;
            }
            await setState(tabId, "failed");
            await finish(await deps.applicantId(), now.jobId, "failed");
          });
        }
      }
    }

    async function closePosting(tabId, entry) {
      const applicant = await deps.applicantId().catch(() => null);
      const ok = Boolean(applicant) && (await finish(applicant, entry.jobId, "closed"));
      await setState(tabId, ok ? "closed" : "needs_you", ok);
      return ok ? "closed" : "needs_you";
    }

    /** One frame's count of what its fill left empty; the tab's state comes from every frame's. */
    function filled(tabId, counts, frameId = 0, page = "") {
      return serial(async () => {
        const all = await tabs();
        const entry = all[tabId];
        if (!entry || !OPEN_STATES.has(entry.state)) return null;
        if (!ownsPage(entry, page)) {
          if (entry.reason === "press_fill" && counts && counts.total) await setState(tabId, entry.state, entry.synced);
          return null;
        }
        const frames = { ...(entry.frames || {}), [Number.isInteger(frameId) ? frameId : 0]: counts };
        if (counts && counts.closed) return closePosting(tabId, entry);
        all[tabId] = { ...entry, frames };
        await saveTabs(all);
        let state = fillState(combine(Object.values(frames)));
        let reason;
        const top = frames[0] && frames[0].page;
        if (top && !(frames[0].total && !frames[0].account) && !Object.entries(frames).some(([id, c]) => id !== "0" && c && c.total)) {
          if (top.botCheck) reason = "bot_check";
          else if (top.press) {
            if (top.link && (await follow(tabId, top.link, page || entry.url))) return "filling";
            reason = "press_apply";
          }
          if (reason) state = "needs_you";
        }
        // A page with no form (a posting whose Apply button leads to it): the applicant goes on.
        if (!state) {
          if (entry.state !== "filling" && (!entry.reason || SUBMIT_WAITS.has(entry.reason))) return entry.state;
          state = "needs_you";
        }
        if (state === "ready" && Object.values(frames).some((c) => c && c.total > 0 && c.more)) {
          state = "needs_you";
          reason = "press_next";
        }
        if (state === "ready") reason = Object.values(frames).map((c) => c && c.total > 0 && c.waits).find((w) => SUBMIT_WAITS.has(w));
        // A Submit pressed for the applicant whose page then shows its form
        // again (a full-page submit that came back with an error): theirs now.
        if (entry.pressed && entry.state === "ready" && counts && counts.total > 0) {
          all[tabId] = { ...entry, frames, pressed: "returned" };
          await saveTabs(all);
          const back = await deps.applicantId()
            .then((applicant) => deps.api(`${base(applicant)}/${entry.jobId}/fill`, { method: "PUT", body: { state: "needs_you" } }))
            .then(() => true, () => false);
          await setState(tabId, "needs_you", back);
          deps.badge(tabId, "!", "HireLoop pressed Submit, but the form came back. Check it and submit it yourself.");
          return "needs_you";
        }
        if (state === "ready" && !entry.pressed && (await pressedBefore(entry.jobId))) {
          state = "needs_you";
          reason = "submit_unsure";
        }
        const ticked = combine(Object.values(frames)).ticked;
        const fresh = ticked.filter((t) => !(entry.ticked || []).includes(t));
        const same = state === entry.state && entry.synced && reason === entry.reason && !fresh.length;
        if (!same) await report(tabId, entry.jobId, state, reason, ticked);
        if (state === "ready" && !entry.pressed && deps.press) await pressFor(tabId, frames);
        return state;
      });
    }

    const pressedKey = async (jobId) => `${await deps.applicantId()}/${jobId}`;
    const pressedJobs = async () => (await deps.kept.get("pressedJobs")) || [];
    const pressedBefore = async (jobId) => pressedKey(jobId).then(async (key) => (await pressedJobs()).includes(key)).catch(() => false);

    async function rememberPress(jobId, on) {
      try {
        const key = await pressedKey(jobId);
        const rest = (await pressedJobs()).filter((one) => one !== key);
        await deps.kept.set({ pressedJobs: on ? [...rest, key].slice(-MAX_PRESSED) : rest });
        return true;
      } catch {
        return false;
      }
    }

    /** Submit for me: presses the Ready tab's one final Submit, once. */
    async function pressFor(tabId, frames) {
      const frameId = submitFrame(frames);
      if (frameId == null) return false;
      const all = await tabs();
      if (!all[tabId] || all[tabId].state !== "ready" || all[tabId].pressed || all[tabId].refilled) return false;
      if (!(await rememberPress(all[tabId].jobId, true))) return false;
      all[tabId].pressed = true;
      await saveTabs(all);
      const pressed = await Promise.resolve(deps.press(tabId, frameId)).catch(() => null);
      if (pressed === false) {
        await rememberPress(all[tabId].jobId, false);
        const now = await tabs();
        if (now[tabId]) {
          delete now[tabId].pressed;
          await saveTabs(now);
        }
      }
      if (pressed) deps.badge(tabId, "↑", "HireLoop Auto Apply: submitting for you");
      return Boolean(pressed);
    }

    /** A Submit pressed for the applicant that the page never confirmed: the job needs them. */
    function stuck(tabId) {
      return serial(async () => {
        const entry = (await tabs())[tabId];
        if (!entry || !entry.pressed || entry.state !== "ready") return null;
        const synced = await deps.applicantId()
          .then((applicant) => deps.api(`${base(applicant)}/${entry.jobId}/fill`, { method: "PUT", body: { state: "needs_you" } }))
          .then(() => true, () => false);
        await setState(tabId, "needs_you", synced, "submit_unsure");
        return "needs_you";
      });
    }

    /** The applicant's own submit went in: answers true when this was a queue tab. */
    function submitted(tabId) {
      return serial(async () => {
        const entry = (await tabs())[tabId];
        if (!entry) return false;
        if (entry.state === "applied") return true;
        const applicant = await deps.applicantId().catch(() => null);
        const ok = Boolean(applicant) && (await finish(applicant, entry.jobId, "submitted"));
        if (ok) await rememberPress(entry.jobId, false);
        await setState(tabId, ok ? "applied" : entry.state, entry.synced);
        if (!ok) deps.badge(tabId, "!", "HireLoop couldn't tell your server this was submitted. Mark it on the Auto Apply page.");
        return true;
      });
    }

    async function groupHolds(tab) {
      if (!tab || !(tab.groupId >= 0)) return false;
      try {
        return (await deps.tabGroups.get(tab.groupId)).title === GROUP;
      } catch {
        return false;
      }
    }

    const inGroup = async (tabId) => groupHolds(await deps.tabs.get(tabId).catch(() => null));

    async function closeApplied(tabId, from, wait) {
      const jobId = await appliedJob(tabId);
      return Boolean(jobId) && closeAfter(tabId, from, async () => (await appliedJob(tabId)) === jobId, wait);
    }

    const closeGrouped = (tabId, from, wait) => closeAfter(tabId, from, groupHolds, wait);

    async function closeAfter(tabId, from, still, wait = CLOSE_MS) {
      if (!from) return false;
      await new Promise((resolve) => setTimeout(resolve, wait));
      return serial(async () => {
        const tab = await deps.tabs.get(tabId).catch(() => null);
        if (!tab || !tab.url || tab.pendingUrl || !(await still(tab))) return false;
        if (!sameForm(tab.url, from) && !deps.confirmed(tab.url)) return false;
        return deps.tabs.remove(tabId).then(() => true, () => false);
      });
    }

    /** Chrome closed the tab: a queue tab not yet submitted shows as Tab Closed. */
    function removed(tabId) {
      heard.delete(tabId);
      return serial(() => forget(tabId, true));
    }

    async function isQueueTab(tabId, page = "") {
      return Boolean(await openJob(tabId, page));
    }

    async function openJob(tabId, page = "") {
      const entry = (await tabs())[tabId];
      return entry && ownsPage(entry, page) ? entry.jobId : null;
    }

    async function appliedJob(tabId) {
      const entry = (await tabs())[tabId];
      return entry && entry.state === "applied" ? entry.jobId : null;
    }

    return { open, status, show, close, loaded, filled, stuck, submitted, closeApplied, closeGrouped, inGroup, removed, isQueueTab, appliedJob, openJob };
  }

  return { create, fillState, formUrl, resumeOf, submitFrame, MAX_TABS, REASONS, SUBMIT_WAITS };
});
