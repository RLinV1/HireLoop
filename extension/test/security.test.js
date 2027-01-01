"use strict";

// The service worker's message door, run for real (docs/security-audit.md,
// "Extension messaging"). no-remote.test.js reads the source for what must
// never be there; these load src/background.js into a sandbox with a stand-in
// `chrome`, send it messages as another extension, a web page's content
// script and the side panel would, and check what it does: who is refused,
// which address a saved password goes to, and which server it calls.
// Node's standard library only: no jsdom, no npm install needed.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const SRC = path.join(root, "src");
const BACKGROUND = fs.readFileSync(path.join(SRC, "background.js"), "utf8");
const ID = "hireloopextensionidabcdefghijklm";
const OTHER_ID = "someotherextensionabcdefghijklmn";
const SERVER = "https://hire.example";
const POPUP = { id: ID, url: `chrome-extension://${ID}/src/popup/popup.html` };
const page = (url, tabId = 7) => ({ id: ID, url, tab: { id: tabId }, frameId: 0 });

// The requests only the side panel may make, as background.js lists them.
const POPUP_ONLY = [.../const POPUP_ONLY = new Set\(\[([\s\S]*?)\]\)/.exec(BACKGROUND)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);

// Like Chrome, a read hands back copies: changing one changes nothing stored.
function area(data) {
  return {
    accessLevels: [],
    async setAccessLevel(options) {
      this.accessLevels.push(options.accessLevel);
    },
    async get(keys) {
      const list = keys == null ? Object.keys(data) : [].concat(keys);
      return structuredClone(Object.fromEntries(list.filter((k) => k in data).map((k) => [k, data[k]])));
    },
    async set(values) {
      Object.assign(data, structuredClone(values));
    },
    async remove(keys) {
      for (const k of [].concat(keys)) delete data[k];
    },
  };
}

// IndexedDB as background.js uses it: one "kv" store, get, put and delete.
function fakeIndexedDB() {
  const kv = new Map();
  const db = {
    transaction() {
      const tx = {};
      const store = {
        get: (k) => ({ result: kv.get(k) }),
        put: (v, k) => (kv.set(k, v), {}),
        delete: (k) => (kv.delete(k), {}),
      };
      tx.objectStore = () => store;
      setTimeout(() => tx.oncomplete && tx.oncomplete());
      return tx;
    },
  };
  return {
    open() {
      const req = { result: db };
      setTimeout(() => req.onsuccess && req.onsuccess());
      return req;
    },
  };
}

/** background.js in a sandbox: its message listener and everything it touched. */
function worker({ permitted = true, apiUrl = SERVER, answers = {}, statuses = {}, session = null, local = {}, tabs = [], timers = true, sidePanel = true, injectable = true, manifest = {}, contexts = [] } = {}) {
  const listeners = {};
  const event = (name) => ({ addListener: (fn) => {
    const before = listeners[name];
    listeners[name] = before ? (...args) => { before(...args); return fn(...args); } : fn;
  } });
  const fetches = [];
  const injected = [];
  const removed = [];
  const tabMessages = [];
  const created = [];
  const panelOptions = [];
  const reloads = [];
  const disk = {};
  const unreadable = new Set();
  const chrome = {
    runtime: { id: ID, sendMessage: async () => {}, getURL: (p) => `chrome-extension://${ID}/${p}`, onMessage: event("message"), onStartup: event("startup"), onInstalled: event("installed"), onUpdateAvailable: event("updateAvailable"), getManifest: () => manifest, getContexts: async () => [{ contextType: "BACKGROUND" }, ...contexts],
      reload: () => reloads.push(chrome.storage.local.get("fingerprint")) },
    storage: {
      local: area({ apiUrl, email: "sam@example.com", ...local }),
      session: area(session || { accessToken: "access-1", expiresAt: Date.now() / 1000 + 3600 }),
      onChanged: event("storageChanged"),
    },
    permissions: { contains: async () => permitted, remove: async ({ origins }) => (removed.push(...origins), true) },
    tabs: {
      onRemoved: event("removed"),
      onUpdated: event("updated"),
      query: async () => tabs,
      get: async (id) => tabs.find((t) => t.id === id),
      create: async ({ url }) => { created.push(url); },
      sendMessage: async (tabId, message) => {
        tabMessages.push({ tabId, message });
      },
    },
    scripting: { executeScript: async (options) => {
      if (!injectable) throw new Error("Cannot access this page");
      injected.push(options);
      return [];
    } },
    action: {
      onClicked: event("clicked"),
      setBadgeText: async () => {},
      setBadgeBackgroundColor: async () => {},
      setTitle: async () => {},
    },
    sidePanel: {
      open: async () => { if (!sidePanel) throw new Error("No active side panel"); },
      setOptions: async (options) => { panelOptions.push(options); },
    },
    commands: { onCommand: event("command") },
  };
  async function fetch(url, init = {}) {
    const own = `chrome-extension://${ID}/`;
    if (String(url).startsWith(own)) {
      const file = String(url).slice(own.length);
      if (unreadable.has(file)) throw new TypeError("Failed to fetch");
      return new Response(disk[file] ?? fs.readFileSync(path.join(root, file), "utf8"));
    }
    const { apiUrl: savedApiUrl } = await chrome.storage.local.get("apiUrl");
    fetches.push({ url: String(url), init, body: init.body ? JSON.parse(init.body) : undefined, savedApiUrl });
    const { pathname } = new URL(url);
    const body = pathname in answers ? await answers[pathname] : {};
    const status = statuses[pathname] || 200;
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  }
  let context;
  const importScripts = (...names) => {
    for (const name of names) vm.runInContext(fs.readFileSync(path.join(SRC, name), "utf8"), context, { filename: path.join(SRC, name) });
  };
  context = vm.createContext({
    chrome, importScripts, fetch, indexedDB: fakeIndexedDB(), Response,
    // timers: false drops the worker's later page checks, so the test ends at once.
    setTimeout: timers ? setTimeout : () => 0, clearTimeout, URL, URLSearchParams, btoa, console, crypto, TextEncoder,
  });
  vm.runInContext(BACKGROUND, context, { filename: path.join(SRC, "background.js") });
  return { listener: listeners.message, listeners, fetches, injected, removed, tabMessages, created, panelOptions, reloads, disk, unreadable, chrome };
}

/** One message, as Chrome delivers it; resolves with the answer, or {dropped} when the worker never answers. */
function send(w, message, sender) {
  return new Promise((resolve) => {
    const kept = w.listener(message, sender, resolve);
    if (kept !== true) resolve({ dropped: true });
  });
}

test("the popup-only list is read from background.js", () => {
  assert.ok(POPUP_ONLY.includes("signIn") && POPUP_ONLY.includes("fillTab") && POPUP_ONLY.includes("claudeNewToken"));
});

test("another extension's message is dropped unanswered", async () => {
  const w = worker();
  for (const type of ["status", "signIn", "bundle", "siteAccountsForSignIn", "claudeToken"]) {
    const answer = await send(w, { type }, { id: OTHER_ID, url: `chrome-extension://${OTHER_ID}/x.html` });
    assert.deepEqual(answer, { dropped: true }, type);
  }
  assert.equal(w.fetches.length, 0);
});

test("a message with no type is dropped", async () => {
  const w = worker();
  assert.deepEqual(await send(w, null, POPUP), { dropped: true });
  assert.deepEqual(await send(w, { type: 42 }, POPUP), { dropped: true });
});

test("a web page's content script can't make a side-panel-only request", async () => {
  const w = worker();
  for (const type of POPUP_ONLY) {
    const answer = await send(w, { type, tabId: 99, apiUrl: "https://evil.example", email: "x", password: "y" },
      page("https://jobs.acme.example/apply"));
    assert.equal(answer.ok, false, type);
    assert.match(answer.error, /Not allowed from a page/, type);
  }
  assert.equal(w.fetches.length, 0);
  assert.equal(w.injected.length, 0);
});

test("a page can't pass itself off as the side panel with an address of its own", async () => {
  const w = worker();
  // A content script's sender.url is its page, whatever the page's own address claims.
  for (const url of [`https://evil.example/chrome-extension://${ID}/`, `http://chrome-extension.${ID}.example/`, ""]) {
    const answer = await send(w, { type: "claudeToken" }, page(url));
    assert.equal(answer.ok, false, url);
  }
  assert.equal(w.fetches.length, 0);
});

test("the side panel's own request goes through", async () => {
  const answer = await send(worker(), { type: "status" }, POPUP);
  assert.equal(answer.ok, true);
  assert.equal(answer.data.apiUrl, SERVER);
});

test("a saved password is asked for the page Chrome names, never one the message names", async () => {
  const w = worker();
  const answer = await send(w, { type: "siteAccountsForSignIn", url: "https://victim.example/login", pageUrl: "https://victim.example/login" },
    page("https://acme.wd5.myworkdayjobs.com/en-US/login"));
  assert.equal(answer.ok, true, answer.error);
  assert.equal(w.fetches.length, 1);
  assert.equal(w.fetches[0].url, `${SERVER}/site-accounts/sign-in`);
  assert.equal(w.fetches[0].body.url, "https://acme.wd5.myworkdayjobs.com/en-US/login");
});

test("a third-party frame on a job page gets nothing; the page, its own frames and a hiring system's frame do", async () => {
  const frame = (url, top, frameId = 3) => ({ id: ID, url, tab: { id: 7, url: top }, frameId });
  const ask = (sender) => send(worker(), { type: "siteAccountsForSignIn" }, sender);
  const refused = await ask(frame("https://ads.example/slot", "https://careers.acme.example/apply"));
  assert.equal(refused.ok, false);
  assert.match(refused.error, /frame/);
  for (const sender of [
    frame("https://careers.acme.example/apply/form", "https://careers.acme.example/apply"),
    frame("https://boards.greenhouse.io/embed/job_app?for=acme", "https://careers.acme.example/apply"),
    frame("https://acme.wd5.myworkdayjobs.com/en-US/login", "https://careers.acme.example/"),
    frame("https://wd5.myworkdaysite.com/recruiting/acme/jobs", "https://careers.acme.example/"),
  ]) {
    const answer = await ask(sender);
    assert.equal(answer.ok, true, `${sender.url}: ${answer.error}`);
  }
  const fake = await ask(frame("https://greenhouse.io.evil.example/x", "https://careers.acme.example/"));
  assert.equal(fake.ok, false);
});

test("a new site account is made for the page Chrome names", async () => {
  const w = worker({ answers: { "/autofill/me": { profile: { email: "sam@example.com" } } } });
  const answer = await send(w, { type: "siteAccountForSignup", url: "https://victim.example/", label: "x" },
    page("https://careers-acme.icims.com/jobs/1/login"));
  assert.equal(answer.ok, true, answer.error);
  const made = w.fetches.find((f) => f.url === `${SERVER}/site-accounts/for-page`);
  assert.equal(made.body.url, "https://careers-acme.icims.com/jobs/1/login");
});

test("passwords go to https pages only, and only to a page in a tab", async () => {
  const w = worker();
  for (const [sender, why] of [
    [page("http://jobs.acme.example/login"), /https pages only/],
    [page("data:text/html,<form>"), /https pages only/],
    [page("not a url"), /no web address/],
    [POPUP, /Not allowed from here/],
  ]) {
    for (const type of ["siteAccountsForSignIn", "siteAccountForSignup"]) {
      const answer = await send(w, { type, url: "https://jobs.acme.example/login" }, sender);
      assert.equal(answer.ok, false, `${type} ${sender.url}`);
      assert.match(answer.error, why, `${type} ${sender.url}`);
    }
  }
  assert.equal(w.fetches.length, 0);
});

test("a page's ATS score reads the page Chrome names", async () => {
  const w = worker();
  await send(w, { type: "atsScore", pageUrl: "https://elsewhere.example/job", description: "Go" }, page("https://jobs.lever.co/acme/1"));
  assert.equal(w.fetches[0].body.page_url, "https://jobs.lever.co/acme/1");
});

test("a submit is tracked only from a page in a tab", async () => {
  const w = worker();
  const answer = await send(w, { type: "submitAttempt", job: { company: "Acme", title: "Intern" } }, POPUP);
  assert.equal(answer.ok, false);
  assert.equal(w.fetches.length, 0);
});

test("every call goes to the configured server, without cookies", async () => {
  const w = worker({ answers: { "/autofill/me": { profile: { email: "sam@example.com" } } } });
  const sender = page("https://boards.greenhouse.io/acme/jobs/1");
  await send(w, { type: "bundle" }, sender);
  await send(w, { type: "draft", question: "Why us?" }, sender);
  await send(w, { type: "siteAccountsForSignIn" }, sender);
  await send(w, { type: "coverLetter", pageUrl: "https://boards.greenhouse.io/acme/jobs/1" }, sender);
  await send(w, { type: "claudeAnswers", id: "../../admin" }, sender);
  await send(w, { type: "coverLetterFile", id: "00000000-0000-4000-8000-000000000001/../../x", format: "pdf" }, sender);
  assert.ok(w.fetches.length >= 4);
  for (const f of w.fetches) {
    assert.ok(f.url.startsWith(`${SERVER}/`), f.url);
    assert.equal(f.init.credentials, "omit", f.url);
    assert.equal(f.init.headers.Authorization, "Bearer access-1", f.url);
  }
  // An id that is not a uuid never becomes part of a path.
  assert.ok(w.fetches.every((f) => !f.url.includes("..")), w.fetches.map((f) => f.url).join("\n"));
});

test("nothing is fetched once the server's permission is gone", async () => {
  const w = worker({ permitted: false });
  const answer = await send(w, { type: "bundle" }, page("https://boards.greenhouse.io/acme/jobs/1"));
  assert.equal(answer.ok, false);
  assert.equal(w.fetches.length, 0);
});

test("a stored server address that isn't allowed is never called", async () => {
  // Plain http away from this computer would carry the password in the clear.
  const w = worker({ apiUrl: "http://hire.example" });
  const answer = await send(w, { type: "bundle" }, page("https://boards.greenhouse.io/acme/jobs/1"));
  assert.equal(answer.ok, false);
  assert.equal(w.fetches.length, 0);
});

test("extension pages run only the extension's own scripts", () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  const policy = m.content_security_policy.extension_pages;
  const directive = (name) => (policy.match(new RegExp(`(?:^|;)\\s*${name}\\s+([^;]*)`)) || [])[1] || "";
  assert.equal(directive("script-src").trim(), "'self'");
  assert.match(directive("object-src"), /^\s*'(self|none)'\s*$/);
  assert.doesNotMatch(policy, /unsafe-eval|unsafe-inline|wasm-unsafe-eval|https?:|\*/);
  assert.match(policy, /base-uri 'none'/);
});

test("the manifest exposes only the panel, under a changing address, and updates only from the store", () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  assert.equal(m.web_accessible_resources.length, 1);
  assert.deepEqual(m.web_accessible_resources[0].resources, ["src/popup/popup.html"]);
  assert.equal(m.web_accessible_resources[0].use_dynamic_url, true);
  assert.equal(m.externally_connectable, undefined);
  assert.equal(m.content_scripts, undefined);
  assert.equal(m.update_url, undefined);
  assert.equal(m.sandbox, undefined);
  assert.deepEqual(m.host_permissions, ["https://*/*"]);
  for (const p of [...m.permissions, ...m.host_permissions, ...m.optional_host_permissions]) {
    assert.doesNotMatch(p, /^(<all_urls>|tabs|cookies|webRequest|webRequestBlocking|debugger|nativeMessaging|history|downloads|management|proxy|declarativeNetRequest.*)$/, p);
  }
});

test("a new server address is checked before anything else is sent to it", async () => {
  const NEW = "https://new.example";
  const w = worker({ answers: { "/autofill/config": { service: "workit-autofill", web_url: "https://web.new.example" } } });
  const answer = await send(w, { type: "connect", apiUrl: NEW }, POPUP);
  assert.equal(answer.ok, true, answer.error);
  // Only the unauthenticated check went to the new address, and the old
  // session was dropped before the address was saved.
  assert.deepEqual(w.fetches.map((f) => f.url), [`${NEW}/autofill/config`]);
  assert.equal(w.fetches[0].init.headers.Authorization, undefined);
  // While the check runs, other calls still go to the old address.
  assert.equal(w.fetches[0].savedApiUrl, SERVER);
  const { apiUrl } = await w.chrome.storage.local.get("apiUrl");
  assert.equal(apiUrl, NEW);
  const { accessToken } = await w.chrome.storage.session.get("accessToken");
  assert.equal(accessToken, undefined);
});

test("an address that isn't a HireLoop API is never saved", async () => {
  const w = worker({ answers: { "/autofill/config": { service: "something-else" } } });
  const answer = await send(w, { type: "connect", apiUrl: "https://other.example" }, POPUP);
  assert.equal(answer.ok, false);
  const { apiUrl } = await w.chrome.storage.local.get("apiUrl");
  assert.equal(apiUrl, SERVER);
  const { accessToken } = await w.chrome.storage.session.get("accessToken");
  assert.equal(accessToken, "access-1");
});

test("signing in with an account that isn't an applicant's leaves the extension signed out", async () => {
  const w = worker({
    session: {},
    answers: {
      "/autofill/session": { access_token: "a", refresh_token: "r", expires_at: Date.now() / 1000 + 3600 },
      "/autofill/me": { detail: "This account can't use the form helper." },
    },
    statuses: { "/autofill/me": 403 },
  });
  const answer = await send(w, { type: "signIn", email: "co@example.com", password: "pw" }, POPUP);
  assert.equal(answer.ok, false);
  assert.equal(answer.status, 403);
  const after = await send(w, { type: "status" }, POPUP);
  assert.equal(after.data.signedIn, false);
});

// docs/security-audit.md: the server address in chrome.storage.local must not
// be readable or writable from a page, once Auto Apply reaches every https page.
test("the worker locks chrome.storage.local to the extension's own pages, and never opens session storage", () => {
  const w = worker();
  assert.deepEqual(w.chrome.storage.local.accessLevels, ["TRUSTED_CONTEXTS"]);
  assert.deepEqual(w.chrome.storage.session.accessLevels, []);
  assert.doesNotMatch(BACKGROUND, /UNTRUSTED_CONTEXTS/);
});

test("a new server or account ends the reviews in every tab, from the worker", async () => {
  const w = worker({ tabs: [{ id: 3 }, { id: 4 }, {}] });
  const changed = w.listeners.storageChanged;
  changed({ autoTrack: { newValue: false } }, "local");
  changed({ email: { newValue: "x@example.com" } }, "session");
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(w.tabMessages, []);
  changed({ apiUrl: { newValue: "https://new.example" } }, "local");
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(JSON.parse(JSON.stringify(w.tabMessages)), [{ tabId: 3, message: { type: "reviewReset" } }, { tabId: 4, message: { type: "reviewReset" } }]);
  w.tabMessages.length = 0;
  changed({ accessToken: { oldValue: "a", newValue: "b" } }, "session");
  await new Promise((r) => setImmediate(r));
  assert.equal(w.tabMessages.length, 0, "a renewed session keeps every review");
  changed({ accessToken: { oldValue: "b" } }, "session");
  await new Promise((r) => setImmediate(r));
  assert.equal(w.tabMessages.length, 2, "signing out ends every review");
});

test("Forget server takes back the host access asked for the server and the web app", async () => {
  const w = worker({ local: { webUrl: "https://app.hire.example" } });
  const answer = await send(w, { type: "disconnect" }, POPUP);
  assert.equal(answer.ok, true, answer.error);
  assert.deepEqual([...w.removed].sort(), ["https://app.hire.example/*", "https://hire.example/*"]);
  assert.equal(answer.data.apiUrl, "");
  const { apiUrl, webUrl } = await w.chrome.storage.local.get(["apiUrl", "webUrl"]);
  assert.equal(apiUrl, undefined);
  assert.equal(webUrl, undefined);
});

test("a page can't make the worker forget the server", async () => {
  const w = worker({ local: { webUrl: "https://app.hire.example" } });
  const answer = await send(w, { type: "disconnect" }, page("https://jobs.acme.example/apply"));
  assert.equal(answer.ok, false);
  assert.deepEqual(w.removed, []);
});

// Session storage read-modify-write: two messages at once both keep their change.
const RESUME_A = "00000000-0000-4000-8000-00000000000a";
const RESUME_B = "00000000-0000-4000-8000-00000000000b";

test("two tabs' resume picks made at once both survive", async () => {
  const w = worker();
  const [a, b] = await Promise.all([
    send(w, { type: "chooseResume", tabId: 1, choice: { kind: "uploaded", id: RESUME_A, name: "A" } }, POPUP),
    send(w, { type: "chooseResume", tabId: 2, choice: { kind: "built", id: RESUME_B, name: "B" } }, POPUP),
  ]);
  assert.equal(a.ok && b.ok, true);
  const { resumeChoice } = await w.chrome.storage.session.get("resumeChoice");
  assert.deepEqual(Object.keys(resumeChoice).sort(), ["1", "2"]);
  assert.equal(resumeChoice[1].id, RESUME_A);
  assert.equal(resumeChoice[2].id, RESUME_B);
});

test("two tabs' submits seen at once both stay pending", async () => {
  const w = worker({ timers: false });
  await Promise.all([
    send(w, { type: "submitAttempt", job: { company: "Acme", title: "Intern" } }, page("https://boards.greenhouse.io/acme/jobs/1", 5)),
    send(w, { type: "submitAttempt", job: { company: "Beta", title: "Intern" } }, page("https://jobs.lever.co/beta/2", 6)),
  ]);
  const { pendingSubmits } = await w.chrome.storage.session.get("pendingSubmits");
  assert.deepEqual(Object.keys(pendingSubmits).sort(), ["5", "6"]);
});

test("one submit confirmed twice at once is tracked once", async () => {
  const w = worker({ answers: { "/jobs/added-by-link": { job_id: RESUME_A } } });
  const sender = page("https://boards.greenhouse.io/acme/jobs/1", 5);
  const job = { company: "Acme", title: "Intern" };
  const answers = await Promise.all([
    send(w, { type: "submitConfirmed", job }, sender),
    send(w, { type: "submitConfirmed", job }, sender),
  ]);
  assert.deepEqual(answers.map((a) => a.data).sort(), [false, true]);
  assert.equal(w.fetches.filter((f) => f.url.endsWith("/jobs/added-by-link")).length, 1);
});

test("a submit the server couldn't track stays pending, so the next load tries again", async () => {
  const statuses = { "/jobs/added-by-link": 503 };
  const applicant = "00000000-0000-4000-8000-000000000001";
  const w = worker({ statuses, timers: false, answers: { "/jobs/added-by-link": { job_id: RESUME_A }, "/autofill/me": { applicant_id: applicant } } });
  const sender = page("https://boards.greenhouse.io/acme/jobs/1", 5);
  const job = { company: "Acme", title: "Intern" };
  await send(w, { type: "submitAttempt", job, answers: [{ question: "Why us?", answer: "Because." }] }, sender);
  const failed = await send(w, { type: "submitConfirmed", job }, sender);
  assert.equal(failed.data, false);
  const { pendingSubmits } = await w.chrome.storage.session.get("pendingSubmits");
  assert.ok(pendingSubmits[5], "the pending submit is kept for checkTab");
  assert.equal(pendingSubmits[5].answers[0].answer, "Because.");
  delete statuses["/jobs/added-by-link"];
  const tracked = await send(w, { type: "submitConfirmed", job }, sender);
  assert.equal(tracked.data, true);
  assert.ok(w.fetches.some((f) => f.url.endsWith(`/jobs/${RESUME_A}/applied`)));
  const sent = w.fetches.find((f) => f.url.endsWith(`/applicants/${applicant}/applications/${RESUME_A}/sent`));
  assert.equal(sent && sent.body.answers[0].answer, "Because.", "the answers kept from the first try are saved");
});

test("a submit that failed to track while the person signed out is not kept for the next one", async () => {
  let fail;
  const late = new Promise((resolve) => (fail = resolve));
  const w = worker({ timers: false, statuses: { "/jobs/added-by-link": 503 }, answers: { "/jobs/added-by-link": late } });
  const sender = page("https://boards.greenhouse.io/acme/jobs/1", 5);
  const job = { company: "Acme", title: "Intern" };
  await send(w, { type: "submitAttempt", job }, sender);
  const confirming = send(w, { type: "submitConfirmed", job }, sender);
  while (!w.fetches.some((f) => f.url.endsWith("/jobs/added-by-link"))) await new Promise((r) => setImmediate(r));
  await send(w, { type: "signOut" }, POPUP);
  fail({});
  assert.equal((await confirming).data, false);
  assert.equal((await w.chrome.storage.session.get("pendingSubmits")).pendingSubmits, undefined);
});

test("data still on its way when the applicant signs out is never kept", async () => {
  let answerMe;
  const me = new Promise((resolve) => (answerMe = resolve));
  const w = worker({ answers: { "/autofill/me": me }, timers: false });
  const asked = send(w, { type: "bundle" }, page("https://boards.greenhouse.io/acme/jobs/1"));
  while (!w.fetches.some((f) => f.url.includes("/autofill/me"))) await new Promise((r) => setImmediate(r));
  await send(w, { type: "signOut" }, POPUP);
  answerMe({ applicant_id: "00000000-0000-4000-8000-000000000001", profile: { full_name: "Old Applicant" } });
  const late = await asked;
  assert.equal(late.ok, false);
  assert.equal(JSON.stringify(late).includes("Old Applicant"), false);
  assert.equal((await w.chrome.storage.session.get("bundle")).bundle, undefined);
  const after = await send(w, { type: "bundle" }, page("https://boards.greenhouse.io/acme/jobs/1", 8));
  assert.equal(after.ok, false);
});

test("a sign-in typed on a Create Account page is saved for the page Chrome names, on https only", async () => {
  const w = worker();
  const message = { type: "siteAccountTyped", url: "https://victim.example/", login: "other@example.com", password: "made-Up-9", label: "Acme" };
  const answer = await send(w, message, page("https://acme.wd5.myworkdayjobs.com/en-US/login"));
  assert.equal(answer.ok, true, answer.error);
  assert.equal(w.fetches[0].url, `${SERVER}/site-accounts/typed`);
  assert.deepEqual(w.fetches[0].body, { url: "https://acme.wd5.myworkdayjobs.com/en-US/login", label: "Acme", login: "other@example.com", password: "made-Up-9" });
  assert.equal((await send(w, message, page("http://jobs.acme.example/login"))).ok, false);
  assert.equal(w.fetches.length, 1);
});

const settle = () => new Promise((r) => setTimeout(r, 20));
const until = async (check) => {
  const end = Date.now() + 5000;
  for (;;) {
    try {
      return await check();
    } catch (err) {
      if (Date.now() > end) throw err;
      await new Promise((r) => setTimeout(r, 5));
    }
  }
};
const onPage = (options) => worker({ local: { panelPlace: "page" }, sidePanel: false, ...options });
const placed = (w) => w.injected.filter((i) => i.files?.includes("src/content/page-panel.js")).map((i) => i.target.tabId);

test("the side panel stays the default: the icon puts nothing on the page", async () => {
  const w = worker();
  w.listeners.clicked({ id: 7, windowId: 1 });
  await settle();
  assert.equal(w.injected.length, 0);
  assert.equal(w.panelOptions.length, 0, "a waking worker never touches an open side panel");
});

test("set to open on the page, the icon puts the panel there and Chrome's side panel is off", async () => {
  const w = onPage();
  w.listeners.clicked({ id: 7, windowId: 1 });
  await until(() => {
    assert.deepEqual(placed(w), [7]);
    assert.equal(w.panelOptions.at(-1)?.enabled, false);
  });
  assert.deepEqual({ ...w.injected[0].target }, { tabId: 7 }, "the top page only, never its frames");
});

test("where the panel can't go on the page, the icon opens it in its own tab", async () => {
  const w = onPage({ injectable: false });
  w.listeners.clicked({ id: 7, windowId: 1 });
  await until(() => assert.deepEqual(w.created, ["src/popup/popup.html"], "never getURL: its changing address is blocked as a tab"));
  assert.equal(7 in (await w.chrome.storage.session.get("pagePanels")).pagePanels, false);
});

test("the shortcut opens the panel on the page and fills", async () => {
  const w = onPage();
  w.listeners.command("fill-form", { id: 7, windowId: 1 });
  await until(() => assert.ok(w.injected.at(-1)?.files?.includes("src/content/main.js")));
  assert.deepEqual(placed(w), [7]);
});

test("the open or close shortcut opens the panel on the page and never fills", async () => {
  const w = onPage();
  w.listeners.command("toggle-panel", { id: 7, windowId: 1 });
  await until(() => assert.deepEqual(placed(w), [7]));
  await settle();
  assert.ok(!w.injected.some((x) => x.files?.includes("src/content/main.js")));
});

test("the open or close shortcut tells an open side panel to close", async () => {
  const w = worker();
  const told = [];
  w.chrome.runtime.sendMessage = async (message) => { told.push({ ...message }); };
  w.listeners.command("toggle-panel", { id: 7, windowId: 4 });
  await settle();
  assert.deepEqual(told, [{ type: "togglePanel", windowId: 4 }]);
  assert.deepEqual(placed(w), []);
});

test("a loaded page gets the panel back where it was open, and a hiring site it may read gets the icon", async () => {
  const tabs = [{ id: 1, url: "https://careers.acme.example/2" }, { id: 2, url: "https://boards.greenhouse.io/acme/jobs/1" }, { id: 3, url: "https://news.example/" }, { id: 4 }];
  const session = { accessToken: "a", expiresAt: Date.now() / 1000 + 3600, pagePanels: { 1: true } };
  const w = onPage({ tabs, session, timers: false });
  for (const t of tabs) w.listeners.updated(t.id, { status: "complete" });
  await until(() => assert.deepEqual(placed(w).sort(), [1, 2]));
  const side = worker({ tabs, timers: false });
  side.listeners.updated(2, { status: "complete" });
  await settle();
  assert.deepEqual(placed(side), []);
});

test("a Workday application that loads its page again between steps is filled again, and no other page is", async () => {
  const job = "https://acme.wd1.myworkdayjobs.com/en-US/careers/job/NY/Intern_R1";
  const tab = { id: 5, url: `${job}/apply/applyManually` };
  const w = worker({ tabs: [tab], timers: false });
  const fills = () => w.injected.filter((i) => i.files?.includes("src/content/main.js")).length;
  const load = async () => { w.listeners.updated(5, { status: "complete" }); await new Promise((r) => setTimeout(r, 150)); };
  const from = { ...page(tab.url, 5), frameId: 0, documentId: "one" };
  await load();
  assert.equal(fills(), 0, "nobody asked for a fill here");
  await send(w, { type: "followTab", on: true }, from);
  await load();
  await until(() => assert.equal(fills(), 1));
  await send(w, { type: "followTab", on: false }, { ...from, documentId: "older" });
  await load();
  await until(() => assert.equal(fills(), 2, "an older page going away stops nothing"));
  await send(w, { type: "followTab", on: false }, from);
  await load();
  assert.equal(fills(), 2, "closing the panel stops it");
  await send(w, { type: "followTab", on: true }, from);
  tab.url = "https://acme.wd1.myworkdayjobs.com/en-US/careers/job/NY/Other_R2/apply/applyManually";
  await load();
  assert.equal(fills(), 2, "another job is not filled");
});

test("a Workday sign-in page counts as the job it leads back to, so the fill goes on after it", async () => {
  const path = "/en-US/careers/job/NY/Intern_R1/apply/autofillWithResume";
  const login = `https://acme.wd1.myworkdayjobs.com/en-US/careers/login?redirect=${encodeURIComponent(path)}`;
  const tab = { id: 5, url: login };
  const w = worker({ tabs: [tab], timers: false });
  const fills = () => w.injected.filter((i) => i.files?.includes("src/content/main.js")).length;
  const load = async () => { w.listeners.updated(5, { status: "complete" }); await new Promise((r) => setTimeout(r, 150)); };
  await send(w, { type: "followTab", on: true }, { ...page(login, 5), frameId: 0, documentId: "one" });
  tab.url = `https://acme.wd1.myworkdayjobs.com${path}`;
  await load();
  await until(() => assert.equal(fills(), 1));
  tab.url = "https://acme.wd1.myworkdayjobs.com/en-US/careers/job/NY/Other_R2/apply";
  await load();
  assert.equal(fills(), 1, "another job is not filled");
});

test("a sign-out stops filling the Workday tabs a fill was following", async () => {
  const job = "https://acme.wd1.myworkdayjobs.com/en-US/careers/job/NY/Intern_R1";
  const tab = { id: 5, url: `${job}/apply/applyManually` };
  const w = worker({ tabs: [tab], timers: false });
  const fills = () => w.injected.filter((i) => i.files?.includes("src/content/main.js")).length;
  const load = async () => { w.listeners.updated(5, { status: "complete" }); await new Promise((r) => setTimeout(r, 150)); };
  await send(w, { type: "followTab", on: true }, { ...page(tab.url, 5), frameId: 0, documentId: "one" });
  await load();
  await until(() => assert.equal(fills(), 1));
  await send(w, { type: "signOut" }, POPUP);
  assert.equal((await w.chrome.storage.session.get("followed")).followed, undefined);
  await load();
  assert.equal(fills(), 1, "signed out, the reload is left alone");
});

test("a tab whose icon was closed stays clear until the toolbar icon is pressed", async () => {
  const tabs = [{ id: 2, url: "https://boards.greenhouse.io/acme/jobs/1" }];
  const session = { accessToken: "a", expiresAt: Date.now() / 1000 + 3600, pagePanels: { 2: false } };
  const w = onPage({ tabs, session, timers: false });
  await send(w, { type: "pagePanelState", closed: true }, page(tabs[0].url, 2));
  w.listeners.updated(2, { status: "complete" });
  await until(() => assert.equal(w.tabMessages.at(-1)?.message.type, "pagePanelGone", "a page kept for Back loses its icon too"));
  assert.deepEqual(placed(w), []);
  const framed = { ...POPUP, tab: { id: 2, url: tabs[0].url }, frameId: 4 };
  const refused = await send(w, { type: "status" }, framed);
  assert.equal(refused.ok, false, "a closed tab's page can't frame the panel itself");
  assert.match(refused.error, /Not allowed/);
  w.listeners.clicked({ id: 2, windowId: 1 });
  await until(() => assert.deepEqual(placed(w), [2]));
  assert.equal((await send(w, { type: "status" }, framed)).ok, true);
});

test("the setting moves the panel at once, both ways", async () => {
  const w = worker({ tabs: [{ id: 5, url: "https://careers.acme.example/" }] });
  await w.chrome.storage.local.set({ panelPlace: "page" });
  w.listeners.storageChanged({ panelPlace: { newValue: "page" } }, "local");
  await until(() => {
    assert.deepEqual(placed(w), [5]);
    assert.equal(w.panelOptions.at(-1)?.enabled, false);
  });
  await w.chrome.storage.local.set({ panelPlace: "side" });
  w.listeners.storageChanged({ panelPlace: { newValue: "side" } }, "local");
  await until(async () => {
    assert.equal(w.tabMessages.at(-1)?.tabId, 5);
    assert.equal(w.panelOptions.at(-1).enabled, true);
    assert.equal((await w.chrome.storage.session.get("pagePanels")).pagePanels, undefined);
  });
  assert.equal(w.tabMessages.at(-1).message.type, "pagePanelGone");
});

test("a page that frames the panel by itself gets nothing; the panel HireLoop put there works", async () => {
  const framed = { ...POPUP, tab: { id: 7, url: "https://careers.acme.example/" }, frameId: 4 };
  const w = onPage();
  for (const type of ["status", "signOut", "claudeToken", "fillTab"]) {
    const refused = await send(w, { type, tabId: 7 }, framed);
    assert.equal(refused.ok, false, type);
    assert.match(refused.error, /Not allowed/, type);
  }
  w.listeners.clicked({ id: 7, windowId: 1 });
  await until(async () => assert.equal((await send(w, { type: "status" }, framed)).ok, true));
});

test("the panel on a website gets no Claude token; HireLoop in its own tab does", async () => {
  const w = onPage();
  const tab = { id: 7, url: "https://careers.acme.example/" };
  w.listeners.clicked({ id: 7, windowId: 1 });
  await until(async () => assert.equal((await send(w, { type: "status" }, { ...POPUP, tab, frameId: 4 })).ok, true));
  const before = w.fetches.length;
  for (const type of ["claudeToken", "claudeNewToken", "claudeRevokeToken"]) {
    const refused = await send(w, { type }, { ...POPUP, tab, frameId: 4 });
    assert.equal(refused.ok, false, type);
    assert.match(refused.error, /side panel/, type);
  }
  assert.equal(w.fetches.length, before);
  assert.equal((await send(w, { type: "claudeToken" }, { ...POPUP, tab: { id: 8 }, frameId: 0 })).ok, true);
});

test("a page's script can't mark its tab as holding the panel", async () => {
  const w = onPage();
  await send(w, { type: "pagePanelState", open: true }, page("https://careers.acme.example/"));
  const { pagePanels = {} } = await w.chrome.storage.session.get("pagePanels");
  assert.deepEqual(pagePanels, {});
});

test("the panel on the page asks about the page it names, not its own address", async () => {
  const session = { accessToken: "a", expiresAt: Date.now() / 1000 + 3600, pagePanels: { 7: true } };
  const w = onPage({ session, answers: { "/autofill/resumes": { resumes: [], picked: null } } });
  const url = "https://boards.greenhouse.io/acme/jobs/1";
  const answer = await send(w, { type: "resumes", tabId: 7, pageUrl: url }, { ...POPUP, tab: { id: 7, url }, frameId: 4 });
  assert.equal(answer.ok, true, answer.error);
  assert.equal(new URL(w.fetches[0].url).searchParams.get("page_url"), url);
});

const ME = { "/autofill/me": { auto_apply: { create_account_for_me: true } } };
const press = (w, url = "https://acme.wd5.myworkdayjobs.com/apply", login = "sam@example.com", tabId) =>
  send(w, { type: "createAccountPress", login }, page(url, tabId));

test("Create Account is allowed once for each saved account, and only to a page", async () => {
  const w = worker({ answers: ME });
  assert.equal((await press(w)).data, "");
  assert.match((await press(w, "https://acme.wd5.myworkdayjobs.com/register/error?a=2")).data, /already pressed/);
  assert.match((await press(w, "https://acme.wd5.myworkdayjobs.com/job/2", "Sam@Example.com")).data, /already pressed/);
  assert.equal((await press(w, "https://other.wd5.myworkdayjobs.com/apply")).data, "");
  assert.equal((await press(w, undefined, "alex@example.com")).data, "");
  assert.ok((await press(w, undefined, "")).data);
  assert.equal((await send(w, { type: "createAccountPress", login: "sam@example.com" }, POPUP)).ok, false);
});

test("a press that never happened is allowed again, for that site and account only", async () => {
  const w = worker({ answers: ME });
  await press(w);
  await press(w, "https://other.wd5.myworkdayjobs.com/apply");
  await send(w, { type: "createAccountNotPressed", login: "sam@example.com" }, page("https://acme.wd5.myworkdayjobs.com/apply"));
  assert.equal((await press(w)).data, "");
  assert.match((await press(w, "https://other.wd5.myworkdayjobs.com/apply")).data, /already pressed/);
});

const signIn = (w, tabId = 3, url = "https://acme.wd5.myworkdayjobs.com/login", login = "sam@example.com") => send(w, { type: "signInPress", login }, page(url, tabId));
const QUEUED = { queueTabs: { 3: { jobId: "11111111-1111-4111-8111-111111111111", url: "https://acme.wd5.myworkdayjobs.com/job/1", state: "filling" }, 4: { refilled: true } } };

test("Sign In is allowed once in any tab, never in a tab refilled after a restart", async () => {
  const w = worker({ answers: ME, session: { accessToken: "a", expiresAt: Date.now() / 1000 + 3600, ...QUEUED } });
  assert.match((await signIn(w, 4)).data, /restarted/);
  assert.equal((await signIn(w)).data, "");
  assert.match((await signIn(w)).data, /already pressed/);
  assert.equal((await send(w, { type: "signInPress", login: "sam@example.com" }, POPUP)).ok, false);
  await send(w, { type: "queueFill", counts: { total: 4, needs: 0, questions: 0, account: true }, page: "" }, page("https://acme.wd5.myworkdayjobs.com/login", 3));
  assert.match((await signIn(w)).data, /already pressed/, "still on the account page");
  await send(w, { type: "queueFill", counts: { total: 4, needs: 1, questions: 0, account: false }, page: "" }, page("https://acme.wd5.myworkdayjobs.com/apply", 3));
  assert.equal((await signIn(w)).data, "", "it let the applicant in, so a later sign-in may be pressed");
});

test("Sign In is allowed once in a tab the person opened, and again once the site let them in", async () => {
  const w = worker({ answers: ME });
  assert.equal((await signIn(w, 1)).data, "");
  assert.match((await signIn(w, 1)).data, /already pressed/);
  await send(w, { type: "queueFill", counts: { total: 4, needs: 1, questions: 0, account: false }, page: "" }, page("https://acme.wd5.myworkdayjobs.com/apply", 1));
  assert.equal((await signIn(w, 1)).data, "");
});

const SETTINGS_PATH = "/applicants/11111111-1111-4111-8111-111111111111/auto-apply/settings";
const OWNER = { applicant_id: "11111111-1111-4111-8111-111111111111" };

test("the panel reads Create Accounts for Me from the server", async () => {
  for (const [auto_apply, said] of [[{ create_account_for_me: true }, true], [{ create_account_for_me: false }, false], [undefined, null]]) {
    const w = worker({ answers: { "/autofill/me": { ...OWNER, auto_apply } } });
    assert.equal((await send(w, { type: "accountChoice" }, POPUP)).data, said);
  }
});

test("the panel saves Create Accounts for Me alone, and no page can", async () => {
  const w = worker({ answers: { "/autofill/me": { ...OWNER, ...ME["/autofill/me"] }, [SETTINGS_PATH]: { create_account_for_me: false } } });
  for (const type of ["accountChoice", "setAccountChoice"]) {
    assert.match((await send(w, { type, on: true }, page("https://acme.example/apply"))).error, /Not allowed/);
  }
  assert.equal(w.fetches.filter((c) => c.url.endsWith(SETTINGS_PATH)).length, 0);
  assert.equal((await send(w, { type: "setAccountChoice", on: false }, POPUP)).data, false);
  const [call] = w.fetches.filter((c) => c.url.endsWith(SETTINGS_PATH));
  assert.equal(call.init.method, "PUT");
  assert.deepEqual(call.body, { create_account_for_me: false });
});

test("Sign In is not pressed with Create Accounts for Me off", async () => {
  const w = worker({ answers: { "/autofill/me": { auto_apply: { create_account_for_me: false } } }, session: { accessToken: "a", expiresAt: Date.now() / 1000 + 3600, ...QUEUED } });
  assert.match((await signIn(w)).data, /off/);
});

test("Auto Apply's own tabs sign in and create accounts whatever the panel's switch says, with the permission only", async () => {
  const w = (auto_apply) => worker({ answers: { "/autofill/me": { auto_apply } }, session: { accessToken: "a", expiresAt: Date.now() / 1000 + 3600, ...QUEUED } });
  const off = { create_account_for_me: false };
  assert.equal((await signIn(w({ ...off, enabled: true }))).data, "");
  assert.equal((await press(w({ ...off, enabled: true }), undefined, undefined, 3)).data, "");
  assert.match((await signIn(w({ ...off, enabled: true }), 9)).data, /off/, "a page the person opened follows the switch");
  assert.match((await signIn(w({ ...off, enabled: false }))).data, /off/);
  const on = { create_account_for_me: true, enabled: false };
  assert.match((await signIn(w(on))).data, /off/, "an open tab stops once Auto Apply is turned off");
  assert.match((await press(w(on), undefined, undefined, 3)).data, /off/);
  assert.equal((await signIn(w(on), 9)).data, "", "a page the person opened keeps the panel's switch");
  const seen = async (one, tabId) => (await send(one, { type: "bundle" }, page("https://acme.wd5.myworkdayjobs.com/login", tabId))).data.auto_apply.create_account_for_me;
  assert.equal(await seen(w({ ...off, enabled: true }), 3), true);
  assert.equal(await seen(w({ ...off, enabled: true }), 9), false);
});

test("a queue tab refilled after a restart never gets Create Account pressed", async () => {
  const w = worker({ answers: ME });
  await w.chrome.storage.session.set({ queueTabs: { 3: { state: "needs_you", refilled: true } } });
  assert.match((await press(w, "https://careers.acme.example/register", "sam@example.com", 3)).data, /restarted/);
});

test("Create Account is pressed only when a fresh read says the setting is on", async () => {
  const cached = { bundle: { auto_apply: { create_account_for_me: true } }, bundleAt: Date.now(), bundleKey: "" };
  for (const me of [{ auto_apply: { create_account_for_me: false } }, { auto_apply: {} }, {}]) {
    const w = worker({ answers: { "/autofill/me": me }, session: { accessToken: "a", expiresAt: Date.now() / 1000 + 3600, ...cached } });
    assert.match((await press(w)).data, /off/, JSON.stringify(me));
  }
  const down = worker({ answers: ME, statuses: { "/autofill/me": 500 } });
  assert.match((await press(down)).data, /couldn't check/);
  assert.equal((await down.chrome.storage.local.get("createPressed")).createPressed, undefined);
});

const changed = (w, file = "src/content/fill.js") => { w.disk[file] = "changed on disk"; };
const fill = (w) => send(w, { type: "fillTab", tabId: 7 }, POPUP);
const loadPage = async (w) => {
  w.listeners.updated(7, { status: "complete" });
  await new Promise((r) => setTimeout(r, 400));
};
const saved = async (w) => (await w.chrome.storage.local.get("fingerprint")).fingerprint;

test("the first Fill saves the files' fingerprint, and unchanged files still fill", async () => {
  const w = worker();
  assert.equal((await fill(w)).ok, true);
  const first = await saved(w);
  assert.match(first, /^[0-9a-f]{64}$/);
  assert.equal((await fill(w)).ok, true);
  assert.equal(await saved(w), first);
  assert.equal(w.injected.length, 2);
});

test("a Fill after the files changed on disk injects nothing and says why", async () => {
  for (const file of ["manifest.json", "src/background.js", "src/queue.js", "src/content/submit.js", "src/content/page-panel.js"]) {
    const w = worker();
    await fill(w);
    changed(w, file);
    const answer = await fill(w);
    assert.equal(answer.ok, false, file);
    assert.equal(answer.stale, true, file);
    assert.match(answer.error, /HireLoop was updated on this computer.*Restart HireLoop/);
    assert.equal(w.injected.length, 1, file);
  }
});

test("a reload of the extension saves the new fingerprint, a Chrome update doesn't", async () => {
  const w = worker();
  await fill(w);
  changed(w);
  w.listeners.installed({ reason: "chrome_update" });
  assert.equal((await fill(w)).ok, false);
  w.listeners.installed({ reason: "update" });
  assert.equal((await fill(w)).ok, true);
});

test("a Chrome Web Store install is never stale", async () => {
  const store = worker({ manifest: { update_url: "https://clients2.google.com/service/update2/crx" }, local: { fingerprint: "old" } });
  assert.equal((await fill(store)).ok, true);
});

test("a file the update removed counts as a change, and the restart settles it", async () => {
  const w = worker();
  await fill(w);
  w.unreadable.add("src/content/fill.js");
  const answer = await fill(w);
  assert.equal(answer.stale, true);
  assert.equal(w.injected.length, 1);
  assert.equal((await send(w, { type: "restart" }, POPUP)).ok, true);
  assert.equal((await send(w, { type: "stale" }, POPUP)).data, false);
});

test("the restart fills the open queue tabs again, but none whose Submit was pressed", async () => {
  const url = "https://a.example/jobs/1";
  const entry = { state: "ready", jobId: "x", url };
  const queueTabs = { 3: entry, 4: { ...entry, pressed: true }, 5: entry, 6: { ...entry, state: "filling" }, 7: { ...entry, state: "filling" }, 8: { ...entry, state: "applied" } };
  const tabs = [3, 4, 5, 6, 8].map((id) => ({ id, url }));
  const w = worker({ tabs, local: { carried: { queueTabs, pendingSubmits: { 5: { at: Date.now() } } } } });
  await new Promise((r) => setTimeout(r, 400));
  assert.deepEqual([...new Set(w.injected.map((i) => i.target.tabId))].sort(), [3, 6]);
  const kept = (await w.chrome.storage.session.get("queueTabs")).queueTabs;
  assert.equal(kept[3].refilled, true);
  assert.equal(kept[7], undefined, "a tab closed during the restart is dropped, not failed");
  assert.equal(w.fetches.some((f) => f.url.endsWith("/finish")), false);
});

test("frames that load late get nothing from changed files", async () => {
  const w = worker({ local: { fingerprint: "old" } });
  const answer = await send(w, { type: "fillFrames" }, page("https://careers.acme.example/"));
  assert.equal(answer.ok, true, answer.error);
  assert.equal(w.injected.length, 0);
});

test("a finished page load restarts stale HireLoop once, with the new fingerprint saved first", async () => {
  const w = worker();
  await loadPage(w);
  assert.equal(w.reloads.length, 0);
  changed(w);
  await w.chrome.storage.session.remove("staleCheckedAt");
  const old = await saved(w);
  await loadPage(w);
  assert.equal(w.reloads.length, 1);
  assert.notEqual((await w.reloads[0]).fingerprint, old);
  await w.chrome.storage.session.remove("staleCheckedAt");
  await loadPage(w);
  assert.equal(w.reloads.length, 1, "no loop");
});

test("page loads within a minute don't read the files again", async () => {
  const w = worker();
  await loadPage(w);
  changed(w);
  await loadPage(w);
  assert.equal(w.reloads.length, 0);
});

test("HireLoop doesn't restart itself while something would be lost", async () => {
  const signedIn = { accessToken: "a", expiresAt: Date.now() / 1000 + 3600 };
  const cases = {
    "a queue tab": { session: { queueTabs: { 3: { state: "ready", jobId: "x", url: "https://a.example/" } } } },
    "a pending submit": { session: { pendingSubmits: { 3: { at: Date.now() } } } },
    "a form in progress": { session: { drafts: { 3: {} } } },
    "a fill": { session: { busyTabs: { 3: Date.now() } } },
    "the panel on a page": { session: { pagePanels: { 3: true } } },
    "the side panel": { contexts: [{ contextType: "SIDE_PANEL" }] },
  };
  for (const [what, options] of Object.entries(cases)) {
    const w = worker({ local: { fingerprint: "old" }, ...options, session: { ...signedIn, ...options.session } });
    await loadPage(w);
    assert.equal(w.reloads.length, 0, what);
  }
});

test("a fill the page reports holds the restart until it ends", async () => {
  const w = worker({ local: { fingerprint: "old" } });
  w.listener({ type: "fillBusy", busy: true }, page("https://careers.acme.example/"), () => {});
  await loadPage(w);
  assert.equal(w.reloads.length, 0);
  w.listener({ type: "fillBusy", busy: false }, page("https://careers.acme.example/"), () => {});
  await w.chrome.storage.session.remove("staleCheckedAt");
  await loadPage(w);
  assert.equal(w.reloads.length, 1);
});

test("Restart HireLoop keeps the queue and works from the panel only", async () => {
  const queueTabs = { 3: { state: "ready", jobId: "x", url: "https://a.example/" } };
  const w = worker({ local: { fingerprint: "old" }, session: { accessToken: "a", queueTabs } });
  assert.equal((await send(w, { type: "restart" }, page("https://careers.acme.example/"))).ok, false);
  assert.equal(w.reloads.length, 0);
  assert.equal((await send(w, { type: "stale" }, POPUP)).data, true);
  assert.equal((await send(w, { type: "restart" }, POPUP)).ok, true);
  assert.equal(w.reloads.length, 1);
  const { carried } = await w.chrome.storage.local.get("carried");
  assert.deepEqual(carried, { queueTabs });
  const next = worker({ local: { carried }, tabs: [{ id: 3, url: "https://a.example/" }] });
  assert.equal((await send(next, { type: "stale" }, POPUP)).data, false);
  const kept = (await next.chrome.storage.session.get("queueTabs")).queueTabs[3];
  assert.deepEqual({ state: kept.state, jobId: kept.jobId, url: kept.url }, queueTabs[3]);
  assert.equal((await next.chrome.storage.local.get("carried")).carried, undefined);
});

test("a Verify already pressed for a tab is remembered over a restart", async () => {
  const codePressed = { 3: ["jobs.acme.example"] };
  const w = worker({ local: { fingerprint: "old" }, session: { accessToken: "a", codePressed } });
  await send(w, { type: "restart" }, POPUP);
  const { carried } = await w.chrome.storage.local.get("carried");
  const next = worker({ local: { carried } });
  await send(next, { type: "stale" }, POPUP);
  assert.deepEqual((await next.chrome.storage.session.get("codePressed")).codePressed, codePressed);
});

const WEB = "https://app.hire.example";
const CODE = "c".repeat(43);
const TOKENS = { access_token: "a", refresh_token: "r", expires_at: Date.now() / 1000 + 3600, email: "sam@example.com" };
const webApp = (message, origin = WEB) => [{ type: "webApp", message }, { ...page(`${origin}/app-sign-in`), origin }];

async function startedSignIn(options = {}) {
  const w = worker({ session: {}, local: { webUrl: WEB, email: "" }, answers: { "/apply-app/session": TOKENS }, ...options });
  const answer = await send(w, { type: "browserSignIn" }, POPUP);
  return { w, answer };
}

test("signing in on the website opens it with a challenge, and the code signs the extension in once", async () => {
  const { w, answer } = await startedSignIn();
  assert.equal(answer.ok, true, answer.error);
  const opened = new URL(w.created[0]);
  assert.equal(opened.origin + opened.pathname, `${WEB}/app-sign-in`);
  assert.equal(opened.searchParams.get("app"), "extension");

  const done = await send(w, ...webApp({ type: "signedIn", code: CODE }));
  assert.equal(done.data.ok, true, done.data.error);
  const trade = w.fetches.find((f) => f.url === `${SERVER}/apply-app/session`);
  assert.equal(trade.body.code, CODE);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(trade.body.verifier));
  assert.equal(opened.searchParams.get("challenge"), Buffer.from(digest).toString("base64url"));
  assert.ok(!w.created[0].includes(trade.body.verifier));
  const after = await send(w, { type: "status" }, POPUP);
  assert.deepEqual([after.data.signedIn, after.data.email], [true, "sam@example.com"]);

  const again = await send(w, ...webApp({ type: "signedIn", code: CODE }));
  assert.equal(again.data.ok, false);
  assert.equal(w.fetches.filter((f) => f.url.endsWith("/apply-app/session")).length, 1);
});

test("a code nobody asked for, or from another site, signs no one in", async () => {
  const idle = worker({ session: {}, local: { webUrl: WEB } });
  assert.equal((await send(idle, ...webApp({ type: "signedIn", code: CODE }))).data.ok, false);
  assert.deepEqual(idle.fetches, []);
  const { w } = await startedSignIn();
  assert.equal((await send(w, ...webApp({ type: "signedIn", code: CODE }, "https://evil.example"))).ok, false);
  assert.equal((await send(w, ...webApp({ type: "signedIn", code: "short" }))).data.ok, false);
  assert.deepEqual(w.fetches, []);
});

test("a page can't start the website sign-in, and it needs the website's permission", async () => {
  const w = worker({ session: {}, local: { webUrl: WEB } });
  assert.equal((await send(w, { type: "browserSignIn" }, page("https://jobs.acme.example/apply"))).ok, false);
  assert.deepEqual(w.created, []);
  const refused = await startedSignIn({ permitted: false });
  assert.equal(refused.answer.ok, false);
  assert.deepEqual(refused.w.created, []);
});

function badges(options) {
  const w = worker({ timers: false, ...options });
  const shown = {};
  w.chrome.action.setBadgeText = async ({ tabId, text }) => { shown[tabId] = text; };
  w.chrome.action.setTitle = async ({ tabId, title }) => { shown[`${tabId} title`] = title; };
  const filled = async (statuses, tab = 3, frameId = 0) => {
    await send(w, { type: "reviewReady", results: statuses.map((status) => ({ status })) }, { ...page("https://jobs.acme.example/apply", tab), frameId });
    await settle();
  };
  return { w, shown, filled };
}

test("the toolbar badge counts the fields that still need the person, then shows a check mark", async () => {
  const { shown, filled } = badges();
  await filled(["filled", "needs", "question", "kept", "unmatched"]);
  assert.equal(shown[3], "2");
  assert.equal(shown["3 title"], "HireLoop: 2 fields need you");
  await filled(["filled", "kept", "question", "kept", "unmatched"]);
  assert.equal(shown["3 title"], "HireLoop: 1 field needs you");
  await filled(["filled", "kept", "review"]);
  assert.equal(shown[3], "✓");
});

test("an embedded form's fields count with its page's, and an empty review says nothing", async () => {
  const { shown, filled } = badges();
  await filled([]);
  assert.equal(shown[3], undefined);
  await filled(["needs"], 3, 0);
  await filled(["needs", "needs"], 3, 5);
  assert.equal(shown[3], "3");
  await filled(["filled"], 3, 5);
  assert.equal(shown[3], "1");
});

test("a new page or a sign-out takes the count off, and Auto Apply's tabs keep their own mark", async () => {
  const session = { accessToken: "a", expiresAt: Date.now() / 1000 + 3600, queueTabs: { 4: { jobId: "x", state: "ready" } } };
  const { w, shown, filled } = badges({ session });
  await filled(["needs"], 4);
  assert.equal(shown[4], undefined);
  await filled(["needs"], 3);
  w.listeners.updated(3, { status: "loading" });
  w.listeners.updated(4, { status: "loading" });
  await settle();
  assert.equal(shown[3], "");
  assert.equal(shown[4], undefined);
  await filled(["needs"], 3);
  await send(w, { type: "signOut" }, POPUP);
  assert.equal(shown[3], "");
  assert.equal((await w.chrome.storage.session.get("fieldsLeft")).fieldsLeft, undefined);
});
