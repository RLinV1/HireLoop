// The extension's service worker: the only part that talks to the network,
// and only to the self-hosted server the applicant configured. It keeps the
// sign-in tokens, answers the side panel and the on-demand content script, and
// injects the filler into the active tab when asked (toolbar or shortcut).
/* global importScripts, jfhServer, jfhQueue, __jfh */
"use strict";

importScripts("shared/server.js", "content/submitted.js", "queue.js");

const CONTENT_FILES = [
  "src/content/text.js",
  "src/content/profile.js",
  "src/content/matcher.js",
  "src/content/options.js",
  "src/content/job.js",
  "src/content/scan.js",
  "src/content/fill.js",
  "src/content/account.js",
  "src/content/workday.js",
  "src/shared/ats.js",
  "src/content/submitted.js",
  "src/content/review.js",
  "src/content/main.js",
];
const BUNDLE_TTL_MS = 2 * 60 * 1000;
const REFRESH_MARGIN_S = 60;

// Tokens: the short-lived access token in session storage (memory, cleared
// when the browser closes), the refresh token in this extension's own
// IndexedDB so the applicant stays signed in. Neither is readable by the
// content script: session storage defaults to trusted contexts (never
// loosened here), and IndexedDB belongs to the extension's origin. The
// content script never asks for tokens, only for results.
const local = chrome.storage.local;
const session = chrome.storage.session;

// chrome.storage.local holds the server address every token request goes
// to. Chrome opens it to content scripts by default, which run inside web
// pages (with Auto Apply, any https page), so lock it to the extension's own
// pages and this worker. No content script reads storage: a review learns
// of a new server or account from this worker ("reviewReset" below).
// Set on every start, before any message is answered.
if (typeof local.setAccessLevel === "function") {
  local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" }).catch(() => {});
}

// One read-modify-write of a session storage key at a time. Two messages
// handled together would otherwise both read the old value, and the second
// write would drop the first one's change (the resume picks, the pending
// submits, the tracked links). Work for one key runs in order; never nest
// two calls for the same key.
const keyLocks = new Map();

function locked(key, work) {
  const run = (keyLocks.get(key) || Promise.resolve()).then(work);
  const tail = run.catch(() => {});
  keyLocks.set(key, tail);
  tail.then(() => {
    if (keyLocks.get(key) === tail) keyLocks.delete(key);
  });
  return run;
}

let secretsDb = null;

function openSecrets() {
  if (secretsDb) return secretsDb;
  secretsDb = new Promise((resolve, reject) => {
    const req = indexedDB.open("jfh-secrets", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("kv");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      secretsDb = null;
      reject(req.error);
    };
  });
  return secretsDb;
}

async function secretOp(mode, op) {
  const db = await openSecrets();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("kv", mode);
    const req = op(tx.objectStore("kv"));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

const readSecret = (key) => secretOp("readonly", (s) => s.get(key));
const writeSecret = (key, value) => secretOp("readwrite", (s) => s.put(value, key));
const deleteSecret = (key) => secretOp("readwrite", (s) => s.delete(key));

/** The refresh token, moved out of chrome.storage.local if an older version kept it there. */
async function storedRefreshToken() {
  const old = await local.get("refreshToken");
  if (old.refreshToken) {
    await writeSecret("refreshToken", old.refreshToken);
    await local.remove("refreshToken");
  }
  return (await readSecret("refreshToken")) || null;
}

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function settings() {
  const stored = await local.get(["apiUrl", "webUrl", "email"]);
  return { ...stored, refreshToken: await storedRefreshToken() };
}

async function hasPermission(apiUrl) {
  const s = jfhServer.normalizeServer(apiUrl);
  if (!s.ok) return false;
  return chrome.permissions.contains({ origins: [s.pattern] });
}

async function serverBase() {
  const { apiUrl } = await settings();
  if (!apiUrl) throw new ApiError("Set your server's address in the HireLoop side panel first.", 0);
  const s = jfhServer.normalizeServer(apiUrl);
  if (!s.ok) throw new ApiError(s.error, 0);
  if (!(await chrome.permissions.contains({ origins: [s.pattern] }))) {
    throw new ApiError("The extension isn't allowed to reach your server yet. Open the side panel and connect again.", 0);
  }
  return s.base;
}

function detailOf(body, fallback) {
  if (!body) return fallback;
  const d = body.detail;
  if (typeof d === "string") return d;
  if (d && typeof d.message === "string") return d.message;
  if (Array.isArray(d) && d[0] && d[0].msg) return d[0].msg;
  return fallback;
}

// `base` is only for `connect`, which checks a new address (already allowed by
// the user) before it is saved; every other call uses the saved one.
async function raw(path, { method = "GET", body, token, accept = "json", base: checked } = {}) {
  const base = checked || (await serverBase());
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "omit",
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Couldn't reach your server. Is it running?", 0);
  }
  if (accept === "bytes" && res.ok) return res;
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) throw new ApiError(detailOf(data, `Your server answered ${res.status}.`), res.status);
  return data;
}

async function storeSession(s) {
  await session.set({ accessToken: s.access_token, expiresAt: s.expires_at });
  await writeSecret("refreshToken", s.refresh_token);
  if (s.email) await local.set({ email: s.email });
}

async function clearSession() {
  await session.remove(["accessToken", "expiresAt", "bundle", "bundleAt", "bundleKey", "resume", "resumeChoice"]);
  await deleteSecret("refreshToken");
  await local.remove(["refreshToken", "email"]);
}

let refreshing = null;

async function refreshTokens() {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const { refreshToken } = await settings();
    if (!refreshToken) throw new ApiError("Sign in from the HireLoop side panel first.", 401);
    try {
      const s = await raw("/autofill/session/refresh", { method: "POST", body: { refresh_token: refreshToken } });
      await storeSession(s);
      return s.access_token;
    } catch (err) {
      if (err.status === 401) await clearSession();
      throw err.status === 401 ? new ApiError("You were signed out. Sign in again from the side panel.", 401) : err;
    }
  })();
  try {
    return await refreshing;
  } finally {
    refreshing = null;
  }
}

async function accessToken() {
  const { accessToken: token, expiresAt } = await session.get(["accessToken", "expiresAt"]);
  if (token && expiresAt && expiresAt - REFRESH_MARGIN_S > Date.now() / 1000) return token;
  return refreshTokens();
}

/** An authenticated call; a 401 refreshes the tokens once and tries again. */
async function api(path, options = {}) {
  let token = await accessToken();
  try {
    return await raw(path, { ...options, token });
  } catch (err) {
    if (err.status !== 401) throw err;
    token = await refreshTokens();
    return raw(path, { ...options, token });
  }
}

/**
 * Signs out at the server too, so the refresh token kept on this computer
 * can't be used again, then forgets the tokens. Best effort: a server that
 * can't be reached still leaves this browser signed out.
 */
async function signOut() {
  try {
    const { refreshToken } = await settings();
    if (refreshToken) {
      const token = await accessToken();
      await raw("/autofill/session/logout", { method: "POST", token });
    }
  } catch {
    /* signed out locally either way */
  }
  await clearSession();
}

/**
 * The applicant's data as the resume a tab's form gets shows it (GET
 * /autofill/me, docs/extension-resume.md): the resume switched to in that
 * tab's panel, else the server's pick for the page (tailored, else starred).
 * One cached copy, keyed by that resume and page.
 */
async function bundle({ fresh = false, tabId = null, pageUrl = "" } = {}) {
  const choice = await chosenResume(tabId);
  const q = new URLSearchParams();
  if (pageUrl) q.set("page_url", String(pageUrl).slice(0, 2000));
  if (choice) {
    q.set("resume_kind", choice.kind);
    q.set("resume_id", choice.id);
  }
  const key = q.toString();
  const cached = await session.get(["bundle", "bundleAt", "bundleKey"]);
  if (!fresh && cached.bundle && cached.bundleKey === key && Date.now() - cached.bundleAt < BUNDLE_TTL_MS) return cached.bundle;
  const data = await api(key ? `/autofill/me?${key}` : "/autofill/me");
  await session.set({ bundle: data, bundleAt: Date.now(), bundleKey: key });
  return data;
}

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let out = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) out += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(out);
}

// The resume a tab's form gets: the one the applicant switched to in that
// tab's panel, else the server's pick (GET /autofill/me: the starred one).
// Kept per tab in session storage, which pages cannot read, and dropped when
// the tab closes or the browser does.
const RESUME_KINDS = new Set(["uploaded", "built"]);
const CONNECTION_KINDS = new Set(["recruiter", "hiring_team", "peers", "alumni", "company"]);

async function tabChoices() {
  return (await session.get("resumeChoice")).resumeChoice || {};
}

async function chosenResume(tabId) {
  if (tabId == null) return null;
  return (await tabChoices())[tabId] || null;
}

async function chooseResume(tabId, choice) {
  if (tabId == null) throw new ApiError("Not allowed from here.", 0);
  return locked("resumeChoice", async () => {
    const all = await tabChoices();
    if (choice && RESUME_KINDS.has(choice.kind) && REQUEST_ID.test(String(choice.id || ""))) {
      all[tabId] = { kind: choice.kind, id: choice.id, name: String(choice.name || "Resume").slice(0, 200) };
    } else {
      delete all[tabId];
    }
    await session.set({ resumeChoice: all });
    return all[tabId] || null;
  });
}

chrome.tabs.onRemoved.addListener((tabId) => {
  chooseResume(tabId, null).catch(() => {});
});

/**
 * The resume a tab's form gets, as {kind, id}: the one picked for that tab
 * (in the side panel, the review panel or Auto Apply's Up Next), else the
 * server's pick for the page. The fill attaches it and the AI writes the
 * form's answers from it (docs/extension-resume.md). Null with no resume.
 */
async function formResume(tabId, pageUrl) {
  const choice = await chosenResume(tabId);
  if (choice) return { kind: choice.kind, id: choice.id };
  try {
    const data = await bundle({ tabId, pageUrl });
    const r = data && data.resume;
    return r && RESUME_KINDS.has(r.kind || "uploaded") && REQUEST_ID.test(String(r.id || "")) ? { kind: r.kind || "uploaded", id: r.id } : null;
  } catch {
    return null; // The server picks again from the page.
  }
}

/** The request fields that name the form's resume (POST /autofill/draft, /autofill/claude/requests). */
async function resumeFields(message, sender) {
  const r = await formResume(tabOf(message, sender), pageOf(message, sender));
  return { resume_kind: r ? r.kind : null, resume_id: r ? r.id : null };
}

/** The resumes the panel offers for a page, with the one this tab uses. */
async function resumes(tabId, pageUrl) {
  const q = new URLSearchParams();
  if (pageUrl) q.set("page_url", String(pageUrl).slice(0, 2000));
  const data = await api(`/autofill/resumes?${q}`);
  const choice = await chosenResume(tabId);
  const chosen = choice && data.resumes.find((r) => r.kind === choice.kind && r.id === choice.id);
  return { ...data, chosen: chosen || data.picked || null };
}

async function resume(tabId, pageUrl) {
  let pick = await chosenResume(tabId);
  if (!pick) {
    const data = await bundle({ tabId, pageUrl });
    if (!data.resume) return null;
    pick = { kind: data.resume.kind || "uploaded", id: data.resume.id, name: data.resume.filename };
  }
  const res = await api(`/autofill/resumes/${pick.kind}/${pick.id}/file`, { accept: "bytes" });
  const type = (res.headers.get("content-type") || "application/pdf").split(";")[0];
  const buffer = await res.arrayBuffer();
  const name = pick.kind === "built" && !/\.pdf$/i.test(pick.name) ? `${pick.name}.pdf` : pick.name;
  return { name, type, base64: toBase64(buffer) };
}

/** Where a message's page is: the content script's own page from Chrome, else the side panel's active tab. */
function pageOf(message, sender) {
  return sender.tab ? sender.url || "" : String(message.pageUrl || "");
}

function tabOf(message, sender) {
  return sender.tab ? sender.tab.id : Number.isInteger(message.tabId) ? message.tabId : null;
}

async function inject(tabId) {
  const files = CONTENT_FILES;
  try {
    await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files });
  } catch {
    // Frames the extension may not enter (another site's embedded form):
    // fill the page itself.
    await chrome.scripting.executeScript({ target: { tabId }, files });
  }
}

async function status() {
  const { apiUrl, webUrl, refreshToken, email } = await settings();
  return {
    apiUrl: apiUrl || "",
    defaultApiUrl: jfhServer.DEFAULT_API_URL,
    webUrl: webUrl || "",
    connected: Boolean(apiUrl) && (await hasPermission(apiUrl)),
    signedIn: Boolean(refreshToken),
    email: email || "",
  };
}

const POPUP_ONLY = new Set([
  "status", "connect", "signIn", "signOut", "disconnect", "fillTab", "autoApply", "autoApplyAllowed",
  // The personal Claude token is shown and made only in the side panel, never to a page.
  "claudeToken", "claudeNewToken", "claudeRevokeToken",
]);

const LETTER_FORMATS = new Set(["pdf", "docx", "txt"]);

/** The query for a cover letter lookup: what the page says about the job. */
function letterQuery(message) {
  const q = new URLSearchParams();
  q.set("page_url", String(message.pageUrl || "").slice(0, 2000));
  if (message.company) q.set("company", String(message.company).slice(0, 300));
  if (message.title) q.set("title", String(message.title).slice(0, 300));
  return q.toString();
}

/** One format of a saved cover letter, as base64 for the content script to attach. */
async function coverLetterFile(message) {
  if (!REQUEST_ID.test(String(message.id || ""))) throw new ApiError("Not a letter id.", 0);
  if (!LETTER_FORMATS.has(message.format)) throw new ApiError("Not a letter format.", 0);
  const res = await api(`/autofill/cover-letter/${message.id}/file?format=${message.format}`, { accept: "bytes" });
  const type = (res.headers.get("content-type") || "").split(";")[0];
  return { type, base64: toBase64(await res.arrayBuffer()) };
}

// --- Auto-track (openspec/specs/extension-autofill) ---
// The applicant's own Submit, seen by the content script, leaves a pending
// note for its tab. When the page then says the application went in (the
// content script sees it, or this worker reads the page the tab moved to),
// the job goes on their tracker as Applied, once. Never presses anything.
const PENDING_MS = 10 * 60 * 1000;

/** Auto-track is on unless the applicant turned it off in the side panel. */
async function autoTrackOn() {
  const { autoTrack } = await local.get("autoTrack");
  return autoTrack !== false;
}

async function pendingSubmits() {
  const { pendingSubmits: all = {} } = await session.get("pendingSubmits");
  const now = Date.now();
  for (const [tab, p] of Object.entries(all)) if (!p || now - p.at > PENDING_MS) delete all[tab];
  return all;
}

function setPending(tabId, value) {
  return locked("pendingSubmits", async () => {
    const all = await pendingSubmits();
    if (value) all[tabId] = value;
    else delete all[tabId];
    await session.set({ pendingSubmits: all });
  });
}

/** Notes a link as tracked; false when it already was in the last ten minutes. */
function markTracked(url) {
  return locked("trackedLinks", async () => {
    const { trackedLinks = {} } = await session.get("trackedLinks");
    const now = Date.now();
    for (const [link, at] of Object.entries(trackedLinks)) if (now - at > PENDING_MS) delete trackedLinks[link];
    if (trackedLinks[url]) return false;
    trackedLinks[url] = now;
    await session.set({ trackedLinks });
    return true;
  });
}

function unmarkTracked(url) {
  return locked("trackedLinks", async () => {
    const { trackedLinks = {} } = await session.get("trackedLinks");
    delete trackedLinks[url];
    await session.set({ trackedLinks });
  });
}

/** The job a content script names, at the address Chrome gives for its frame. */
function submittedJob(message, sender) {
  if (!sender.tab || sender.tab.id == null) throw new ApiError("Not allowed from here.", 0);
  const job = message.job || {};
  return __jfh.submitted.trackedJob({ company: job.company, title: job.title }, sender.url || "");
}

/** Adds the job to the tracker and marks it applied; the server keeps one per link. */
async function trackApplied(job) {
  const added = await api("/jobs/added-by-link", {
    method: "POST",
    body: { url: job.url, company: job.company, title: job.title, track_only: true },
  });
  return api(`/jobs/${added.job_id}/applied`, { method: "POST" });
}

function badge(tabId, text, title) {
  chrome.action.setBadgeText({ tabId, text }).catch(() => {});
  chrome.action.setBadgeBackgroundColor({ tabId, color: text === "!" ? "#b42318" : "#4b3df5" }).catch(() => {});
  chrome.action.setTitle({ tabId, title }).catch(() => {});
}

/** One submit, tracked once: the first sign that it went in wins. */
async function confirmSubmit(tabId, fallback) {
  // A queue tab: the server's own application finishes as submitted, which
  // also sends the applicant's Gmail notice (POST .../finish).
  if (tabId != null && (await queue.isQueueTab(tabId))) {
    await setPending(tabId, null);
    return queue.submitted(tabId);
  }
  const pending = (await pendingSubmits())[tabId];
  const job = (pending && pending.job) || fallback;
  if (!job) return false;
  await setPending(tabId, null);
  // The page and this worker can both see one confirmation: count it once.
  if (!(await markTracked(job.url))) return false;
  if (!(await autoTrackOn())) return false;
  try {
    await trackApplied(job);
    badge(tabId, "✓", `HireLoop: tracked ${job.title} at ${job.company} as Applied`);
    await notifySubmitted(job);
    return true;
  } catch (err) {
    await unmarkTracked(job.url);
    badge(tabId, "!", `HireLoop couldn't track this application: ${err && err.message ? err.message : err}. Use Track this application in the panel.`);
    return false;
  }
}

/**
 * The applicant's Gmail notice for a form the queue doesn't track
 * (POST .../gmail/notify; docs/gmail-notifications.md). The server sends
 * nothing when Gmail isn't connected or that notice is off. Best effort.
 */
async function notifySubmitted(job) {
  try {
    const { applicant_id: applicant } = await bundle();
    if (!REQUEST_ID.test(String(applicant || ""))) return;
    await api(`/applicants/${applicant}/gmail/notify`, {
      method: "POST",
      body: {
        kind: "submitted",
        title: String(job.title || "").slice(0, 200) || null,
        company: String(job.company || "").slice(0, 200) || null,
        link: /^https?:\/\//.test(job.url) ? job.url.slice(0, 2048) : null,
      },
    });
  } catch {
    /* A notice never gets in the way of tracking. */
  }
}

/** Reads the tab (each frame Chrome still lets this extension in) for a
 *  confirmation, after a full-page submit took the content script away. */
async function checkTab(tabId) {
  if (!(await pendingSubmits())[tabId]) return;
  let frames;
  try {
    frames = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: () => ({ url: location.href, text: ((document.body && document.body.innerText) || "").slice(0, 20000) }),
    });
  } catch {
    return; // The tab left the site, or Chrome no longer lets the extension in.
  }
  if (frames.some((f) => f.result && __jfh.submitted.isConfirmation(f.result))) await confirmSubmit(tabId, null);
}

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status !== "complete") return;
  checkTab(tabId).catch(() => {});
  queue.loaded(tabId).catch(() => {});
});
chrome.tabs.onRemoved.addListener((tabId) => {
  setPending(tabId, null).catch(() => {});
  queue.removed(tabId).catch(() => {});
});

// --- Auto Apply's queue (src/queue.js) and the web app's bridge to it ---
const queue = jfhQueue.create({
  api,
  inject,
  applicantId: async () => {
    const data = await bundle();
    const id = data && (data.applicant_id || (data.profile && data.profile.id));
    if (!REQUEST_ID.test(String(id || ""))) throw new ApiError("Your server didn't name your HireLoop profile.", 0);
    return id;
  },
  signedIn: async () => {
    const { apiUrl, refreshToken } = await settings();
    return Boolean(apiUrl && refreshToken && (await hasPermission(apiUrl)));
  },
  permitted: async (url) => {
    const u = new URL(url);
    return chrome.permissions.contains({ origins: [`${u.protocol}//${u.hostname}/*`] });
  },
  // Up Next's pick for a job (sent_resume): the resume its tab's fill
  // attaches and its AI answers read.
  chooseResume,
  tabs: chrome.tabs,
  windows: chrome.windows,
  store: {
    get: async (key) => (await session.get(key))[key],
    set: (value) => session.set(value),
  },
  badge,
});

/** Every job site the queue opens: Auto Apply's one broad permission. */
const JOB_SITES = ["https://*/*"];
const BRIDGE_ID = "hireloop-web-bridge";

/** The web app's address, as the server named it, and its host permission. */
async function webApp() {
  const { webUrl } = await settings();
  const s = jfhServer.normalizeServer(webUrl || "");
  return webUrl && s.ok ? s : null;
}

/**
 * Lets the web app's own pages reach the extension: src/web/bridge.js runs
 * on the web app's host, and the worker answers only its exact origin
 * (`fromWebApp`). Registered again after Connect and Auto Apply's Allow.
 */
async function ensureBridge() {
  if (!chrome.scripting.registerContentScripts) return false;
  try {
    await chrome.scripting.unregisterContentScripts({ ids: [BRIDGE_ID] });
  } catch {
    /* none yet */
  }
  const web = await webApp();
  if (!web || !(await chrome.permissions.contains({ origins: [web.pattern] }))) return false;
  await chrome.scripting.registerContentScripts([
    { id: BRIDGE_ID, matches: [web.pattern], js: ["src/web/bridge.js"], runAt: "document_start" },
  ]);
  // The web app's tabs already open get it now, not on their next load.
  const open = await chrome.tabs.query({ url: web.pattern }).catch(() => []);
  for (const tab of open) chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["src/web/bridge.js"] }).catch(() => {});
  return true;
}

/** Gives back host access, one pattern at a time so one Chrome refuses doesn't keep the rest. */
async function removeHostAccess(origins) {
  for (const origin of new Set(origins)) await chrome.permissions.remove({ origins: [origin] }).catch(() => false);
}

// A new server address or account ends every open review
// (src/content/review.js): its rows came from the old one. Content scripts
// can't watch chrome.storage (it is locked to the extension's own pages,
// above), so this worker tells each tab. Tabs without a review ignore it.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !(changes.email || changes.apiUrl)) return;
  chrome.tabs.query({}).then((tabs) => {
    for (const tab of tabs) if (tab.id != null) chrome.tabs.sendMessage(tab.id, { type: "reviewReset" }).catch(() => {});
  }).catch(() => {});
});

async function autoApplyStatus() {
  const web = await webApp();
  return {
    jobSites: await chrome.permissions.contains({ origins: JOB_SITES }),
    webApp: Boolean(web) && (await chrome.permissions.contains({ origins: [web.pattern] })),
    webPattern: web ? web.pattern : null,
    autoApplyUrl: web ? new URL("/auto-apply", web.base).href : null,
  };
}

async function pinned() {
  try {
    return Boolean((await chrome.action.getUserSettings()).isOnToolbar);
  } catch {
    return null;
  }
}

/** A message from the web app's own page (src/web/bridge.js), answered in its own words. */
async function fromWebApp(message, sender) {
  const web = await webApp();
  let from = null;
  try {
    from = new URL(sender.origin || sender.url || "").origin;
  } catch {
    from = null;
  }
  if (!web || !sender.tab || from !== web.origin) throw new ApiError("Not allowed from this page.", 0);
  const m = message && typeof message === "object" ? message : {};
  const jobId = String(m.jobId || "");
  try {
    switch (m.type) {
      case "ping": {
        const { refreshToken } = await settings();
        return { ok: true, installed: true, signedIn: Boolean(refreshToken), pinned: await pinned(), version: chrome.runtime.getManifest().version };
      }
      case "run/open":
        return { ok: true, ...(await queue.open({ jobIds: m.jobIds, windowId: sender.tab.windowId })) };
      case "run/status":
        return { ok: true, ...(await queue.status()) };
      case "run/show":
        return { ok: true, shown: await queue.show(jobId) };
      case "run/close":
        return { ok: true, closed: await queue.close(jobId) };
      default:
        return { ok: false, error: "This version of the HireLoop extension can't do that." };
    }
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

/** What a content script reports about one fill: four small numbers, nothing from the page. */
function countsOf(message) {
  const c = (message && message.counts) || {};
  const n = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(10000, Math.floor(Number(v)))) : 0);
  return { total: n(c.total), needs: n(c.needs), questions: n(c.questions), account: Boolean(c.account) };
}

chrome.runtime.onStartup.addListener(() => {
  ensureBridge().catch(() => {});
});
chrome.runtime.onInstalled.addListener(() => {
  ensureBridge().catch(() => {});
});

const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requestPath(id) {
  if (!REQUEST_ID.test(String(id || ""))) throw new ApiError("Not a request id.", 0);
  return `/autofill/claude/requests/${id}`;
}

/**
 * The address of the page (or frame) a content script runs in, from Chrome,
 * never from the message: a saved site password goes only to that site's
 * own page. https only (http for this computer, for tests).
 */
function senderPage(sender) {
  if (!sender.tab) throw new ApiError("Not allowed from here.", 0);
  let url;
  try {
    url = new URL(sender.url || "");
  } catch {
    throw new ApiError("This page has no web address.", 0);
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
    throw new ApiError("Passwords are filled on https pages only.", 0);
  }
  return url.href;
}

// Hiring systems whose forms a company's own careers page embeds in a frame
// (Greenhouse and Lever boards, Workday, iCIMS and the like).
const HIRING_HOSTS = [
  "greenhouse.io", "lever.co", "myworkdayjobs.com", "myworkday.com", "workday.com", "ashbyhq.com",
  "smartrecruiters.com", "icims.com", "jobvite.com", "workable.com", "taleo.net", "successfactors.com",
  "successfactors.eu", "bamboohr.com", "recruitee.com", "breezy.hr", "jazzhr.com", "applytojob.com",
];

/**
 * Whether a content script's frame may ask for the user's data. The top page
 * may; a frame inside it only when it is the same site as the tab or a known
 * hiring system's form, so an ad or other third-party frame on a job page
 * gets nothing.
 */
function frameAllowed(sender) {
  if (!sender.tab || !Number.isInteger(sender.frameId) || sender.frameId === 0) return true;
  let frame;
  try {
    frame = new URL(sender.url || "");
  } catch {
    return false;
  }
  try {
    if (sender.tab.url && new URL(sender.tab.url).origin === frame.origin) return true;
  } catch {
    // no readable top address: fall through to the hiring systems
  }
  const host = frame.hostname.toLowerCase();
  return frame.protocol === "https:" && HIRING_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}

async function handle(message, sender) {
  // The side panel is an extension page; a content script's sender is the web page it runs in.
  const fromPage = !String(sender.url || "").startsWith(chrome.runtime.getURL(""));
  if (fromPage && POPUP_ONLY.has(message.type)) throw new ApiError("Not allowed from a page.", 0);
  if (fromPage && !frameAllowed(sender)) throw new ApiError("Not allowed from a frame on this page.", 0);
  switch (message.type) {
    case "status":
      return status();
    case "connect": {
      const s = jfhServer.normalizeServer(message.apiUrl);
      if (!s.ok) throw new ApiError(s.error, 0);
      if (!(await chrome.permissions.contains({ origins: [s.pattern] }))) {
        throw new ApiError("Allow the extension to reach that address to continue.", 0);
      }
      // Check the new address before saving it, and drop the old session
      // before any call can use it: until then the saved address stays the
      // one the tokens belong to, so no token reaches an unchecked server.
      const previous = (await settings()).apiUrl;
      let config;
      try {
        config = await raw("/autofill/config", { base: s.base });
      } catch (err) {
        throw new ApiError(`That address didn't answer like a HireLoop API: ${err.message}`, 0);
      }
      if (!config || config.service !== "workit-autofill") {
        throw new ApiError("That address isn't a HireLoop API with the form helper routes.", 0);
      }
      if (previous && previous !== s.base) await clearSession();
      await local.set({ apiUrl: s.base, webUrl: config.web_url || "" });
      await ensureBridge().catch(() => false);
      return status();
    }
    case "signIn": {
      const s = await raw("/autofill/session", { method: "POST", body: { email: message.email, password: message.password } });
      await storeSession(s);
      await session.remove(["bundle", "bundleAt"]);
      try {
        await bundle({ fresh: true }); // checks the account is an applicant's
      } catch (err) {
        // A company or admin account answers 403: don't stay signed in with
        // tokens every fill would be refused with.
        if (err.status === 403) await signOut();
        throw err;
      }
      return status();
    }
    case "signOut":
      await signOut();
      return status();
    case "disconnect": {
      // Forget server: sign out, forget both addresses, drop the web app's
      // bridge, and take back every host access the extension was given
      // (the server's, the web app's and Auto Apply's job sites).
      const { apiUrl } = await settings();
      const web = await webApp();
      await signOut();
      await local.remove(["apiUrl", "webUrl"]);
      await ensureBridge().catch(() => false);
      const server = jfhServer.normalizeServer(apiUrl || "");
      await removeHostAccess([...(server.ok ? [server.pattern] : []), ...(web ? [web.pattern] : []), ...JOB_SITES]);
      return status();
    }
    case "fillTab":
      await inject(message.tabId);
      return true;
    case "autoApply":
      return autoApplyStatus();
    case "autoApplyAllowed":
      await ensureBridge();
      return autoApplyStatus();
    case "webApp":
      return fromWebApp(message.message, sender);
    case "queueFill":
      if (!sender.tab || sender.tab.id == null) throw new ApiError("Not allowed from here.", 0);
      return queue.filled(sender.tab.id, countsOf(message));
    case "bundle":
      return bundle({ fresh: Boolean(message.fresh), tabId: tabOf(message, sender), pageUrl: pageOf(message, sender) });
    case "resume":
      return resume(tabOf(message, sender), pageOf(message, sender));
    case "resumes":
      return resumes(tabOf(message, sender), pageOf(message, sender));
    case "chooseResume":
      return chooseResume(tabOf(message, sender), message.choice);
    case "draft":
      return api("/autofill/draft", {
        method: "POST",
        body: {
          question: String(message.question || "").slice(0, 2000),
          page_text: String(message.pageText || "").slice(0, 60000),
          company: message.company ? String(message.company).slice(0, 300) : null,
          title: message.title ? String(message.title).slice(0, 300) : null,
          max_words: Number(message.maxWords) || 150,
          page_url: pageOf(message, sender).slice(0, 2000) || null,
          ...(await resumeFields(message, sender)),
        },
      });
    case "aiStatus": {
      // Which model can write this form's answers now (GET /autofill/ai),
      // unless the applicant turned AI answers off in the extension (on by default).
      const { autoDraft } = await chrome.storage.local.get("autoDraft");
      if (autoDraft === false) return { off: true };
      return api("/autofill/ai");
    }
    case "siteAccountForSignup": {
      const url = senderPage(sender);
      const data = await bundle({ tabId: tabOf(message, sender), pageUrl: url });
      const login = (data.profile && (data.profile.contact_email || data.profile.email)) || null;
      const max = Number(message.maxLength);
      return api("/site-accounts/for-page", {
        method: "POST",
        body: { url, label: String(message.label || "").slice(0, 200), login, max_length: max > 0 ? Math.min(max, 1000) : null },
      });
    }
    case "siteAccountsForSignIn":
      return api("/site-accounts/sign-in", { method: "POST", body: { url: senderPage(sender) } });
    case "claudeAsk":
      return api("/autofill/claude/requests", {
        method: "POST",
        body: {
          page_url: String(message.pageUrl || "").slice(0, 2000),
          company: message.company ? String(message.company).slice(0, 300) : null,
          title: message.title ? String(message.title).slice(0, 300) : null,
          posting: String(message.posting || "").slice(0, 60000),
          cover_letter: Boolean(message.coverLetter),
          questions: (Array.isArray(message.questions) ? message.questions : []).slice(0, 40).map((q) => ({
            id: String(q.id).slice(0, 100),
            question: String(q.question || "").slice(0, 2000),
            max_length: Number(q.max_length) > 0 ? Math.floor(Number(q.max_length)) : null,
            required: Boolean(q.required),
          })),
          ...(await resumeFields(message, sender)),
        },
      });
    case "coverLetter":
      return api(`/autofill/cover-letter?${letterQuery(message)}`);
    case "coverLetterWrite":
      return api("/autofill/cover-letter", {
        method: "POST",
        body: {
          page_url: String(message.pageUrl || "").slice(0, 2000),
          company: message.company ? String(message.company).slice(0, 300) : null,
          title: message.title ? String(message.title).slice(0, 300) : null,
          posting: String(message.posting || "").slice(0, 60000),
        },
      });
    case "coverLetterFile":
      return coverLetterFile(message);
    case "claudeAnswers":
      return api(requestPath(message.id));
    case "claudeCancel":
      return api(requestPath(message.id), { method: "DELETE", accept: "bytes" }).then(() => true);
    case "claudeToken":
      return api("/autofill/claude/token");
    case "claudeNewToken":
      return api("/autofill/claude/token", { method: "POST" });
    case "claudeRevokeToken":
      return api("/autofill/claude/token", { method: "DELETE", accept: "bytes" }).then(() => true);
    case "atsScore": {
      // One resume (the tab's, unless named) against the open page: its
      // saved posting when the address matches one, else the page's own
      // title and text (docs/ats_score.md); `refine` asks the server's model
      // too. Shown in the panel and the side panel, to the applicant only.
      const choice = message.resume || (await chosenResume(tabOf(message, sender)));
      return api("/autofill/ats-score", {
        method: "POST",
        body: {
          page_url: pageOf(message, sender).slice(0, 2000),
          title: String(message.title || "").slice(0, 300) || null,
          posting: String(message.description || "").slice(0, 60000),
          resume_kind: choice && RESUME_KINDS.has(choice.kind) ? choice.kind : null,
          resume_id: choice && REQUEST_ID.test(String(choice.id || "")) ? choice.id : null,
          refine: Boolean(message.refine),
        },
      });
    }
    case "connections":
      // Possible connections for the open page (docs/connections.md): the
      // people its posting names and people searches the applicant opens
      // themselves. Read only; HireLoop messages no one.
      return api("/autofill/connections", {
        method: "POST",
        body: {
          page_url: pageOf(message, sender).slice(0, 2000),
          company: message.company ? String(message.company).slice(0, 300) : null,
          title: message.title ? String(message.title).slice(0, 300) : null,
          posting: String(message.posting || "").slice(0, 60000),
        },
      });
    case "connectionNote":
      // A drafted first note the applicant edits and sends themselves.
      return api("/connections/note", {
        method: "POST",
        body: {
          kind: CONNECTION_KINDS.has(message.kind) ? message.kind : "company",
          name: message.name ? String(message.name).slice(0, 300) : null,
          school: message.school ? String(message.school).slice(0, 300) : null,
          job_posting_id: REQUEST_ID.test(String(message.jobPostingId || "")) ? message.jobPostingId : null,
          company: message.company ? String(message.company).slice(0, 300) : null,
          title: message.title ? String(message.title).slice(0, 300) : null,
          posting: String(message.posting || "").slice(0, 60000),
        },
      });
    case "connectionSearch":
      // People for this job found by a model that searches the web live,
      // when one is set (docs/connections.md). Shown once, never stored.
      return api("/connections/search", {
        method: "POST",
        body: {
          job_posting_id: REQUEST_ID.test(String(message.jobPostingId || "")) ? message.jobPostingId : null,
          company: message.company ? String(message.company).slice(0, 300) : null,
          title: message.title ? String(message.title).slice(0, 300) : null,
        },
      });
    case "submitAttempt": {
      const job = submittedJob(message, sender);
      await setPending(sender.tab.id, { job, at: Date.now() });
      // A form in a frame can move on without the tab loading again.
      for (const ms of [5000, 15000]) setTimeout(() => checkTab(sender.tab.id).catch(() => {}), ms);
      return true;
    }
    case "submitConfirmed":
      return confirmSubmit(sender.tab && sender.tab.id, submittedJob(message, sender));
    case "track":
      return api("/jobs/added-by-link", {
        method: "POST",
        body: { url: String(message.url), company: String(message.company), title: String(message.title), track_only: true },
      });
    default:
      throw new ApiError("Unknown request.", 0);
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || !message || typeof message.type !== "string") return false;
  if (message.type === "reviewReady") return false; // Addressed to the side panel.
  handle(message, sender).then(
    (data) => sendResponse({ ok: true, data }),
    (err) => sendResponse({ ok: false, error: err && err.message ? err.message : String(err), status: err && err.status }),
  );
  return true;
});

// Open directly in the user gesture. Clicking the icon on a new tab grants
// activeTab there even when the window's side panel is already open.
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => {});
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command !== "fill-form" || tab?.id == null) return;
  chrome.sidePanel.open({ windowId: tab.windowId }).then(() => inject(tab.id)).catch(() => {
    chrome.action.setTitle({ tabId: tab.id, title: "HireLoop couldn't fill this page." });
  });
});
