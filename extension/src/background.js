// The extension's service worker: the only part that talks to the network,
// and only to the server the applicant connected to. It keeps the
// sign-in tokens, answers the side panel and the on-demand content script, and
// injects the filler into the active tab when asked (toolbar or shortcut).
/* global importScripts, jfhServer, jfhQueue, __jfh */
"use strict";

const WORKER_FILES = ["shared/server.js", "content/text.js", "content/submitted.js", "content/answers.js", "content/job.js", "queue.js"];
importScripts(...WORKER_FILES);

const CONTENT_FILES = [
  "src/content/text.js",
  "src/content/profile.js",
  "src/content/matcher.js",
  "src/content/options.js",
  "src/content/job.js",
  "src/content/scan.js",
  "src/content/submit.js",
  "src/content/fill.js",
  "src/content/account.js",
  "src/content/workday.js",
  "src/content/smartrecruiters.js",
  "src/shared/ats.js",
  "src/content/submitted.js",
  "src/content/review.js",
  "src/content/question-button.js",
  "src/content/answers.js",
  "src/content/apply-link.js",
  "src/content/code.js",
  "src/content/code-watch.js",
  "src/content/main.js",
];
const CODE_FILES = [
  "src/content/text.js",
  "src/content/scan.js",
  "src/content/submit.js",
  "src/content/fill.js",
  "src/content/code.js",
  "src/content/code-watch.js",
];
const CODE_WAIT_MS = 15 * 60 * 1000;
const CODE_FILL_MS = 5000;
const CODE_FILL_MARGIN_MS = 500;
const CODE_SETTING_MS = 5000;
const CODE_LOOK_FOR_MS = 2 * 60 * 1000;
const CODE_LOOK_EVERY_MS = 5000;
const CODE_LOOK_OPEN_MS = 1000;
const CODE_RETRY_MS = 10 * 1000;
const CODE_STATES = new Set(["waiting", "retrying", "filled", "verified", "none"]);
const CODE_KEYS = ["codePending", "codeStatus", "codePressed"];
const BUNDLE_TTL_MS = 2 * 60 * 1000;
const REFRESH_MARGIN_S = 60;
const UPDATED = "HireLoop was updated on this computer. Press Restart HireLoop, then open this panel and press Fill again.";
const STALE_CHECK_MS = 60 * 1000;
const BUSY_MS = 5 * 60 * 1000;
const CARRIED = [
  "queueTabs", "queueClosed", "queueDown", "pendingSubmits", "resumeChoice", "trackedLinks",
  "startedLinks", "startedJobs", "lettersGiven", "pagePanels", "drafts", "codePending", "codePressed", "codeSignUps",
];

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
    throw Object.assign(new ApiError("Couldn't reach your server. Is it running?", 0), { offline: true });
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
  await writeSecret("refreshToken", s.refresh_token);
  await session.set({ accessToken: s.access_token, expiresAt: s.expires_at });
  if (s.email) await local.set({ email: s.email });
}

async function startSession(s) {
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
}

const base64url = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function openWebSignIn() {
  const web = await webApp();
  if (!web || !(await chrome.permissions.contains({ origins: [web.pattern] }))) {
    throw new ApiError("Allow the extension to reach the HireLoop website to sign in there.", 0);
  }
  await ensureBridge().catch(() => false);
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  await session.set({ signInVerifier: verifier });
  await chrome.tabs.create({ url: new URL(`/app-sign-in?challenge=${challenge}&app=extension`, web.base).href });
}

async function finishWebSignIn(code) {
  if (typeof code !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(code)) throw new ApiError("That sign-in code is not valid.", 0);
  const { signInVerifier: verifier } = await session.get("signInVerifier");
  if (!verifier) throw new ApiError("Start again from the HireLoop panel.", 0);
  await session.remove("signInVerifier");
  await startSession(await raw("/apply-app/session", { method: "POST", body: { code, verifier } }));
}

let sessionsEnded = 0;

async function clearSession() {
  sessionsEnded += 1;
  // Auto Apply's queue tabs were the signed-out person's: their marks come
  // off, and the next person's queue starts empty.
  const { queueTabs = {} } = await session.get("queueTabs");
  const { fieldsLeft = {} } = await session.get("fieldsLeft");
  appliedAsked.clear();
  for (const id of new Set([...Object.keys(queueTabs), ...Object.keys(fieldsLeft)])) badge(Number(id), "", "HireLoop");
  await session.remove([
    "accessToken", "expiresAt", "bundle", "bundleAt", "bundleKey", "resume", "resumeChoice",
    "pendingSubmits", "appliedClosed", "trackedLinks", "startedLinks", "startedJobs", "drafts", "lettersGiven",
    "fieldsLeft", "queueTabs", "queueClosed", "queueDown", "signInVerifier", "signInPressed", "codeSignUps", ...CODE_KEYS,
    // Workday tabs a fill follows from step to step: signed out, a reload
    // there would only show a Sign in error.
    "followed",
  ]);
  await deleteSecret("refreshToken");
  await local.remove(["refreshToken", "email", "carried", "createPressed"]);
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
  if (pageUrl) q.set("page_url", withoutCode(pageUrl).slice(0, 2000));
  if (choice) {
    q.set("resume_kind", choice.kind);
    q.set("resume_id", choice.id);
  }
  const key = q.toString();
  const cached = await session.get(["bundle", "bundleAt", "bundleKey"]);
  if (!fresh && cached.bundle && cached.bundleKey === key && Date.now() - cached.bundleAt < BUNDLE_TTL_MS) return cached.bundle;
  const asked = sessionsEnded;
  const data = await api(key ? `/autofill/me?${key}` : "/autofill/me");
  if (asked !== sessionsEnded) throw new ApiError("Sign in from the HireLoop side panel first.", 401);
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
  const r = await formResume(tabOf(message, sender), await pageOf(message, sender));
  return { resume_kind: r ? r.kind : null, resume_id: r ? r.id : null };
}

/** The resumes the panel offers for a page, with the one this tab uses. */
async function resumes(tabId, pageUrl) {
  const q = new URLSearchParams();
  if (pageUrl) q.set("page_url", withoutCode(pageUrl).slice(0, 2000));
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
  const name = pick.kind === "built" && !/\.pdf$/i.test(pick.name) ? `${pick.name}.pdf` : pick.name;
  return { name, ...(await resumeFile(pick.kind, pick.id)) };
}

async function resumeFile(kind, id) {
  if (!RESUME_KINDS.has(kind) || !REQUEST_ID.test(String(id || ""))) throw new ApiError("Not a resume.", 0);
  const res = await api(`/autofill/resumes/${kind}/${id}/file`, { accept: "bytes" });
  const type = (res.headers.get("content-type") || "application/pdf").split(";")[0];
  return { type, base64: toBase64(await res.arrayBuffer()) };
}

function ownPage(sender) {
  return String(sender.url || "").startsWith(chrome.runtime.getURL(""));
}

/** Where a message's page is: the content script's own page from Chrome, else the side panel's active tab. */
async function pageOf(message, sender) {
  const own = sender.tab && !ownPage(sender);
  return withoutCode(await postingOf(tabOf(message, sender), own ? sender.frameId || 0 : 0, own ? sender.url : message.pageUrl));
}

const ONE_CLICK = /^https:\/\/(?:[\w-]+\.)*(?:smartrecruiters\.com|smartr\.me)\/oneclick-ui\/company\/[^/?#]+\/publication\/[\w-]+/;
const oneClickPostings = new Map();

async function postingOf(tabId, frameId, address) {
  const page = (ONE_CLICK.exec(String(address || "")) || [])[0];
  if (!page || tabId == null) return jobPage(address);
  if (oneClickPostings.has(page)) return oneClickPostings.get(page);
  try {
    const target = { tabId, frameIds: [frameId] };
    await chrome.scripting.executeScript({ target, files: ["src/content/job.js"] });
    const [read] = await chrome.scripting.executeScript({
      target,
      func: (at) => (location.href.startsWith(at) ? globalThis.__jfh.job.postingAddress(at, Array.from(document.scripts, (s) => s.textContent).join("\n")) : null),
      args: [page],
    });
    if (!read || !/^https:\/\/jobs\.smartrecruiters\.com\/[^/?#]+\/\d+$/.test(read.result || "")) return address;
    if (oneClickPostings.size > 200) oneClickPostings.clear();
    oneClickPostings.set(page, read.result);
    return read.result;
  } catch {
    return address;
  }
}

function jobPage(address) {
  try {
    const at = new URL(address);
    if (!/\.(myworkdayjobs|myworkdaysite|myworkday)\.com$/.test(at.hostname) || !/\/login\/?$/.test(at.pathname)) return address;
    const back = new URL(at.searchParams.get("redirect") || "", at);
    return back.origin === at.origin && /\/job\//.test(back.pathname) ? back.href : address;
  } catch {
    return address;
  }
}

const CODE_PARAM = /(^|_)otp(_?code)?(_|$)|pass_?code|(verif|confirm|activat|security|access|one_?time|auth|email)\w*code|(^|_)v_?code$/;
const CODE_PAGE = /verif|confirm|activat|(^|[^a-z])otp([^a-z]|$)/i;

function dropCodes(params, page) {
  const words = [page, ...params.keys()].join(" ");
  const codes = [...params].filter(([name, value]) =>
    CODE_PARAM.test(name.replace(/([a-z\d])([A-Z])/g, "$1_$2").replace(/-/g, "_").toLowerCase())
    || (/^code$/i.test(name) && /^\d{4,8}$/.test(value) && CODE_PAGE.test(words)));
  codes.forEach(([name]) => params.delete(name));
  return codes.length > 0;
}

function withoutCode(address) {
  const said = String(address || "");
  try {
    const url = new URL(said);
    const [, route, rest] = /^#?([^?]*\?)?(.*)$/s.exec(url.hash);
    const inHash = new URLSearchParams(rest);
    const dropped = dropCodes(url.searchParams, url.pathname);
    if (dropCodes(inHash, route || "")) url.hash = `${route || ""}${inHash}`.replace(/\?$/, "");
    else if (!dropped) return said;
    return url.href;
  } catch {
    return said;
  }
}

function tabOf(message, sender) {
  return sender.tab && !ownPage(sender) ? sender.tab.id : Number.isInteger(message.tabId) ? message.tabId : null;
}

let installed = Promise.resolve();
let working = 0;

async function fingerprint() {
  const paths = new Set([
    "manifest.json", "src/background.js", ...WORKER_FILES.map((f) => `src/${f}`),
    ...CONTENT_FILES, "src/content/page-panel.js",
  ]);
  const texts = await Promise.all([...paths].map(async (path) => {
    const text = await fetch(chrome.runtime.getURL(path), { cache: "no-store" })
      .then((res) => (res.ok ? res.text() : null))
      .catch(() => null);
    return [path, text];
  }));
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(texts)));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function saveFingerprint() {
  await local.set({ fingerprint: await fingerprint() });
}

async function stale() {
  try {
    if (chrome.runtime.getManifest().update_url) return false;
    await installed;
    const now = await fingerprint();
    const { fingerprint: saved } = await local.get("fingerprint");
    if (!saved) await local.set({ fingerprint: now });
    return Boolean(saved) && saved !== now;
  } catch {
    return false;
  }
}

async function restart() {
  await saveFingerprint();
  await local.set({ carried: await session.get(CARRIED) });
  chrome.runtime.reload();
}

function noteBusy(tabId, busy) {
  return locked("busyTabs", async () => {
    const { busyTabs = {} } = await session.get("busyTabs");
    if (busy) busyTabs[tabId] = Date.now();
    else delete busyTabs[tabId];
    await session.set({ busyTabs });
  });
}

async function idle() {
  const { queueTabs = {}, drafts = {}, busyTabs = {}, pagePanels = {} } =
    await session.get(["queueTabs", "drafts", "busyTabs", "pagePanels"]);
  if (working || Object.keys(drafts).length || Object.keys(await pendingSubmits()).length) return false;
  if (Object.values(queueTabs).some((e) => ["filling", "ready", "needs_you"].includes(e.state))) return false;
  if (Object.values(busyTabs).some((at) => Date.now() - at < BUSY_MS)) return false;
  if (Object.values(pagePanels).includes(true)) return false;
  return (await chrome.runtime.getContexts({})).every((c) => c.contextType === "BACKGROUND");
}

function quietRestart() {
  return locked("restart", async () => {
    const { staleCheckedAt = 0 } = await session.get("staleCheckedAt");
    if (Date.now() - staleCheckedAt < STALE_CHECK_MS) return;
    await session.set({ staleCheckedAt: Date.now() });
    if ((await stale()) && (await idle())) await restart();
  });
}

const restored = local.get("carried").then(async ({ carried }) => {
  if (!carried) return;
  for (const entry of Object.values(carried.queueTabs || {})) if (!entry.pressed) entry.refilled = true;
  await session.set(carried);
  await local.remove("carried");
  for (const [id, entry] of Object.entries(carried.queueTabs || {})) {
    if (entry.pressed || carried.pendingSubmits?.[id]) continue;
    chrome.tabs.get(Number(id)).then((tab) => (tab ? queue.loaded(tab.id) : queue.removed(Number(id))), () => queue.removed(Number(id))).catch(() => {});
  }
  for (const id of Object.keys(carried.codePending || {})) watchForCode(Number(id)).catch(() => {});
}).catch(() => {});

async function inject(tabId) {
  if (await stale()) throw Object.assign(new ApiError(UPDATED, 0), { stale: true });
  const files = CONTENT_FILES;
  try {
    await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files });
  } catch {
    // Frames the extension may not enter (another site's embedded form):
    // fill the page itself.
    await chrome.scripting.executeScript({ target: { tabId }, files });
  }
}

async function watchForCode(tabId) {
  const { codePending = {}, queueTabs = {} } = await session.get(["codePending", "queueTabs"]);
  if (!codeWanted(codePending[tabId]) || queueTabs[tabId] || (await stale())) return;
  await chrome.scripting.executeScript({ target: { tabId }, files: CODE_FILES });
}

const PANEL_PATH = "src/popup/popup.html";

async function panelOnPage() {
  return (await local.get("panelPlace")).panelPlace === "page";
}

async function pagePanels() {
  return (await session.get("pagePanels")).pagePanels || {};
}

async function holdsPagePanel(tabId) {
  return typeof (await pagePanels())[tabId] === "boolean";
}

function setPagePanel(tabId, open, onlyKnown = false) {
  return locked("pagePanels", async () => {
    const all = await pagePanels();
    if (onlyKnown && !(tabId in all)) return;
    if (open === null) delete all[tabId];
    else all[tabId] = open;
    await session.set({ pagePanels: all });
  });
}

async function showPagePanel(tabId, how) {
  if (!(await holdsPagePanel(tabId))) await setPagePanel(tabId, false);
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ["src/content/page-panel.js"] });
    await chrome.scripting.executeScript({
      target: { tabId },
      func: (to) => (to === "toggle" ? globalThis.__jfh.pagePanel.toggle() : globalThis.__jfh.pagePanel.show(to)),
      args: [how],
    });
  } catch (err) {
    await setPagePanel(tabId, null);
    throw err;
  }
}

async function restorePagePanel(tabId) {
  if (!(await panelOnPage())) return;
  const open = (await pagePanels())[tabId];
  if (open === "closed") return void chrome.tabs.sendMessage(tabId, { type: "pagePanelGone" }).catch(() => {});
  if (open === undefined && !isHiringUrl((await chrome.tabs.get(tabId)).url)) return;
  await showPagePanel(tabId, Boolean(open));
}

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "next-field" && tab?.id != null) chrome.tabs.sendMessage(tab.id, { type: "nextNeed" }).catch(() => {});
});

async function clickedOnPage(tab) {
  if (!(await panelOnPage())) return;
  await showPagePanel(tab.id, "toggle").catch(() => chrome.tabs.create({ url: PANEL_PATH }));
}

async function movePanel() {
  const onPage = await panelOnPage();
  if (onPage) {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (tab) await showPagePanel(tab.id, true).catch(() => {});
  } else {
    for (const tab of await chrome.tabs.query({})) chrome.tabs.sendMessage(tab.id, { type: "pagePanelGone" }).catch(() => {});
    await locked("pagePanels", () => session.remove("pagePanels"));
  }
  await chrome.sidePanel.setOptions({ path: PANEL_PATH, enabled: !onPage });
}

panelOnPage().then((on) => on && chrome.sidePanel.setOptions({ path: PANEL_PATH, enabled: false })).catch(() => {});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.panelPlace) movePanel().catch(() => {});
});

async function injectLateFrames(tabId) {
  if (await stale()) return 0;
  const frames = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: () => ({ url: location.href, ready: Boolean(globalThis.__jfh && globalThis.__jfh.fill) }),
  });
  const frameIds = frames.filter((f) => f.frameId && f.result && !f.result.ready && isHiringHost(new URL(f.result.url).hostname)).map((f) => f.frameId);
  if (frameIds.length) await chrome.scripting.executeScript({ target: { tabId, frameIds }, files: CONTENT_FILES });
  return frameIds.length;
}

async function status() {
  const { apiUrl, webUrl, refreshToken, email } = await settings();
  return {
    apiUrl: apiUrl || "",
    webUrl: webUrl || "",
    connected: Boolean(apiUrl) && (await hasPermission(apiUrl)),
    signedIn: Boolean(refreshToken),
    email: email || "",
  };
}

const TOKEN_TYPES = new Set(["claudeToken", "claudeNewToken", "claudeRevokeToken"]);

const POPUP_ONLY = new Set([
  "newVersion",
  "status", "connect", "signIn", "browserSignIn", "signOut", "disconnect", "fillTab", "hiringHost", "autoApplyAllowed",
  // The personal Claude token is shown and made only in the side panel, never to a page.
  "claudeToken", "claudeNewToken", "claudeRevokeToken",
  "resumeFile", "stale", "restart", "trackPage", "codeCheckNow", "codeLinkOpen", "codeStatusOf", "gmailCodes",
  "accountChoice", "setAccountChoice", "applied",
]);

const LETTER_FORMATS = new Set(["pdf", "docx", "txt"]);

/** The query for a cover letter lookup: what the page says about the job. */
function letterQuery(message) {
  const q = new URLSearchParams();
  q.set("page_url", withoutCode(message.pageUrl).slice(0, 2000));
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
// A form the applicant starts filling goes on their tracker as In Progress,
// once. Their own Submit, seen by the content script, leaves a pending note
// for its tab, with the answers the form held at that press. When the page
// then says the application went in (the content script sees it, or this
// worker reads the page the tab moved to), the job goes on their tracker as
// Applied, once, and then those answers are saved with it. Never presses
// anything.
const PENDING_MS = 10 * 60 * 1000;
const STARTED_MS = 12 * 60 * 60 * 1000;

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

/** Puts a pending submit back for a tab that has none now. */
function keepPending(tabId, value, asked) {
  return locked("pendingSubmits", async () => {
    const all = await pendingSubmits();
    if (all[tabId] || asked !== sessionsEnded) return;
    all[tabId] = value;
    await session.set({ pendingSubmits: all });
  });
}

function markLink(key, url, ttl) {
  return locked(key, async () => {
    const links = (await session.get(key))[key] || {};
    const now = Date.now();
    for (const [link, at] of Object.entries(links)) if (now - at > ttl) delete links[link];
    if (links[url]) return false;
    links[url] = now;
    await session.set({ [key]: links });
    return true;
  });
}

function unmarkLink(key, url) {
  return locked(key, async () => {
    const links = (await session.get(key))[key] || {};
    delete links[url];
    await session.set({ [key]: links });
  });
}

const markTracked = (url) => markLink("trackedLinks", url, PENDING_MS);
const unmarkTracked = (url) => unmarkLink("trackedLinks", url);

async function startForm(tabId, job) {
  if (await queue.isQueueTab(tabId, job.page)) return false;
  const { trackedLinks = {} } = await session.get("trackedLinks");
  if (trackedLinks[job.url]) return false;
  if (!(await markLink("startedLinks", job.url, STARTED_MS))) return false;
  try {
    const added = await api("/jobs/added-by-link", {
      method: "POST",
      body: { url: job.url, company: job.company, title: job.title, track_only: true, started: true },
    });
    await rememberJob(job.url, added && added.job_id);
    return true;
  } catch {
    await unmarkLink("startedLinks", job.url);
    return false;
  }
}

function rememberJob(url, jobId) {
  if (!REQUEST_ID.test(String(jobId || ""))) return Promise.resolve();
  return locked("startedJobs", async () => {
    const { startedJobs = {} } = await session.get("startedJobs");
    startedJobs[url] = jobId;
    const urls = Object.keys(startedJobs);
    for (const old of urls.slice(0, Math.max(0, urls.length - 200))) delete startedJobs[old];
    await session.set({ startedJobs });
  });
}

async function openJobId(tabId, { url, page }) {
  const queued = await queue.openJob(tabId, page);
  if (queued) return queued;
  const { startedJobs = {} } = await session.get("startedJobs");
  return startedJobs[url] || null;
}

async function draftOf(applicant, jobId) {
  try {
    const kept = await api(`/applicants/${applicant}/applications/${jobId}/sent`);
    return kept && kept.draft === true ? __jfh.answers.clean(kept.answers) : [];
  } catch (err) {
    if (err && err.status === 404) return [];
    throw err;
  }
}

async function draftFor(tabId, job) {
  const jobId = await openJobId(tabId, job);
  if (!jobId) return [];
  try {
    return await draftOf(await applicantId(), jobId);
  } catch {
    return [];
  }
}

function saveDraft(tabId, job, reported, emptied) {
  return locked("drafts", async () => {
    const { trackedLinks = {} } = await session.get("trackedLinks");
    if (trackedLinks[job.url]) return false;
    const jobId = await openJobId(tabId, job);
    if (!jobId) return false;
    const { drafts = {} } = await session.get("drafts");
    let mine = drafts[tabId];
    const applicant = await applicantId();
    if (!mine || mine.jobId !== jobId) {
      const base = await draftOf(applicant, jobId);
      mine = { jobId, answers: base, last: JSON.stringify(base) };
    }
    const gone = new Set((Array.isArray(emptied) ? emptied : []).filter((q) => typeof q === "string"));
    const answers = __jfh.answers.merge(mine.answers.filter((a) => !gone.has(a.question)), __jfh.answers.clean(reported));
    const body = JSON.stringify(answers);
    if (body !== mine.last) {
      try {
        await api(`/applicants/${applicant}/applications/${jobId}/sent`, { method: "PUT", body: { answers, draft: true } });
      } catch (err) {
        if (err && err.status === 409) return true;
        throw err;
      }
      mine = { jobId, answers, last: body };
    }
    drafts[tabId] = mine;
    await session.set({ drafts });
    return true;
  }).catch(() => false);
}

function dropDraft(tabId) {
  return locked("drafts", async () => {
    const { drafts = {} } = await session.get("drafts");
    delete drafts[tabId];
    await session.set({ drafts });
  });
}

function noteLetter(tabId, data) {
  const id = data && (data.letter ? data.letter.id : data.id);
  if (tabId == null || !REQUEST_ID.test(String(id || ""))) return data;
  locked("lettersGiven", async () => {
    const { lettersGiven = {} } = await session.get("lettersGiven");
    lettersGiven[tabId] = [...(lettersGiven[tabId] || []).filter((x) => x !== id), id].slice(-10);
    await session.set({ lettersGiven });
  }).catch(() => {});
  return data;
}

async function lettersOf(tabId) {
  const { lettersGiven = {} } = await session.get("lettersGiven");
  return lettersGiven[tabId] || [];
}

function pressKey(sender, login) {
  return `${new URL(senderPage(sender)).hostname}\n${String(login || "").trim().toLowerCase()}`;
}

function createAccountNotPressed(sender, login) {
  return locked("createPressed", async () => {
    const { createPressed = {} } = await local.get("createPressed");
    delete createPressed[pressKey(sender, login)];
    await local.set({ createPressed });
  });
}

async function choicesFor(tabId, me) {
  const choices = (me && me.auto_apply) || {};
  if (typeof choices.enabled !== "boolean" || tabId === null) return choices;
  const { queueTabs = {} } = await session.get("queueTabs");
  return queueTabs[tabId] ? { ...choices, create_account_for_me: choices.enabled } : choices;
}

async function accountsAreOurs(tabId, submits = false) {
  let me;
  try {
    me = await api("/autofill/me");
  } catch {
    return "HireLoop couldn't check your Create Accounts and Sign In for Me setting";
  }
  const choices = await choicesFor(tabId, me);
  if (choices.create_account_for_me !== true) return "Create Accounts and Sign In for Me is off";
  return submits && choices.submit_for_me !== true ? "Submit for me is off" : "";
}

async function signInPress(sender, login) {
  const key = pressKey(sender, login);
  const { queueTabs = {} } = await session.get("queueTabs");
  const tab = queueTabs[sender.tab.id];
  if (tab && tab.refilled) return "HireLoop restarted while this tab was open";
  if (key.endsWith("\n")) return "it has no saved account for this page";
  const off = await accountsAreOurs(sender.tab.id);
  if (off) return off;
  return locked("signInPressed", async () => {
    const { signInPressed = {} } = await session.get("signInPressed");
    if (signInPressed[key]) return "it already pressed it once and the site didn't let it in";
    signInPressed[key] = true;
    await session.set({ signInPressed });
    return "";
  });
}

function signedInTo(url) {
  return locked("signInPressed", async () => {
    const { signInPressed = {} } = await session.get("signInPressed");
    const host = `${new URL(url).hostname}\n`;
    const left = Object.fromEntries(Object.entries(signInPressed).filter(([key]) => !key.startsWith(host)));
    if (Object.keys(left).length < Object.keys(signInPressed).length) await session.set({ signInPressed: left });
  });
}

async function createAccountPress(sender, login) {
  const key = pressKey(sender, login);
  const { queueTabs = {} } = await session.get("queueTabs");
  if (queueTabs[sender.tab.id] && queueTabs[sender.tab.id].refilled) return "HireLoop restarted while this tab was open";
  if (key.endsWith("\n")) return "it has no saved account for this page";
  const off = await accountsAreOurs(sender.tab.id);
  if (off) return off;
  return locked("createPressed", async () => {
    const { createPressed = {} } = await local.get("createPressed");
    if (createPressed[key]) return "it already pressed it once for this account";
    createPressed[key] = true;
    await local.set({ createPressed });
    return "";
  });
}

function setForTab(key, tabId, value) {
  return locked(key, async () => {
    const all = (await session.get(key))[key] || {};
    if (value) all[tabId] = value;
    else delete all[tabId];
    await session.set({ [key]: all });
  });
}

async function gmailCodes() {
  const asked = sessionsEnded;
  const { gmail_codes: said } = await api("/autofill/me");
  return asked === sessionsEnded && ["on", "off"].includes(said) ? said : null;
}

async function accountChoice() {
  const asked = sessionsEnded;
  const { auto_apply: choices } = await api("/autofill/me");
  const on = choices && choices.create_account_for_me;
  return asked === sessionsEnded && typeof on === "boolean" ? on : null;
}

async function setAccountChoice(on) {
  const saved = await api(`/applicants/${await applicantId()}/auto-apply/settings`, {
    method: "PUT",
    body: { create_account_for_me: on },
  });
  await session.remove(["bundle", "bundleAt"]);
  return saved.create_account_for_me === true;
}

async function startCodeWait(tabId, url, kept) {
  const said = kept === "on" ? kept : await Promise.race([
    gmailCodes().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, CODE_SETTING_MS)),
  ]);
  const now = Date.now();
  const entry = { site: new URL(url).hostname, since: new Date(now).toISOString(), until: now + CODE_WAIT_MS };
  if (said === "on" || said === undefined) await rememberSignUp(tabId, entry);
  if (said === undefined) return;
  await setForTab("codePending", tabId, said === "on" ? entry : null);
  if (said !== "on") await setForTab("codeStatus", tabId, null);
}

function rememberSignUp(tabId, { site, until }) {
  return locked("codeSignUps", async () => {
    const { codeSignUps = [] } = await session.get("codeSignUps");
    const others = codeSignUps.filter((one) => Date.now() < one.until && !(one.tabId === tabId && one.site === site));
    await session.set({ codeSignUps: [...others, { tabId, site, until }] });
  });
}

function hiringSystem(site) {
  return site.split(".").slice(-2).join(".")
    .replace(/^(workday|myworkday(jobs|site)?)\.com$/, "workday").replace(/^(successfactors|sapsf)\.(com|eu)$/, "successfactors");
}

async function sharedSystem(tabId, site) {
  const system = hiringSystem(site);
  const { codeSignUps = [] } = await session.get("codeSignUps");
  return codeSignUps.some((one) => Date.now() < one.until && hiringSystem(one.site) === system && !(one.tabId === tabId && one.site === site));
}

async function codePendingFor(sender) {
  const site = new URL(senderPage(sender)).hostname;
  const { codePending = {} } = await session.get("codePending");
  const entry = codePending[sender.tab.id];
  return entry && entry.site === site && Date.now() < entry.until ? entry : null;
}

function codeWanted(entry) {
  const now = Date.now();
  return Boolean(entry) && !entry.closed && now < entry.until && !(now >= entry.lookUntil);
}

const openLooks = new Set();
const NO_CODE = { code: null, sender: null, at: null, for_page: false, reason: "none" };

function changeCodePending(sender, change) {
  return locked("codePending", async () => {
    const entry = await codePendingFor(sender);
    const next = entry && change(entry);
    if (!next) return false;
    const { codePending } = await session.get("codePending");
    await session.set({ codePending: { ...codePending, [sender.tab.id]: next } });
    return true;
  });
}

async function codeLook(sender) {
  const tabId = sender.tab && sender.tab.id;
  let since = null;
  let wait = 0;
  await changeCodePending(sender, (entry) => {
    if (!codeWanted(entry)) return null;
    const now = Date.now();
    wait = Math.max(entry.lookedAt ? entry.lookedAt + CODE_LOOK_EVERY_MS - now : 0, openLooks.has(tabId) ? CODE_LOOK_OPEN_MS : 0);
    if (wait > 0) return null;
    since = entry.since;
    openLooks.add(tabId);
    return { ...entry, lookedAt: now, lookUntil: entry.lookUntil || now + CODE_LOOK_FOR_MS };
  });
  if (wait > 0) return { wait };
  if (!since) throw new ApiError("HireLoop isn't waiting for a code on this page.", 0);
  try {
    const found = await api(`/applicants/${await applicantId()}/gmail/code`, { method: "POST", body: { url: senderPage(sender), since } });
    await changeCodePending(sender, (entry) => (entry.failedLooks ? { ...entry, failedLooks: 0 } : null));
    if (found) delete found.link;
    if (!found || found.for_page !== true || !found.code) return found;
    if (await sharedSystem(tabId, new URL(senderPage(sender)).hostname) || !(await stillOpen(sender))) return NO_CODE;
    const given = await changeCodePending(sender, (entry) =>
      (entry.since === since && !entry.closed ? { ...entry, closed: true, frame: sender.frameId || 0 } : null));
    return given ? found : NO_CODE;
  } catch (err) {
    if (err && err.status === 409) return { off: true };
    if (!err || !(err.offline || err.status >= 500)) throw err;
    let again = 0;
    await changeCodePending(sender, (entry) => {
      if (entry.since !== since || entry.closed) return null;
      const failedLooks = (entry.failedLooks || 0) + 1;
      again = failedLooks > 1 ? 2 * CODE_RETRY_MS : CODE_RETRY_MS;
      return { ...entry, failedLooks, lookedAt: Date.now() + again - CODE_LOOK_EVERY_MS };
    });
    if (!again) throw err;
    return { retry: true, wait: again };
  } finally {
    openLooks.delete(tabId);
  }
}

function stillOpen(sender) {
  return chrome.scripting.executeScript({ target: { tabId: sender.tab.id, documentIds: [sender.documentId] }, func: () => true }).then(() => true, () => false);
}

async function webAddress(tabId) {
  try {
    const url = new URL((await chrome.tabs.get(tabId)).url);
    return ["https:", "http:"].includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

async function codeCheckNow(tabId) {
  if ((await gmailCodes()) !== "on") throw new ApiError("Fill Verification Codes From Gmail is off.", 409);
  const page = await webAddress(tabId);
  if (!page) throw new ApiError("Open the page that asks for the code, then try again. If it is open, click the HireLoop toolbar icon first.", 0);
  const asked = Date.now();
  const found = await api(`/applicants/${await applicantId()}/gmail/code`, {
    method: "POST", body: { url: withoutCode(page.href), since: new Date(asked - CODE_WAIT_MS).toISOString(), wide: true },
  });
  if (!found || !found.code) {
    const nothing = { filled: false, code: null, sender: null, reason: (found && found.reason) || "none" };
    const link = found && found.for_page === true && linkFor(found.link, page);
    return link ? { ...nothing, sender: found.sender, link } : nothing;
  }
  let filled = false;
  if (found.for_page === true && !(await sharedSystem(tabId, page.hostname))) {
    await endCodeWait(tabId, asked);
    const deadline = Date.now() + CODE_FILL_MS - CODE_FILL_MARGIN_MS;
    filled = await Promise.race([
      fillCode(tabId, page.hostname, found.code, deadline).catch(() => false),
      new Promise((resolve) => setTimeout(resolve, CODE_FILL_MS, false)),
    ]);
  }
  return { filled, code: filled ? null : found.code, sender: found.sender, reason: null };
}

function linkFor(address, page) {
  if (typeof address !== "string" || address.length > 2000 || !/^https:\/\/[!-~]+$/.test(address)) return null;
  try {
    const url = new URL(address);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    const [to, from] = [url.hostname, page.hostname];
    const sameSystem = isHiringHost(to) && isHiringHost(from) && hiringSystem(to) === hiringSystem(from) && !from.endsWith(".myworkdayjobs.com");
    return to === from || sameSystem ? url.href : null;
  } catch {
    return null;
  }
}

async function codeLinkOpen(address, tabId) {
  const page = await webAddress(tabId);
  const url = page && linkFor(address, page);
  if (!url) throw new ApiError("That link doesn't match this page. Open the email in Gmail instead.", 0);
  await chrome.tabs.create({ url }).catch(() => {
    throw new ApiError("Chrome couldn't open the link. Open the email in Gmail instead.", 0);
  });
  return true;
}

async function endCodeWait(tabId, asked) {
  const ended = await locked("codePending", async () => {
    const { codePending = {} } = await session.get("codePending");
    const entry = codePending[tabId];
    if (!entry || entry.closed || Date.parse(entry.since) > asked) return false;
    await session.set({ codePending: { ...codePending, [tabId]: { ...entry, closed: true, frame: -1 } } });
    return true;
  });
  if (ended) await setForTab("codeStatus", tabId, null);
}

async function fillCode(tabId, site, value, deadline) {
  if (await stale()) return false;
  const late = () => Date.now() >= deadline;
  const func = () => location.hostname;
  if (late()) return false;
  const frames = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func })
    .catch(() => (late() ? [] : chrome.scripting.executeScript({ target: { tabId }, func })));
  const same = frames.filter((f) => f.result === site).sort((a, b) => a.frameId - b.frameId);
  if (!same.length || same[0].frameId !== 0) return false;
  for (const { documentId } of same) {
    const target = { tabId, documentIds: [documentId] };
    if (late()) return false;
    await chrome.scripting.executeScript({ target, files: CODE_FILES.filter((f) => !f.endsWith("/code-watch.js")) });
    if (late()) return false;
    const [done] = await chrome.scripting.executeScript({
      target,
      func: (text, until) => {
        const { submit, code, fill } = globalThis.__jfh;
        const box = code.find(document);
        if (!box || box.els.some(submit.typed) || Date.now() >= until) return null;
        return code.fill(box, text, fill.setText);
      },
      args: [value, deadline],
    });
    if (done && typeof done.result === "boolean") return done.result;
  }
  return false;
}

async function codePress(sender) {
  if (!(await codePendingFor(sender))) return "HireLoop made no account on this page";
  const { queueTabs = {} } = await session.get("queueTabs");
  const tab = queueTabs[sender.tab.id];
  if (!tab) return "it presses Verify for you only in Auto Apply's tabs";
  if (tab.refilled) return "HireLoop restarted while this tab was open";
  const off = await accountsAreOurs(sender.tab.id, true);
  if (off) return off;
  const site = new URL(senderPage(sender)).hostname;
  return locked("codePressed", async () => {
    const { codePressed = {} } = await session.get("codePressed");
    const sites = codePressed[sender.tab.id] || [];
    if (sites.includes(site)) return "it already pressed it once on this site";
    await session.set({ codePressed: { ...codePressed, [sender.tab.id]: [...sites, site] } });
    return "";
  });
}

async function codeStatus(message, sender) {
  const entry = await codePendingFor(sender);
  if (!CODE_STATES.has(message.state) || !entry) throw new ApiError("Not allowed from here.", 0);
  if (entry.frame !== undefined && entry.frame !== (sender.frameId || 0)) return false;
  const from = typeof message.sender === "string" ? message.sender.slice(0, 200) : "";
  await setForTab("codeStatus", sender.tab.id, { state: message.state, sender: from, at: Date.now() });
  return true;
}

async function notePending(tabId, job, reported, attached, attempt = null) {
  const kept = __jfh.answers.clean(reported);
  const files = attached && typeof attached === "object" ? attached : {};
  let resume;
  if (files.resume === true) {
    const given = await formResume(tabId, job.url);
    resume = given && ["uploaded", "built"].includes(given.kind) ? given : null;
  }
  const given = await lettersOf(tabId);
  const letter = typeof files.letter === "string" && given.includes(files.letter) ? files.letter : undefined;
  return locked("pendingSubmits", async () => {
    const all = await pendingSubmits();
    const before = all[tabId];
    const same = before && before.job && before.job.url === job.url;
    const next = { job, at: Date.now(), answers: __jfh.answers.merge(same ? before.answers : [], kept), attempt };
    next.resume = files.resume === true ? resume : files.resume === false ? null : same ? before.resume || null : null;
    next.letter = letter !== undefined ? letter : files.letter === false ? null : same ? before.letter || null : null;
    all[tabId] = next;
    await session.set({ pendingSubmits: all });
  });
}

/** The job a content script names, at the address Chrome gives for its frame. */
async function submittedJob(message, sender) {
  if (!sender.tab || sender.tab.id == null) throw new ApiError("Not allowed from here.", 0);
  const job = message.job || {};
  return { ...__jfh.submitted.trackedJob({ company: job.company, title: job.title }, withoutCode(await postingOf(sender.tab.id, sender.frameId || 0, sender.url))), page: withoutCode(sender.tab.url || sender.url) };
}

async function trackPage(tabId, frameId) {
  if (await stale()) throw Object.assign(new ApiError(UPDATED, 0), { stale: true });
  const target = { tabId, frameIds: [...new Set([0, frameId])] };
  let frames;
  try {
    await chrome.scripting.executeScript({ target, files: ["src/content/job.js"] });
    frames = await chrome.scripting.executeScript({
      target,
      func: () => {
        const { job, unfilled } = globalThis.__jfh;
        const url = location.href;
        return { url, job: job.openJob(document), text: unfilled && unfilled.url === url ? unfilled.text : job.jobText(document) };
      },
    });
  } catch {
    frames = [];
  }
  const read = (id) => (frames.find((f) => f.frameId === id) || {}).result;
  const page = read(0);
  const form = read(frameId);
  if (!page || !form) throw new ApiError("Can't read this page. Click the HireLoop toolbar icon on the job's tab, then try again.", 0);
  const added = await api("/jobs/added-by-link", {
    method: "POST",
    body: { ...__jfh.submitted.trackedJob(page.job, withoutCode(await postingOf(tabId, frameId, form.url))), description: page.text, track_only: true },
  });
  appliedAsked.clear();
  return added.stage;
}

/** Adds the job to the tracker and marks it applied; the server keeps one per link. Answers the job's id. */
async function trackApplied(job) {
  const added = await api("/jobs/added-by-link", {
    method: "POST",
    body: { url: job.url, company: job.company, title: job.title, track_only: true },
  });
  await api(`/jobs/${added.job_id}/applied`, { method: "POST" });
  appliedAsked.clear();
  return added.job_id;
}

async function sendAnswers(tabId, jobId, answers, files = {}) {
  if (!REQUEST_ID.test(String(jobId || ""))) return false;
  let last = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const applicant = await applicantId();
      await api(`/applicants/${applicant}/applications/${jobId}/sent`, {
        method: "PUT",
        body: { answers, ...(files.resume ? { resume: files.resume } : {}), ...(files.letter ? { cover_letter: { id: files.letter } } : {}) },
      });
      return true;
    } catch (err) {
      if (err && err.status === 409) return true;
      last = err;
    }
  }
  badge(tabId, "!", `HireLoop tracked this application as Applied but couldn't save your answers: ${last && last.message ? last.message : last}`);
  return false;
}

async function applicantId() {
  const data = await bundle();
  const id = data && (data.applicant_id || (data.profile && data.profile.id));
  if (!REQUEST_ID.test(String(id || ""))) throw new ApiError("Your server didn't name your HireLoop profile.", 0);
  return id;
}

function badge(tabId, text, title) {
  chrome.action.setBadgeText({ tabId, text }).catch(() => {});
  chrome.action.setBadgeBackgroundColor({ tabId, color: text === "!" ? "#b42318" : "#4b3df5" }).catch(() => {});
  chrome.action.setTitle({ tabId, title }).catch(() => {});
}

async function showFieldsLeft(sender, results) {
  const tabId = sender.tab.id;
  if (!Array.isArray(results) || !results.length) return;
  const left = results.filter((r) => r && ["needs", "question"].includes(r.status)).length;
  await locked("fieldsLeft", async () => {
    const { fieldsLeft = {}, queueTabs = {} } = await session.get(["fieldsLeft", "queueTabs"]);
    if (queueTabs[tabId]) return;
    const frames = { ...fieldsLeft[tabId], [sender.frameId || 0]: left };
    await session.set({ fieldsLeft: { ...fieldsLeft, [tabId]: frames } });
    const total = Object.values(frames).reduce((a, b) => a + b, 0);
    if (total) badge(tabId, String(total), `HireLoop: ${total === 1 ? "1 field needs" : `${total} fields need`} you`);
    else badge(tabId, "✓", "HireLoop: no field needs you. Check the form before you submit.");
  });
}

async function forgetFieldsLeft(tabId) {
  const { fieldsLeft = {}, queueTabs = {} } = await session.get(["fieldsLeft", "queueTabs"]);
  if (!(tabId in fieldsLeft)) return;
  await setForTab("fieldsLeft", tabId, null);
  if (!queueTabs[tabId]) badge(tabId, "", "HireLoop");
}

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === "loading") restored.then(() => forgetFieldsLeft(tabId)).catch(() => {});
});

const sentAnything = (note) => Boolean(note && ((note.answers && note.answers.length) || note.resume || note.letter));

function drawSubmitted(said) {
  const { key, job, appearance } = said;
  const kept = globalThis.__jfhSubmitted;
  document.getElementById("jfh-applied-host")?.remove();
  if (kept && kept.key === key) return kept.say(said);
  if (!document.documentElement) return document.addEventListener("DOMContentLoaded", () => drawSubmitted(said), { once: true });
  const ID = "jfh-submitted-host";
  document.getElementById(ID)?.remove();
  const host = document.createElement("div");
  host.id = ID;
  const shadow = host.attachShadow({ mode: "closed" });
  const add = (parent, tag, text, attrs = {}) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    parent.append(el);
    return el;
  };
  const draw = (parent, viewBox, d, width) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", viewBox);
    const line = document.createElementNS(svg.namespaceURI, "path");
    for (const [name, value] of Object.entries({ d, fill: "none", stroke: "currentColor", "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round" })) line.setAttribute(name, value);
    svg.append(line);
    parent.append(svg);
  };
  add(shadow, "style", `
    dialog { --panel: #fff; --well: #f6f7f9; --ink: #0e1320; --muted: #4a5163; --line: #e7e9ee; --edge: #d5d9e1; --brand: #4b3df5; --brand-dark: #3a2de0; --link: #4b3df5; --mint: #14c08a;
      box-sizing: border-box; width: min(380px, calc(100vw - 32px)); margin: auto; padding: 0; overflow: auto; border: 1px solid var(--line); border-radius: 12px;
      background: var(--well); color: var(--ink); color-scheme: light; text-align: center; overflow-wrap: anywhere;
      font: 13px/1.5 Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; box-shadow: 0 12px 32px -12px rgb(14 19 32 / .35); }
    dialog.dark { color-scheme: dark; --panel: #191c26; --well: #090a0f; --ink: #f8f9fc; --muted: #c0c7d4; --line: #3a4152; --edge: #868da0; --brand: #6256f2; --brand-dark: #5347e0; --link: #b0a9ff; }
    dialog::backdrop { background: rgb(14 19 32 / .5); }
    header { display: flex; align-items: center; gap: 9px; padding: 12px 16px; border-bottom: 1px solid var(--line); background: var(--panel); font-size: 15px; font-weight: 700; letter-spacing: -.02em; }
    .tile { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 7px; background: #4b3df5; color: #fff; }
    .tile svg { width: 18px; height: 18px; }
    .body { padding: 24px 16px 16px; }
    .mark { display: grid; place-items: center; width: 48px; height: 48px; margin: 0 auto 12px; border-radius: 50%; background: var(--mint); color: #0e1320; }
    .mark svg { width: 24px; height: 24px; }
    h2 { margin: 0 0 6px; font-size: 17px; line-height: 1.4; font-weight: 700; letter-spacing: -.025em; }
    p { margin: 0; color: var(--muted); text-wrap: balance; }
    p.job { margin: 12px 0; padding: 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); color: var(--ink); font-size: 14px; font-weight: 600; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
    .actions > * { box-sizing: border-box; flex: 1 1 140px; min-height: 40px; margin: 0; padding: 9px 12px; border: 1px solid var(--edge); border-radius: 8px;
      background: var(--panel); color: var(--ink); font: inherit; font-weight: 600; text-decoration: none; cursor: pointer; }
    .actions > a:hover { background: var(--well); }
    .actions > button { border-color: var(--brand); background: var(--brand); color: #fff; }
    .actions > button:hover { background: var(--brand-dark); }
    .actions > :focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
  `);
  const dark = appearance === "dark" || (appearance !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  const box = add(shadow, "dialog", "", { class: dark ? "dark" : "light", "aria-labelledby": "title", "aria-describedby": "said", closedby: "any" });
  const top = add(box, "header");
  draw(add(top, "span", "", { class: "tile", "aria-hidden": "true" }), "0 0 100 100", "M17 68C36 58 55 37 52 21C49.5 9 37 14 36.5 34L35 83C36 62 46 49 56 49C67 49 65 61 64 70C63.3 80 73 83 84 72", "8.5");
  add(top, "span", "HireLoop");
  const body = add(box, "div", "", { class: "body" });
  draw(add(body, "div", "", { class: "mark", "aria-hidden": "true" }), "0 0 24 24", "m5 12.5 4.5 4.5L19 7.5", "2.5");
  add(body, "h2", "Application Submitted", { id: "title" });
  if (job) add(body, "p", job, { class: "job" });
  const line = add(body, "p", "", { id: "said", role: "status" });
  const actions = add(body, "div", "", { class: "actions" });
  const say = ({ state, closes, link }) => {
    if (state === "saving" && line.textContent) return;
    line.textContent = {
      saving: "Saving it to your Tracker...",
      saved: `HireLoop recorded it in your Tracker.${closes ? " This tab closes by itself." : ""}`,
      failed: "HireLoop couldn't save it to your Tracker. Check it there.",
    }[state];
    if (link && !actions.querySelector("a")) actions.prepend(add(actions, "a", "View in Tracker", { href: link, target: "_blank", rel: "noopener noreferrer" }));
  };
  say(said);
  globalThis.__jfhSubmitted = { key, say };
  const done = add(actions, "button", "Done", { type: "button", autofocus: "" });
  done.addEventListener("click", () => box.close());
  box.addEventListener("close", () => {
    host.remove();
    globalThis.chrome?.runtime?.sendMessage({ type: "submittedClosed" })?.catch(() => {});
  });
  document.documentElement.append(host);
  box.showModal();
}

const SHOWN_MS = 60 * 1000;
const submittedShown = new Map();

async function tabSite(tabId) {
  const { url } = await chrome.tabs.get(tabId);
  return url ? new URL(url).hostname : "";
}

const injectSubmitted = (tabId, said) => chrome.scripting.executeScript({ target: { tabId }, func: drawSubmitted, args: [said], injectImmediately: true });

async function saySubmitted(tabId, key, job, state, { jobId, closes = false } = {}) {
  try {
    const web = await webApp();
    const { title, company } = job || {};
    const { appearance = "system" } = await local.get("appearance");
    const said = {
      key,
      state,
      job: [title, company].filter(Boolean).map((words) => String(words).slice(0, 200)).join(" at "),
      closes,
      link: web && REQUEST_ID.test(String(jobId || "")) ? `${web.base}/applications/${jobId}` : null,
      appearance,
    };
    const site = await tabSite(tabId);
    const before = submittedShown.get(tabId);
    const same = before && before.said.key === key;
    if (same && (before.closed || before.site !== site)) return;
    submittedShown.set(tabId, { said, site, until: Date.now() + SHOWN_MS });
    await injectSubmitted(tabId, said);
  } catch {
    return;
  }
}

async function showSubmittedAgain(tabId) {
  const shown = submittedShown.get(tabId);
  if (!shown || shown.closed) return;
  if (Date.now() > shown.until) submittedShown.delete(tabId);
  else if ((await tabSite(tabId)) === shown.site) await injectSubmitted(tabId, shown.said);
}

const APPLIED_TTL_MS = 15 * 1000;
const APPLIED_STAGE_NAMES = { interviewing: "Interviewing", offer: "Offer", rejected: "Rejected" };
const appliedAsked = new Map();
let appliedMissingOn = null;

function onHiringSystem(url) {
  return isHiringUrl(url) || Boolean(__jfh.job.systemOf(url));
}

function namesOneJob(url) {
  const { pathname, search } = new URL(url);
  return search !== "" || pathname.split("/").filter(Boolean).length >= 2;
}

function askApplied(page) {
  const kept = appliedAsked.get(page);
  if (kept && Date.now() - kept.at < APPLIED_TTL_MS) return kept.answer;
  if (appliedAsked.size > 100) appliedAsked.clear();
  const answer = (async () => {
    const base = await serverBase();
    if (base === appliedMissingOn) return null;
    try {
      return await api("/autofill/applied", { method: "POST", body: { page_url: page } });
    } catch (err) {
      if (err.status !== 404 && err.status !== 405) throw err;
      appliedMissingOn = base;
      return null;
    }
  })().catch(() => {
    appliedAsked.delete(page);
    return null;
  });
  appliedAsked.set(page, { at: Date.now(), answer });
  return answer;
}

async function appliedFact(tabId) {
  const tab = await chrome.tabs.get(tabId);
  if (!tab.url || !onHiringSystem(tab.url) || !namesOneJob(tab.url)) return null;
  if (await queue.isQueueTab(tabId, tab.url)) return null;
  const page = __jfh.submitted.postingUrl(withoutCode(await postingOf(tabId, 0, tab.url))).slice(0, 2000);
  if ((await pendingSubmits())[tabId]?.job?.url === page) return null;
  const found = await askApplied(page);
  if (!found || !REQUEST_ID.test(String(found.job_id || ""))) return null;
  const submitted = submittedShown.get(tabId);
  if (submitted && (submitted.said.link ? submitted.said.link.endsWith(`/${found.job_id}`) : Date.now() < submitted.until)) return null;
  if ((await chrome.tabs.get(tabId)).url !== tab.url) return null;
  const web = await webApp();
  const date = found.applied_at
    ? new Date(found.applied_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : "";
  return {
    at: tab.url,
    jobId: found.job_id,
    line: APPLIED_STAGE_NAMES[found.stage] || (date ? `Applied ${date}` : "Applied"),
    link: web ? `${web.base}/applications/${found.job_id}` : null,
  };
}

function drawApplied(said) {
  const ID = "jfh-applied-host";
  if (said && said.at !== location.href) return;
  document.getElementById(ID)?.remove();
  if (!said) return;
  const host = document.createElement("div");
  host.id = ID;
  const shadow = host.attachShadow({ mode: "closed" });
  const add = (parent, tag, text, attrs = {}) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    parent.append(el);
    return el;
  };
  add(shadow, "style", `
    div { --panel: #fff; --ink: #0e1320; --muted: #4a5163; --line: #e7e9ee; --link: #4b3df5;
      position: fixed; left: 16px; bottom: 16px; z-index: 2147483647; box-sizing: border-box; width: max-content; max-width: min(320px, calc(100vw - 32px));
      display: grid; gap: 2px; padding: 12px 40px 12px 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); color: var(--ink);
      color-scheme: light; text-align: left; overflow-wrap: anywhere; font: 13px/1.5 Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      box-shadow: 0 12px 32px -12px rgb(14 19 32 / .35); }
    div.dark { color-scheme: dark; --panel: #191c26; --ink: #f8f9fc; --muted: #c0c7d4; --line: #3a4152; --link: #b0a9ff; }
    strong { font-weight: 700; }
    span { color: var(--muted); }
    a { color: var(--link); font-weight: 600; }
    button { position: absolute; top: 6px; right: 6px; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 8px;
      background: transparent; color: var(--muted); font: 18px/1 system-ui, sans-serif; cursor: pointer; }
    button:hover { color: var(--ink); }
    a:focus-visible, button:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
    @media print { div { display: none; } }
  `);
  const dark = said.appearance === "dark" || (said.appearance !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  const box = add(shadow, "div", "", { class: dark ? "dark" : "light", role: "status" });
  add(box, "strong", "You already applied to this job");
  add(box, "span", said.line);
  if (said.link) add(box, "a", "View in Tracker", { href: said.link, target: "_blank", rel: "noopener noreferrer" });
  const close = add(box, "button", "\u00d7", { type: "button", "aria-label": "Close" });
  close.addEventListener("click", () => {
    host.remove();
    globalThis.chrome?.runtime?.sendMessage({ type: "appliedClosed", jobId: said.jobId })?.catch(() => {});
  });
  document.documentElement.append(host);
}

async function noticeApplied(tabId, moved) {
  const tab = await chrome.tabs.get(tabId);
  if (!tab.url || !onHiringSystem(tab.url)) return;
  const draw = (said) => chrome.scripting.executeScript({ target: { tabId }, func: drawApplied, args: [said], injectImmediately: true });
  if (moved) await draw(null);
  const fact = await appliedFact(tabId);
  if (!fact) return;
  const { appliedClosed = {} } = await session.get("appliedClosed");
  if ((appliedClosed[tabId] || []).includes(fact.jobId)) return;
  const { appearance = "system" } = await local.get("appearance");
  await draw({ ...fact, appearance });
}

/** One submit, tracked once: the first sign that it went in wins. */
async function confirmSubmit(tabId, fallback) {
  // A queue tab: the server's own application finishes as submitted, which
  // also sends the applicant's Gmail notice (POST .../finish).
  const noted = (tabId != null && (await pendingSubmits())[tabId]) || {};
  if (tabId != null && (await queue.isQueueTab(tabId, (noted.job || fallback || {}).page))) {
    const kept = noted.answers;
    const queued = await queue.openJob(tabId, (noted.job || fallback || {}).page);
    const shown = saySubmitted(tabId, queued, noted.job || fallback, "saving");
    const from = ((await chrome.tabs.get(tabId).catch(() => null)) || {}).url;
    await setPending(tabId, null);
    await dropDraft(tabId);
    const done = await queue.submitted(tabId);
    appliedAsked.clear();
    const jobId = await queue.appliedJob(tabId);
    const saved = !(jobId && sentAnything(noted)) || (await sendAnswers(tabId, jobId, kept, { resume: noted.resume, letter: noted.letter }));
    const closes = Boolean(jobId && noted.job && saved);
    shown.then(() => saySubmitted(tabId, queued, noted.job || fallback, jobId ? "saved" : "failed", { jobId, closes }));
    if (closes) queue.closeApplied(tabId, from).catch(() => {});
    return done;
  }
  const asked = sessionsEnded;
  const pending = (await pendingSubmits())[tabId];
  const job = (pending && pending.job) || fallback;
  const kept = pending && pending.answers;
  await dropDraft(tabId);
  if (!job) return false;
  await setPending(tabId, null);
  const from = tabId == null ? null : ((await chrome.tabs.get(tabId).catch(() => null)) || {}).url;
  // The page and this worker can both see one confirmation: count it once.
  if (!(await markTracked(job.url))) return false;
  const shown = saySubmitted(tabId, job.url, job, "saving");
  try {
    const jobId = await trackApplied(job);
    badge(tabId, "✓", `HireLoop: tracked ${job.title} at ${job.company} as Applied`);
    const saved = !sentAnything(pending) || (await sendAnswers(tabId, jobId, kept, { resume: pending.resume, letter: pending.letter }));
    const closes = Boolean(pending && saved && (await queue.inGroup(tabId)));
    shown.then(() => saySubmitted(tabId, job.url, job, "saved", { jobId, closes }));
    if (closes) queue.closeGrouped(tabId, from).catch(() => {});
    await notifySubmitted(job);
    return true;
  } catch (err) {
    await unmarkTracked(job.url);
    shown.then(() => saySubmitted(tabId, job.url, job, "failed"));
    // Keep the submit pending, so the next page load (checkTab) tries again
    // with the same answers, unless a newer submit took its place or the
    // person signed out meanwhile (the next person's tracker never gets it).
    if (pending) await keepPending(tabId, pending, asked);
    badge(tabId, "!", `HireLoop couldn't track this application: ${err && err.message ? err.message : err}`);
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

const LOOK_AGAIN_MS = [...Array.from({ length: 10 }, (_, i) => (i + 1) * 1000), 15000, 25000];
const STUCK_MS = 28000;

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
  // Words the pressed page already had (help text, an FAQ), and other
  // sites' frames, never count: a Submit that failed validation is not an
  // application (submitted.js frameConfirms).
  const noted = (await pendingSubmits())[tabId];
  if (!noted) return;
  const { attempt } = noted;
  const seen = (frames || []).map((f) => f && f.result && { ...f.result, url: withoutCode(f.result.url), frameId: f.frameId });
  if (seen.some((f) => __jfh.submitted.frameConfirms(f, attempt))) await confirmSubmit(tabId, null);
}

function workdayApplication(url) {
  const at = /^(https:\/\/[^/?#]+\.(?:myworkdayjobs|myworkdaysite|myworkday)\.com\/[^?#]*?)\/apply(?:[/?#]|$)/.exec(String(jobPage(url) || ""));
  return at && at[1];
}

function setFollowed(tabId, value) {
  return locked("followed", async () => {
    const { followed = {} } = await session.get("followed");
    if (value) followed[tabId] = value;
    else delete followed[tabId];
    await session.set({ followed });
  });
}

async function followTab(sender, on) {
  const job = workdayApplication(sender.url || sender.tab.url);
  if (on) {
    if (job) await setFollowed(sender.tab.id, { job, documentId: sender.documentId || null });
    return true;
  }
  const { followed = {} } = await session.get("followed");
  const kept = followed[sender.tab.id];
  if (kept && kept.documentId === (sender.documentId || null)) await setFollowed(sender.tab.id, null);
  return true;
}

async function fillReloaded(tabId) {
  const { followed = {}, queueTabs = {} } = await session.get(["followed", "queueTabs"]);
  if (!followed[tabId] || queueTabs[tabId]) return;
  const tab = await chrome.tabs.get(tabId);
  if (workdayApplication(tab.url) === followed[tabId].job) await inject(tabId);
  else await setFollowed(tabId, null);
}

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status) showSubmittedAgain(tabId).catch(() => {});
  if (info.url || info.status === "complete") restored.then(() => noticeApplied(tabId, Boolean(info.url))).catch(() => {});
  if (info.status !== "complete") return;
  restored.then(() => {
    checkTab(tabId).catch(() => {});
    queue.loaded(tabId).catch(() => {});
    restorePagePanel(tabId).catch(() => {});
    watchForCode(tabId).catch(() => {});
    fillReloaded(tabId).catch(() => {});
    quietRestart().catch(() => {});
  });
});
chrome.tabs.onRemoved.addListener((tabId) => {
  submittedShown.delete(tabId);
  setPending(tabId, null).catch(() => {});
  dropDraft(tabId).catch(() => {});
  queue.removed(tabId).catch(() => {});
  noteBusy(tabId, false).catch(() => {});
  setPagePanel(tabId, null).catch(() => {});
  for (const key of [...CODE_KEYS, "fieldsLeft", "appliedClosed"]) setForTab(key, tabId, null).catch(() => {});
  setFollowed(tabId, null).catch(() => {});
});

// --- Auto Apply's queue (src/queue.js) and the web app's bridge to it ---
const queue = jfhQueue.create({
  api,
  inject,
  applicantId,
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
  // A hiring system's form (Workday, Greenhouse and the like) a queue tab may reach and fill.
  hiringHost: (host) => isHiringHost(host),
  // Submit for me (Settings > Auto Apply): the frame presses its own Submit
  // after checking the page again (src/content/submit.js).
  press: async (tabId, frameId) => {
    const reply = await chrome.tabs.sendMessage(tabId, { type: "autoSubmit" }, { frameId });
    return reply && reply.ok ? reply.data === true : null;
  },
  submitMode: async () => {
    const { enabled, submit_for_me: on, submit_without_review: all } = (await bundle({ fresh: true })).auto_apply || {};
    if (enabled === false) return "denied";
    return on !== true ? "off" : all === true ? "all" : "complete";
  },
  confirmed: (url) => __jfh.submitted.confirmedUrl(url),
  kept: {
    get: async (key) => (await local.get(key))[key],
    set: (value) => local.set(value),
  },
  tabs: chrome.tabs,
  tabGroups: chrome.tabGroups,
  windows: chrome.windows,
  store: {
    get: async (key) => (await session.get(key))[key],
    set: (value) => session.set(value),
  },
  badge,
});

const BRIDGE_ID = "hireloop-web-bridge";

/** The web app's address, as the server named it, and its host permission. */
async function webApp() {
  const { webUrl } = await settings();
  const s = jfhServer.normalizeServer(webUrl || "");
  return webUrl && s.ok ? s : null;
}

async function newVersion() {
  const { version: mine, update_url: fromStore } = chrome.runtime.getManifest();
  const { waitingVersion } = await session.get("waitingVersion");
  if (waitingVersion) return { version: waitingVersion, waiting: true };
  const { updatedTo } = await local.get("updatedTo");
  if (updatedTo) await local.remove("updatedTo");
  if (updatedTo === mine) return { version: mine, updated: true };
  const web = fromStore ? null : await webApp();
  if (!web) return null;
  try {
    const { version } = await raw("/api/extension-version", { base: web.base });
    if (!/^\d+\.\d+\.\d+$/.test(version) || version.localeCompare(mine, "en", { numeric: true }) <= 0) return null;
    return { version, url: `${web.base}/extension-setup#download` };
  } catch {
    return null;
  }
}

/**
 * Lets the web app's own pages reach the extension: src/web/bridge.js runs
 * on the web app's host, and the worker answers only its exact origin
 * (`fromWebApp`). Registered again after Connect and a granted permission.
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

// A new server address or account, or a sign-out, ends every open review
// (src/content/review.js): its rows came from the old one. Content scripts
// can't watch chrome.storage (it is locked to the extension's own pages,
// above), so this worker tells each tab. Tabs without a review ignore it.
chrome.storage.onChanged.addListener((changes, area) => {
  const signedOut = area === "session" && changes.accessToken && !changes.accessToken.newValue;
  if (!signedOut && !(area === "local" && (changes.email || changes.apiUrl))) return;
  chrome.tabs.query({}).then((tabs) => {
    for (const tab of tabs) if (tab.id != null) chrome.tabs.sendMessage(tab.id, { type: "reviewReset" }).catch(() => {});
  }).catch(() => {});
});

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
      case "signedIn":
        await finishWebSignIn(m.code);
        return { ok: true };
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

/** What a content script reports about one fill: four small numbers, and for a page with no application form its Apply link's address. */
function countsOf(message) {
  const c = (message && message.counts) || {};
  const n = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(10000, Math.floor(Number(v)))) : 0);
  const ticked = Array.isArray(c.ticked)
    ? [...new Set(c.ticked.filter((t) => typeof t === "string").map((t) => t.replace(/\s+/g, " ").trim().slice(0, 300)).filter(Boolean))].slice(0, 20)
    : [];
  const p = message && message.page;
  const page = p && {
    link: typeof p.link === "string" && p.link.length <= 2000 ? p.link : null,
    press: p.press === true,
    botCheck: p.botCheck === true,
  };
  return { total: n(c.total), needs: n(c.needs), questions: n(c.questions), account: Boolean(c.account), closed: c.closed === true, submit: c.submit === true, ...(jfhQueue.SUBMIT_WAITS.has(c.waits) ? { waits: c.waits } : {}), ticked, ...(page ? { page } : {}) };
}

chrome.runtime.onStartup.addListener(() => {
  ensureBridge().catch(() => {});
});
chrome.runtime.onUpdateAvailable.addListener(async ({ version }) => {
  await session.set({ waitingVersion: version });
  await chrome.runtime.sendMessage({ type: "updateReady" }).catch(() => {});
});
chrome.runtime.onInstalled.addListener((details) => {
  const { version } = chrome.runtime.getManifest();
  if (details?.reason === "update" && details.previousVersion !== version) local.set({ updatedTo: version }).catch(() => {});
  if (details?.reason !== "chrome_update") installed = saveFingerprint().catch(() => {});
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
  return withoutCode(url.href);
}

// Hiring systems whose forms a company's own careers page embeds in a frame
// (Greenhouse and Lever boards, Workday, iCIMS and the like).
const HIRING_HOSTS = [
  "greenhouse.io", "lever.co", "myworkdayjobs.com", "myworkdaysite.com", "myworkday.com", "workday.com", "ashbyhq.com",
  "smartrecruiters.com", "icims.com", "jobvite.com", "workable.com", "taleo.net", "successfactors.com",
  "successfactors.eu", "bamboohr.com", "recruitee.com", "breezy.hr", "jazzhr.com", "applytojob.com", "eightfold.ai",
];

function isHiringHost(host) {
  const name = String(host || "").toLowerCase();
  return HIRING_HOSTS.some((h) => name === h || name.endsWith(`.${h}`));
}

function isHiringUrl(url) {
  try {
    return isHiringHost(new URL(String(url || "")).hostname);
  } catch {
    return false;
  }
}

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
  return frame.protocol === "https:" && isHiringHost(frame.hostname);
}

async function handle(message, sender) {
  // The side panel is an extension page; a content script's sender is the web page it runs in.
  const fromPage = !ownPage(sender);
  if (!fromPage && sender.tab && sender.frameId && !(await holdsPagePanel(sender.tab.id))) {
    throw new ApiError("Not allowed from this page.", 0);
  }
  if (sender.tab && sender.frameId && TOKEN_TYPES.has(message.type)) throw new ApiError("Open HireLoop in Chrome's side panel for this.", 0);
  if (fromPage && POPUP_ONLY.has(message.type)) throw new ApiError("Not allowed from a page.", 0);
  if (fromPage && !frameAllowed(sender)) throw new ApiError("Not allowed from a frame on this page.", 0);
  switch (message.type) {
    case "status":
      return status();
    case "newVersion":
      return newVersion();
    case "stale":
      return stale();
    case "restart":
      await restart();
      return true;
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
      await startSession(await raw("/autofill/session", { method: "POST", body: { email: message.email, password: message.password } }));
      return status();
    }
    case "browserSignIn":
      await openWebSignIn();
      return true;
    case "signOut":
      await signOut();
      return status();
    case "disconnect": {
      // Forget server: sign out, forget both addresses, drop the web app's
      // bridge, and take back the host access asked for at run time (a
      // server or web app on plain http; https comes with the install).
      const { apiUrl } = await settings();
      const web = await webApp();
      await signOut();
      await local.remove(["apiUrl", "webUrl"]);
      await ensureBridge().catch(() => false);
      const server = jfhServer.normalizeServer(apiUrl || "");
      await removeHostAccess([...(server.ok ? [server.pattern] : []), ...(web ? [web.pattern] : [])]);
      return status();
    }
    case "fillTab":
      await inject(message.tabId);
      return true;
    case "trackPage":
      return trackPage(message.tabId, Number.isInteger(message.frameId) ? message.frameId : 0);
    case "hiringHost":
      return isHiringUrl(message.url);
    case "autoApplyAllowed":
      return ensureBridge();
    case "pagePanelState":
      if (!sender.tab || sender.frameId) throw new ApiError("Not allowed from here.", 0);
      await setPagePanel(sender.tab.id, message.closed ? "closed" : Boolean(message.open), true);
      return true;
    case "followTab":
      if (!sender.tab || sender.frameId) throw new ApiError("Not allowed from here.", 0);
      return followTab(sender, Boolean(message.on));
    case "fillFrames":
      if (!sender.tab || sender.tab.id == null) throw new ApiError("Not allowed from here.", 0);
      return injectLateFrames(sender.tab.id);
    case "webApp":
      return fromWebApp(message.message, sender);
    case "queueFill":
      if (!sender.tab || sender.tab.id == null) throw new ApiError("Not allowed from here.", 0);
      if (message.counts && message.counts.total > 0 && message.counts.account === false) signedInTo(sender.url || sender.tab.url).catch(() => {});
      return queue.filled(sender.tab.id, countsOf(message), Number.isInteger(sender.frameId) ? sender.frameId : 0, sender.tab.url || sender.url || "");
    case "queueSubmitStuck":
      if (!sender.tab || sender.tab.id == null) throw new ApiError("Not allowed from here.", 0);
      return queue.stuck(sender.tab.id);
    case "bundle": {
      const tabId = tabOf(message, sender);
      const data = await bundle({ fresh: Boolean(message.fresh), tabId, pageUrl: await pageOf(message, sender) });
      return { ...data, auto_apply: await choicesFor(tabId, data) };
    }
    case "fillChoices": {
      const names = ["overwriteSite", "tickAgreements", "workdaySkills"];
      const kept = await local.get(names);
      return Object.fromEntries(names.map((name) => [name, kept[name] !== false]));
    }
    case "resume":
      return resume(tabOf(message, sender), await pageOf(message, sender));
    case "resumeFile":
      return resumeFile(message.kind, message.id);
    case "resumes":
      return resumes(tabOf(message, sender), await pageOf(message, sender));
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
          page_url: (await pageOf(message, sender)).slice(0, 2000) || null,
          ...(await resumeFields(message, sender)),
        },
      });
    case "aiStatus": {
      // Which model can write this form's answers now (GET /autofill/ai).
      const { answerOnFill } = await local.get("answerOnFill");
      return { ...(await api("/autofill/ai")), auto: answerOnFill !== false };
    }
    case "signInPress":
      return signInPress(sender, message.login);
    case "createAccountPress":
      return createAccountPress(sender, message.login);
    case "createAccountNotPressed":
      return createAccountNotPressed(sender, message.login);
    case "siteAccountForSignup": {
      const url = senderPage(sender);
      const data = await bundle({ tabId: tabOf(message, sender), pageUrl: url });
      const login = (data.profile && (data.profile.contact_email || data.profile.email)) || null;
      const max = Number(message.maxLength);
      const made = await api("/site-accounts/for-page", {
        method: "POST",
        body: { url, label: String(message.label || "").slice(0, 200), login, max_length: max > 0 ? Math.min(max, 1000) : null },
      });
      await startCodeWait(sender.tab.id, url, data.gmail_codes);
      return made;
    }
    case "codePending": {
      const entry = await codePendingFor(sender);
      return codeWanted(entry) ? { until: entry.until } : null;
    }
    case "codeLook":
      return codeLook(sender);
    case "codeClose":
      return changeCodePending(sender, (entry) => ({ ...entry, closed: true }));
    case "codePress":
      return codePress(sender);
    case "codeStatus":
      return codeStatus(message, sender);
    case "codeStatusOf":
      return ((await session.get("codeStatus")).codeStatus || {})[tabOf(message, sender)] || null;
    case "gmailCodes":
      return gmailCodes();
    case "accountChoice":
      return accountChoice();
    case "setAccountChoice":
      return setAccountChoice(message.on === true);
    case "codeCheckNow":
      return codeCheckNow(tabOf(message, sender));
    case "codeLinkOpen":
      return codeLinkOpen(message.link, tabOf(message, sender));
    case "siteAccountTyped":
      return api("/site-accounts/typed", {
        method: "POST",
        body: {
          url: senderPage(sender), label: String(message.label || "").slice(0, 200),
          login: String(message.login || ""), password: String(message.password || ""),
        },
      });
    case "siteAccountsForSignIn":
      return api("/site-accounts/sign-in", { method: "POST", body: { url: senderPage(sender) } });
    case "claudeAsk":
      return api("/autofill/claude/requests", {
        method: "POST",
        body: {
          page_url: withoutCode(message.pageUrl).slice(0, 2000),
          company: message.company ? String(message.company).slice(0, 300) : null,
          title: message.title ? String(message.title).slice(0, 300) : null,
          posting: String(message.posting || "").slice(0, 60000),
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
      return api(`/autofill/cover-letter?${letterQuery(message)}`).then((data) => noteLetter(sender.tab && sender.tab.id, data));
    case "coverLetterWrite":
      return api("/autofill/cover-letter", {
        method: "POST",
        body: {
          page_url: withoutCode(message.pageUrl).slice(0, 2000),
          company: message.company ? String(message.company).slice(0, 300) : null,
          title: message.title ? String(message.title).slice(0, 300) : null,
          posting: String(message.posting || "").slice(0, 60000),
        },
      }).then((data) => noteLetter(sender.tab && sender.tab.id, data));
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
          page_url: (await pageOf(message, sender)).slice(0, 2000),
          title: String(message.title || "").slice(0, 300) || null,
          posting: String(message.description || "").slice(0, 60000),
          resume_kind: choice && RESUME_KINDS.has(choice.kind) ? choice.kind : null,
          resume_id: choice && REQUEST_ID.test(String(choice.id || "")) ? choice.id : null,
          refine: Boolean(message.refine),
        },
      });
    }
    case "submitAttempt": {
      const job = await submittedJob(message, sender);
      const attempt = {
        url: withoutCode(sender.url),
        count: Number.isInteger(message.said) && message.said >= 0 ? message.said : 0,
        top: withoutCode(sender.tab.url),
      };
      await notePending(sender.tab.id, job, message.answers, message.attached, attempt);
      // A form in a frame can move on without the tab loading again.
      for (const ms of LOOK_AGAIN_MS) setTimeout(() => checkTab(sender.tab.id).catch(() => {}), ms);
      setTimeout(() => queue.stuck(sender.tab.id).catch(() => {}), STUCK_MS);
      return true;
    }
    case "draftGet":
      return draftFor(sender.tab.id, await submittedJob(message, sender));
    case "draftSave":
      return saveDraft(sender.tab.id, await submittedJob(message, sender), message.answers, message.emptied);
    case "formStarted":
      return startForm(sender.tab && sender.tab.id, await submittedJob(message, sender));
    case "submittedClosed": {
      const shown = sender.tab && submittedShown.get(sender.tab.id);
      if (shown) shown.closed = true;
      return true;
    }
    case "applied":
      return appliedFact(tabOf(message, sender));
    case "appliedClosed": {
      if (!sender.tab || sender.tab.id == null || !REQUEST_ID.test(String(message.jobId || ""))) throw new ApiError("Not allowed from here.", 0);
      const { appliedClosed = {} } = await session.get("appliedClosed");
      await setForTab("appliedClosed", sender.tab.id, [...(appliedClosed[sender.tab.id] || []), message.jobId]);
      return true;
    }
    case "submitConfirmed":
      return confirmSubmit(sender.tab && sender.tab.id, await submittedJob(message, sender));
    default:
      throw new ApiError("Unknown request.", 0);
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || !message || typeof message.type !== "string") return false;
  if (message.type === "fillBusy" && sender.tab) noteBusy(sender.tab.id, message.busy).catch(() => {});
  if (message.type === "reviewReady" && sender.tab) restored.then(() => showFieldsLeft(sender, message.results)).catch(() => {});
  if (message.type === "reviewReady" || message.type === "fillBusy") return false; // Addressed to the side panel.
  working += 1;
  restored.then(() => handle(message, sender)).then(
    (data) => sendResponse({ ok: true, data }),
    (err) => sendResponse({ ok: false, error: err && err.message ? err.message : String(err), status: err && err.status, ...(err && err.stale ? { stale: true } : {}) }),
  ).finally(() => {
    working -= 1;
  });
  return true;
});

// Open directly in the user gesture. Clicking the icon on a new tab grants
// activeTab there even when the window's side panel is already open.
function openPanel(tab) {
  chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => clickedOnPage(tab)).catch(() => {});
}

chrome.action.onClicked.addListener((tab) => {
  openPanel(tab);
  chrome.runtime.sendMessage({ type: "iconClicked" }).catch(() => {});
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (tab?.id == null) return;
  if (command === "toggle-panel") {
    openPanel(tab);
    chrome.runtime.sendMessage({ type: "togglePanel", windowId: tab.windowId }).catch(() => {});
    return;
  }
  if (command !== "fill-form") return;
  chrome.sidePanel.open({ windowId: tab.windowId }).catch(async (err) => {
    if (!(await panelOnPage())) throw err;
    await showPagePanel(tab.id, true);
  }).then(() => inject(tab.id)).catch((err) => {
    if (err && err.stale) chrome.runtime.sendMessage({ type: "updated" }).catch(() => {});
    chrome.action.setTitle({ tabId: tab.id, title: err && err.stale ? UPDATED : "HireLoop couldn't fill this page." });
  });
});
