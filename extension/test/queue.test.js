"use strict";

// Auto Apply's queue in the browser (src/queue.js): opening queued jobs in
// tabs, marking each Ready or Needs you, telling the server about submits
// and failures, and remembering tabs the applicant closed. Driven with a
// fake Chrome and a fake server.
const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { create, fillState, formUrl, MAX_TABS } = require("../src/queue.js");
const { confirmedUrl } = require("../src/content/submitted.js");
const { worker, sampleData } = require("./helpers.js");

const APPLICANT = "00000000-0000-4000-8000-000000000001";
const job = (n) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`;

/** A fake world: the server's queue, Chrome's tabs, and every call made. */
function world({ queued = 3, signedIn = true, permitted = () => true, inject = async () => {}, onCreate = () => {}, status = "loading" } = {}) {
  const calls = [];
  const queue = Array.from({ length: queued }, (_, i) => ({
    job: { id: job(i + 1), title: `Role ${i + 1}`, company: `Co ${i + 1}`, apply_url: `https://boards.example.test/jobs/${i + 1}` },
    stage: "queued",
  }));
  const kept = {};
  const store = {};
  const tabs = new Map();
  let nextTab = 100;
  const badges = [];
  const deps = {
    api: async (path, options = {}) => {
      calls.push({ path, method: options.method || "GET", body: options.body });
      const url = new URL(path, "http://api.test");
      if (url.pathname.endsWith("/applications/next")) {
        const skip = url.searchParams.getAll("skip");
        const only = url.searchParams.getAll("only");
        return queue.find((a) => a.stage === "queued" && !skip.includes(a.job.id) && (!only.length || only.includes(a.job.id))) || null;
      }
      const m = /\/applications\/([^/]+)\/(fill|finish)$/.exec(url.pathname);
      if (m) {
        const a = queue.find((x) => x.job.id === m[1]);
        if (m[2] === "finish") a.stage = { submitted: "applied", failed: "failed", closed: "skipped" }[options.body.outcome];
        return { job_id: m[1], stage: a.stage };
      }
      throw new Error(`unexpected ${path}`);
    },
    applicantId: async () => APPLICANT,
    signedIn: async () => signedIn,
    permitted: async (url) => permitted(url),
    inject,
    tabs: {
      create: async ({ url, active, windowId }) => {
        const tab = { id: nextTab++, url, active, windowId, status };
        tabs.set(tab.id, tab);
        await onCreate(tab.id);
        return tab;
      },
      get: async (id) => {
        if (!tabs.has(id)) throw new Error("No tab");
        return tabs.get(id);
      },
      update: async (id, props) => {
        if (!tabs.has(id)) throw new Error("No tab");
        return Object.assign(tabs.get(id), props, { windowId: 7 });
      },
      remove: async (id) => tabs.delete(id),
    },
    windows: { update: async () => ({}) },
    kept: { get: async (k) => kept[k], set: async (v) => Object.assign(kept, v) },
    store: { get: async (k) => store[k], set: async (v) => Object.assign(store, v) },
    badge: (tabId, text, title) => badges.push({ tabId, text, title }),
  };
  const groups = [];
  deps.tabs.group = async ({ tabIds, groupId, createProperties }) => {
    const id = groupId ?? groups.push({ windowId: createProperties.windowId }) - 1;
    for (const t of tabIds) tabs.get(t).groupId = id;
    return id;
  };
  deps.tabGroups = { update: async (id, props) => Object.assign(groups[id], props) };
  return { q: create(deps), calls, queue, tabs, badges, deps, groups };
}

test("the queue's tabs share one group named HireLoop, and later ones join it", async () => {
  const w = world({ queued: 2 });
  await w.q.open({ jobIds: [job(1)], windowId: 7 });
  await w.q.open({ windowId: 7 });
  assert.deepEqual(w.groups, [{ windowId: 7, title: "HireLoop", color: "purple" }]);
  assert.deepEqual([...w.tabs.values()].map((t) => t.groupId), [0, 0]);
});

test("another window's queue tabs get a group of their own", async () => {
  const w = world({ queued: 2 });
  await w.q.open({ jobIds: [job(1)], windowId: 7 });
  await w.q.open({ windowId: 8 });
  assert.deepEqual(w.groups.map((g) => g.windowId), [7, 8]);
});

test("a browser that can't group tabs still opens the queue", async () => {
  const w = world({ queued: 2 });
  w.deps.tabs.group = async () => { throw new Error("Tabs can't be grouped here"); };
  assert.equal((await w.q.open({ windowId: 7 })).jobIds.length, 2);
});

test("fillState: needs you while anything it needs is empty, else ready; nothing for a page with no form", () => {
  assert.equal(fillState({ total: 12, needs: 0, questions: 0, account: false }), "ready");
  assert.equal(fillState({ total: 12, needs: 1, questions: 0 }), "needs_you");
  assert.equal(fillState({ total: 12, needs: 0, questions: 2 }), "needs_you");
  assert.equal(fillState({ total: 3, needs: 0, questions: 0, account: true }), "needs_you");
  assert.equal(fillState({ total: 0, needs: 0, questions: 0 }), null);
  assert.equal(fillState(null), null);
});

test("formUrl: the employer's form first, http(s) only, no user name in it", () => {
  assert.equal(formUrl({ job: { apply_url: "https://www.linkedin.com/jobs/1", form_url: "https://jobs.lever.co/acme/1/apply" } }), "https://jobs.lever.co/acme/1/apply");
  assert.equal(formUrl({ job: { apply_url: "https://boards.greenhouse.io/acme/jobs/1" } }), "https://boards.greenhouse.io/acme/jobs/1");
  assert.equal(formUrl({ job: { apply_url: "javascript:alert(1)" } }), null);
  assert.equal(formUrl({ job: { apply_url: "https://me:pw@evil.test/" } }), null);
  assert.equal(formUrl({ job: { apply_url: "not a url" } }), null);
});

test("formUrl: a TikTok posting opens on its application", () => {
  const at = (apply_url) => formUrl({ job: { apply_url } });
  assert.equal(at("https://lifeattiktok.com/search/7669945763074164997"), "https://lifeattiktok.com/resume/7669945763074164997/apply");
  assert.equal(at("https://lifeattiktok.com/search/7669945763074164997?spread=X1"), "https://lifeattiktok.com/resume/7669945763074164997/apply?spread=X1");
  assert.equal(at("https://lifeattiktok.com/resume/7669945763074164997/apply"), "https://lifeattiktok.com/resume/7669945763074164997/apply");
  assert.equal(at("https://lifeattiktok.com/search"), "https://lifeattiktok.com/search");
});

test("formUrl: a Workday posting opens on its application, whatever its address looks like", () => {
  const open = (apply_url) => formUrl({ job: { apply_url } });
  const job = "https://acme.wd5.myworkdayjobs.com/en-US/careers/job/Austin-TX/Data-Analyst-I---Entry-Level_JR105872-1";
  assert.equal(open(job), `${job}/apply/applyManually`);
  assert.equal(open(`${job}/?source=LinkedIn`), `${job}/apply/applyManually?source=LinkedIn`);
  assert.equal(open(`${job}/apply`), `${job}/apply/applyManually`);
  assert.equal(open("https://acme.wd1.myworkdayjobs.com/careers/job/Analyst_R1"), "https://acme.wd1.myworkdayjobs.com/careers/job/Analyst_R1/apply/applyManually");
  assert.equal(open("https://wd5.myworkdaysite.com/recruiting/acme/careers/job/Austin/Analyst_R1"), "https://wd5.myworkdaysite.com/recruiting/acme/careers/job/Austin/Analyst_R1/apply/applyManually");
  for (const other of [`${job}/apply/applyManually`, `${job}/apply/useMyLastApplication`, "https://acme.wd5.myworkdayjobs.com/careers"]) assert.equal(open(other), other);
});

test("formUrl: a posting whose form is one page further opens on the form", () => {
  const open = (apply_url) => formUrl({ job: { apply_url } });
  const oracle = "https://eczy.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/job/45246";
  assert.equal(open(oracle), `${oracle}/apply/email`);
  assert.equal(open(`${oracle}/apply/email`), `${oracle}/apply/email`);
  assert.equal(open("https://careers-usu.icims.com/jobs/10910/program-coordinator/job?mobile=false"), "https://careers-usu.icims.com/jobs/10910/program-coordinator/login?mobile=false");
  const id = "9f4c8aa1-4956-468f-9e3a-519a7941c459";
  assert.equal(open(`https://jobs.lever.co/acme/${id}`), `https://jobs.lever.co/acme/${id}/apply`);
  assert.equal(open(`https://jobs.eu.lever.co/acme/${id}/?lever-source=x`), `https://jobs.eu.lever.co/acme/${id}/apply?lever-source=x`);
  assert.equal(open(`https://jobs.lever.co/acme/${id}/apply`), `https://jobs.lever.co/acme/${id}/apply`);
  assert.equal(open(`https://jobs.ashbyhq.com/acme/${id}`), `https://jobs.ashbyhq.com/acme/${id}/application`);
  assert.equal(open(`https://ats.rippling.com/acme/jobs/${id}`), `https://ats.rippling.com/acme/jobs/${id}/apply`);
  assert.equal(open(`https://ats.rippling.com/en-GB/acme/jobs/${id}`), `https://ats.rippling.com/en-GB/acme/jobs/${id}/apply`);
  assert.equal(open("https://apply.workable.com/j/207F2F6631"), "https://apply.workable.com/j/207F2F6631/apply/");
  assert.equal(open("https://apply.workable.com/acme/j/207F2F6631/"), "https://apply.workable.com/acme/j/207F2F6631/apply/");
  assert.equal(open("https://jobs.lever.co/acme"), "https://jobs.lever.co/acme");
  assert.equal(open(`https://jobs.lever.co.evil.test/acme/${id}`), `https://jobs.lever.co.evil.test/acme/${id}`);
});

test("run/open opens the queue's jobs in background tabs, oldest first, at most five", async () => {
  const w = world({ queued: 7 });
  const r = await w.q.open({ windowId: 3 });
  assert.equal(r.opened, true);
  assert.equal(r.fill, "started");
  assert.deepEqual(r.jobIds, [1, 2, 3, 4, 5].map(job));
  assert.equal(r.jobId, job(1));
  assert.equal(r.url, "https://boards.example.test/jobs/1");
  assert.equal(w.tabs.size, MAX_TABS);
  for (const tab of w.tabs.values()) {
    assert.equal(tab.active, false);
    assert.equal(tab.windowId, 3);
  }
  // Each ask skips the jobs already open.
  const asks = w.calls.filter((c) => c.path.includes("/next"));
  assert.equal(asks.length, 5);
  assert.match(asks[4].path, /skip=.*0101.*skip=.*0104/);
  const status = await w.q.status();
  assert.deepEqual(status.jobs.map((j) => j.state), Array(5).fill("filling"));
  assert.deepEqual(status.closed, []);
});

test("run/open again with every tab busy keeps them and opens nothing", async () => {
  const w = world({ queued: 7 });
  await w.q.open({});
  const before = w.calls.length;
  const r = await w.q.open({});
  assert.equal(r.opened, true);
  assert.equal(r.fill, "kept");
  assert.equal(w.calls.length, before);
  assert.equal(w.tabs.size, 5);
});

test("pressing Auto Apply after changing Submit for me fills the open tabs again, once", async () => {
  const filled = [];
  const w = world({ queued: 3, status: "complete", inject: async (id) => { filled.push(id); } });
  let mode = "complete";
  w.deps.submitMode = async () => mode;
  await w.q.open({});
  const settle = () => new Promise((r) => setTimeout(r, 5));
  await settle();
  const [a, b, c] = [...w.tabs.keys()];
  const at = (id) => w.tabs.get(id).url;
  await w.q.filled(a, { total: 9, needs: 0, questions: 0, waits: "submit_answers" }, 0, at(a));
  await w.q.filled(b, { total: 9, needs: 1, questions: 0 }, 0, at(b));
  const all = await w.deps.store.get("queueTabs");
  all[c].pressed = true;
  await w.deps.store.set({ queueTabs: all });
  filled.length = 0;
  await w.q.open({});
  await settle();
  assert.deepEqual(filled, [], "nothing changed");
  mode = "all";
  await w.q.open({});
  await settle();
  assert.deepEqual(filled, [a, b], "a tab already submitted is left alone");
  await w.q.open({});
  await settle();
  assert.equal(filled.length, 2);
  mode = null;
  await w.q.open({});
  await settle();
  assert.equal(filled.length, 2, "a setting that can't be read fills nothing again");
});

test("picking an open job fills that tab again, and no other", async () => {
  const filled = [];
  const w = world({ queued: 2, status: "complete", inject: async (id) => { filled.push(id); } });
  await w.q.open({});
  await new Promise((r) => setTimeout(r, 5));
  filled.length = 0;
  assert.equal((await w.q.open({ jobIds: [job(2)] })).opened, true);
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(filled, [[...w.tabs.keys()][1]]);
});

test("a Ready tab says why its Submit is left to the person, and a later empty page keeps it Ready", async () => {
  const w = world({ queued: 1 });
  await w.q.open({});
  const [tab] = w.tabs.keys();
  assert.equal(await w.q.filled(tab, { total: 9, needs: 0, questions: 0, waits: "submit_captcha" }), "ready");
  assert.deepEqual((await w.q.status()).jobs, [{ jobId: job(1), state: "ready", reason: "submit_captcha" }]);
  assert.match(w.badges.at(-1).title, /CAPTCHA.*press Submit yourself/);
  assert.equal(await w.q.filled(tab, { total: 0, needs: 0, questions: 0 }), "ready");
  assert.equal(await w.q.filled(tab, { total: 9, needs: 0, questions: 0 }), "ready");
  assert.equal((await w.q.status()).jobs[0].reason, undefined);
});

test("a filled step with more steps after it is not ready: it asks for Next", async () => {
  const w = world({ queued: 1 });
  await w.q.open({});
  const [tab] = w.tabs.keys();
  assert.equal(await w.q.filled(tab, { total: 9, needs: 0, questions: 0, more: true }), "needs_you");
  assert.deepEqual((await w.q.status()).jobs, [{ jobId: job(1), state: "needs_you", reason: "press_next" }]);
  assert.equal(await w.q.filled(tab, { total: 4, needs: 0, questions: 0, more: false }), "ready");
});

test("the worker passes on only the reasons it knows", async () => {
  const send = worker(serverFake([]));
  for (const [waits, reason] of [["submit_captcha", "submit_captcha"], ["<b>x</b>", undefined]]) {
    send.store.session.queueTabs = { 7: { jobId: job(1), url: "https://jobs.example.test/apply", state: "filling" } };
    await send({ type: "queueFill", counts: { total: 3, needs: 0, questions: 0, waits } }, 7);
    assert.equal(send.store.session.queueTabs[7].reason, reason);
  }
});

test("two quick run/open calls never open one job twice", async () => {
  const w = world({ queued: 2 });
  await Promise.all([w.q.open({}), w.q.open({})]);
  assert.equal(w.tabs.size, 2);
  assert.deepEqual([...w.tabs.values()].map((t) => t.url).sort(), ["https://boards.example.test/jobs/1", "https://boards.example.test/jobs/2"]);
});

test("picked jobs open alone", async () => {
  const w = world({ queued: 5 });
  const r = await w.q.open({ jobIds: [job(4), "not-an-id"] });
  assert.deepEqual(r.jobIds, [job(4)]);
  assert.match(w.calls[0].path, /only=00000000-0000-4000-8000-000000000104/);
  assert.doesNotMatch(w.calls[0].path, /not-an-id/);
});

test("nothing opens until the person allows Auto Apply", async () => {
  const w = world({ queued: 3 });
  w.deps.submitMode = async () => "denied";
  assert.deepEqual(await w.q.open({ jobIds: [job(1)] }), { opened: false, reason: "not_allowed" });
  assert.equal(w.tabs.size, 0);
  assert.equal(w.calls.length, 0);
});

test("an empty queue, or a signed-out extension, opens nothing and says why", async () => {
  assert.deepEqual(await world({ queued: 0 }).q.open({}), { opened: false, reason: "queue_empty" });
  const out = world({ signedIn: false });
  assert.deepEqual(await out.q.open({}), { opened: false, reason: "signed_out" });
  assert.equal(out.calls.length, 0);
});

test("without permission for job sites it opens nothing and says how to allow it", async () => {
  const w = world({ permitted: () => false });
  await assert.rejects(w.q.open({}), /chrome:\/\/extensions, press Details on HireLoop and set Site access to On all sites/);
  assert.equal(w.tabs.size, 0);
});

test("a long queue on sites not allowed yet asks for Allow, never sending more than 100 jobs to skip", async () => {
  const w = world({ queued: 0, permitted: () => false });
  for (let i = 0; i < 150; i++) {
    const id = `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
    w.queue.push({ job: { id, title: "Role", company: "Co", apply_url: `https://boards.example.test/jobs/${i}` }, stage: "queued" });
  }
  await assert.rejects(w.q.open({}), /chrome:\/\/extensions, press Details on HireLoop and set Site access to On all sites/);
  const nexts = w.calls.filter((c) => c.path.includes("/applications/next"));
  assert.ok(nexts.length > 0);
  for (const c of nexts) assert.ok(new URL(c.path, "http://api.test").searchParams.getAll("skip").length <= 100);
  assert.equal(w.tabs.size, 0);
});

test("a job on a site the extension may not open is skipped, stays queued, and the next one opens", async () => {
  const w = world({ queued: 3, permitted: (url) => !url.endsWith("/jobs/1") });
  const r = await w.q.open({});
  assert.deepEqual(r.jobIds, [job(2), job(3)]);
  assert.equal(w.queue[0].stage, "queued");
  assert.ok(!w.calls.some((c) => c.method === "POST" && c.path.includes(job(1))));
});

test("a queued job with no usable address finishes as failed, and the next one opens", async () => {
  const w = world({ queued: 2 });
  w.queue[0].job.apply_url = "javascript:void(0)";
  const r = await w.q.open({});
  assert.deepEqual(r.jobIds, [job(2)]);
  assert.deepEqual(w.calls.find((c) => c.method === "POST"), {
    path: `/applicants/${APPLICANT}/applications/${job(1)}/finish`, method: "POST", body: { outcome: "failed" },
  });
});

test("a fill marks the tab ready or needs you, here and on the server, once per change", async () => {
  const w = world({ queued: 2 });
  await w.q.open({});
  const [a, b] = [...w.tabs.keys()];
  assert.equal(await w.q.filled(a, { total: 10, needs: 0, questions: 0 }), "ready");
  assert.equal(await w.q.filled(b, { total: 10, needs: 2, questions: 0 }), "needs_you");
  // The same state again sends nothing.
  assert.equal(await w.q.filled(a, { total: 10, needs: 0, questions: 0 }), "ready");
  const puts = w.calls.filter((c) => c.method === "PUT");
  assert.deepEqual(puts, [
    { path: `/applicants/${APPLICANT}/applications/${job(1)}/fill`, method: "PUT", body: { state: "ready" } },
    { path: `/applicants/${APPLICANT}/applications/${job(2)}/fill`, method: "PUT", body: { state: "needs_you" } },
  ]);
  assert.deepEqual((await w.q.status()).jobs, [{ jobId: job(1), state: "ready" }, { jobId: job(2), state: "needs_you" }]);
  assert.ok(w.badges.some((x) => x.tabId === b && x.text === "!"));
  // A page that isn't in the queue is left alone.
  assert.equal(await w.q.filled(999, { total: 3, needs: 0, questions: 0 }), null);
});

test("a page with no form needs you at first, and never undoes a later fill", async () => {
  const w = world({ queued: 1 });
  await w.q.open({});
  const [tab] = w.tabs.keys();
  assert.equal(await w.q.filled(tab, { total: 0 }), "needs_you");
  assert.equal(await w.q.filled(tab, { total: 9, needs: 0, questions: 0 }), "ready");
  assert.equal(await w.q.filled(tab, { total: 0 }), "ready");
});

test("the applicant's submit finishes the application as submitted, once", async () => {
  const w = world({ queued: 1 });
  await w.q.open({});
  const [tab] = w.tabs.keys();
  await w.q.filled(tab, { total: 5, needs: 0, questions: 0 });
  assert.equal(await w.q.submitted(tab), true);
  assert.equal(await w.q.submitted(tab), true);
  const finishes = w.calls.filter((c) => c.path.endsWith("/finish"));
  assert.deepEqual(finishes, [{ path: `/applicants/${APPLICANT}/applications/${job(1)}/finish`, method: "POST", body: { outcome: "submitted" } }]);
  assert.deepEqual((await w.q.status()).jobs, [{ jobId: job(1), state: "applied" }]);
  // A later page in that tab is not filled again.
  let injected = 0;
  w.deps.inject = async () => injected++;
  await w.q.loaded(tab);
  assert.equal(injected, 0);
  // Not a queue tab: the caller tracks it the usual way.
  assert.equal(await w.q.submitted(555), false);
});

const FORM = "https://jobs.example.test/acme/1/apply";
async function submittedTab() {
  const w = world({ queued: 2 });
  w.deps.confirmed = (url) => url.endsWith("/confirmation");
  await w.q.open({});
  const [first, second] = [...w.tabs.keys()];
  Object.assign(w.tabs.get(first), { url: FORM, windowId: 7 });
  Object.assign(w.tabs.get(second), { url: FORM, windowId: 7 });
  return { ...w, first, second, tab: w.tabs.get(first) };
}

test("a submitted tab closes by itself, and only then", async () => {
  const w = await submittedTab();
  assert.equal(await w.q.closeApplied(w.first, FORM, 0), false);
  await w.q.submitted(w.first);
  assert.equal(await w.q.closeApplied(w.first, FORM, 0), true);
  assert.equal(w.tabs.has(w.first), false);
  assert.ok(w.tabs.has(w.second));
  await w.q.removed(w.first);
  assert.deepEqual((await w.q.status()).closed || [], []);
});

test("a submitted tab closes on the site's own confirmation page", async () => {
  const w = await submittedTab();
  await w.q.submitted(w.first);
  w.tab.url = "https://jobs.example.test/acme/1/confirmation";
  assert.equal(await w.q.closeApplied(w.first, FORM, 0), true);
});

test("a submitted tab closes when the page only changed the end of its address", async () => {
  const w = await submittedTab();
  const page = "https://ats.rippling.com/loop/jobs/5b1d8a4e-1111-4222-8333-63c0391a9ee2/apply?jobBoardSlug=loop&jobId=533fb89e-0bd4-46d9-a111-222233334444";
  await w.q.submitted(w.first);
  w.tab.url = page;
  assert.equal(await w.q.closeApplied(w.first, `${page}&step=application`, 0), true);
});

test("a Rippling tab closes on its confirmation, whose address gains the job's id", async () => {
  const w = await submittedTab();
  const page = "https://ats.rippling.com/loop/jobs/533fb89e-0bd4-46d9-aaed-63c0391a9ee2/apply";
  w.deps.confirmed = confirmedUrl;
  await w.q.submitted(w.first);
  w.tab.url = `${page}?jobBoardSlug=loop&jobId=533fb89e-0bd4-46d9-aaed-63c0391a9ee2&step=confirmation`;
  assert.equal(await w.q.closeApplied(w.first, `${page}?step=application`, 0), true);
});

for (const [name, change] of [
  ["went on to another job on the same site", (w) => { w.tab.url = "https://jobs.example.test/acme/2"; }],
  ["went on to another job named after the ?", (w) => { w.tab.url = `${FORM}?jobId=2`; }],
  ["went to another site", (w) => { w.tab.url = "https://elsewhere.test/"; }],
  ["went to a page the extension can't read", (w) => { w.tab.url = undefined; }],
  ["pressed a link that is still loading", (w) => { w.tab.pendingUrl = "https://jobs.example.test/acme/2"; }],
]) {
  test(`a submitted tab stays when the applicant ${name}`, async () => {
    const w = await submittedTab();
    await w.q.submitted(w.first);
    change(w);
    assert.equal(await w.q.closeApplied(w.first, FORM, 0), false);
    assert.ok(w.tabs.has(w.first));
  });
}

test("a submitted tab closes even as Chrome's only tab", async () => {
  const w = await submittedTab();
  await w.q.submitted(w.first);
  w.tabs.delete(w.second);
  assert.equal(await w.q.closeApplied(w.first, FORM, 0), true);
  assert.equal(w.tabs.size, 0);
});

test("a submitted tab whose address wasn't known stays", async () => {
  const w = await submittedTab();
  await w.q.submitted(w.first);
  assert.equal(await w.q.closeApplied(w.first, undefined, 0), false);
});

async function groupedTab(title = "HireLoop") {
  const w = await submittedTab();
  const tab = { id: 900, url: FORM, windowId: 7, groupId: 3 };
  w.tabs.set(900, tab);
  w.deps.tabGroups = { ...w.deps.tabGroups, get: async () => ({ title }) };
  return { ...w, tab };
}

test("a submitted tab that Auto Apply did not open closes too while it is in the HireLoop group", async () => {
  const w = await groupedTab();
  assert.equal(await w.q.inGroup(900), true);
  assert.equal(await w.q.closeGrouped(900, FORM, 0), true);
  assert.equal(w.tabs.has(900), false);
});

for (const [name, title, change] of [
  ["is in no group", "HireLoop", (w) => { w.tab.groupId = -1; }],
  ["is in the person's own group", "Reading", () => {}],
  ["went to another site", "HireLoop", (w) => { w.tab.url = "https://elsewhere.test/"; }],
]) {
  test(`a submitted tab that Auto Apply did not open stays when it ${name}`, async () => {
    const w = await groupedTab(title);
    change(w);
    assert.equal(await w.q.closeGrouped(900, FORM, 0), false);
    assert.ok(w.tabs.has(900));
  });
}

test("a submit the server didn't take leaves the tab as it was and says so", async () => {
  const w = world({ queued: 1 });
  await w.q.open({});
  const [tab] = w.tabs.keys();
  const api = w.deps.api;
  w.deps.api = async (path, o) => (path.endsWith("/finish") ? Promise.reject(new Error("down")) : api(path, o));
  assert.equal(await w.q.submitted(tab), true);
  assert.equal((await w.q.status()).jobs[0].state, "filling");
  assert.match(w.badges.at(-1).title, /couldn't tell your server/);
});

test("the worker passes on a closed posting", async () => {
  const send = worker(serverFake([]));
  send.store.session.queueTabs = { 7: { jobId: job(1), url: "https://jobs.example.test/apply", state: "filling" } };
  await send({ type: "queueFill", counts: { total: 0, needs: 0, questions: 0, closed: true } }, 7);
  assert.equal(send.store.session.queueTabs[7].state, "closed");
});

test("a posting its hiring system says is closed is known, and only then", () => {
  const { closedPosting } = require("../src/content/job.js");
  const lever = "Sorry, we couldn't find anything here The job posting you're looking for might have closed, or it has been removed. (404 error).";
  assert.equal(closedPosting("https://jobs.lever.co/acme/1/apply", lever), true);
  assert.equal(closedPosting("https://jobs.ashbyhq.com/acme/1/application", "Job not found The job you requested was not found."), true);
  assert.equal(closedPosting("https://apply.workable.com/acme/?not_found=true", "Current openings"), true);
  assert.equal(closedPosting("https://jobs.ashbyhq.com/acme/1/application", "Page not found The page you requested was not found"), true);
  assert.equal(closedPosting("https://job-boards.greenhouse.io/acme?error=true", "The job you are looking for is no longer open."), true);
  assert.equal(closedPosting("https://job-boards.greenhouse.io/acme?error=true", "Current Openings @ Acme"), true);
  assert.equal(closedPosting("https://job-boards.greenhouse.io/acme/jobs/1", "Apply for this job"), false);
  assert.equal(closedPosting("https://job-boards.greenhouse.io/acme/jobs/1?error=true", "Apply for this job"), false);
  assert.equal(closedPosting("https://careers-acme.icims.com/jobs/search?ss=1&notFound=1&mobile=false", "Welcome page"), true);
  assert.equal(closedPosting("https://careers-acme.icims.com/jobs/search?ss=1", "Welcome page"), false);
  assert.equal(closedPosting("https://acme.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/job/1", "ABOUT US This job is no longer available. You may also VIEW ALL JOBS."), true);
  const gone = "English Sign In Search for Jobs The page you are looking for doesn't exist. Search for Jobs Follow Us";
  assert.equal(closedPosting("https://acme.wd1.myworkdayjobs.com/careers/job/Austin-TX/Analyst_R1/apply/applyManually", gone), true);
  assert.equal(closedPosting("https://acme.wd1.myworkdayjobs.com/careers", gone), false);
  assert.equal(closedPosting("https://evil.test/acme", lever), false);
  assert.equal(closedPosting("https://jobs.lever.co/acme/1/apply", "Submit your application"), false);
});

test("a server that can't name the applicant leaves no tab filling, and says when a submit wasn't saved", async () => {
  const w = world({ queued: 2 });
  await w.q.open();
  const [first, second] = [...w.tabs.keys()];
  w.deps.applicantId = async () => {
    throw new Error("Couldn't reach your server.");
  };
  assert.equal(await w.q.filled(first, { total: 5, needs: 0, questions: 0 }), "ready");
  assert.equal(await w.q.submitted(second), true);
  assert.match(w.badges.at(-1).title, /couldn't tell your server/);
  assert.equal((await w.q.status()).jobs.find((j) => j.jobId === job(2)).state, "filling");
});

test("a fill state the server missed is sent again with the next report", async () => {
  const w = world({ queued: 1 });
  await w.q.open();
  const [tab] = w.tabs.keys();
  const api = w.deps.api;
  w.deps.api = async () => {
    throw new Error("500");
  };
  await w.q.filled(tab, { total: 5, needs: 1, questions: 0 });
  w.deps.api = api;
  const before = w.calls.length;
  await w.q.filled(tab, { total: 5, needs: 1, questions: 0 });
  await w.q.filled(tab, { total: 5, needs: 1, questions: 0 });
  assert.deepEqual(w.calls.slice(before).map((c) => c.body), [{ state: "needs_you" }]);
});

test("a posting the hiring system says is closed leaves the queue", async () => {
  const w = world({ queued: 1 });
  await w.q.open();
  const [tab] = w.tabs.keys();
  assert.equal(await w.q.filled(tab, { total: 0, needs: 0, questions: 0, closed: true }), "closed");
  assert.deepEqual(w.calls.at(-1).body, { outcome: "closed" });
  assert.match(w.badges.at(-1).title, /closed/i);
  assert.deepEqual((await w.q.status()).jobs, []);
  assert.equal(await w.q.filled(tab, { total: 4, needs: 1 }), null);
});

test("a tab the applicant closes before submitting shows as closed; run/close and submitted tabs don't", async () => {
  const w = world({ queued: 3 });
  await w.q.open({});
  const [a, b, c] = [...w.tabs.keys()];
  await w.q.removed(a);
  assert.equal(await w.q.close(job(2)), true);
  assert.equal(w.tabs.has(b), false);
  await w.q.removed(b); // Chrome's own event for the close above.
  await w.q.submitted(c);
  await w.q.removed(c);
  const status = await w.q.status();
  assert.deepEqual(status.jobs, []);
  assert.deepEqual(status.closed, [job(1)]);
  // Opening the closed job again takes it off the list.
  w.queue[0].stage = "queued";
  await w.q.open({ jobIds: [job(1)] });
  assert.deepEqual((await w.q.status()).closed, []);
});

test("run/show switches to the job's tab, and says false for a job with none", async () => {
  const w = world({ queued: 1 });
  await w.q.open({});
  assert.equal(await w.q.show(job(1)), true);
  assert.equal([...w.tabs.values()][0].active, true);
  assert.equal(await w.q.show(job(9)), false);
  assert.equal(await w.q.close(job(9)), false);
});

test("a tab the helper can't fill finishes as failed; a later page of a filled form doesn't", async () => {
  const w = world({ queued: 2, inject: async () => { throw new Error("Cannot access contents of the page"); } });
  await w.q.open({});
  const [a, b] = [...w.tabs.keys()];
  await w.q.loaded(a);
  assert.deepEqual((await w.q.status()).jobs[0], { jobId: job(1), state: "failed" });
  assert.deepEqual(w.calls.filter((c) => c.path.endsWith("/finish")).map((c) => c.body), [{ outcome: "failed" }]);
  await w.q.filled(b, { total: 4, needs: 0, questions: 0 });
  await w.q.loaded(b);
  assert.equal((await w.q.status()).jobs[1].state, "ready");
  assert.equal(w.calls.filter((c) => c.path.endsWith("/finish")).length, 1);
});

test("retrying a failed job after a sync error replaces its stale tab", async () => {
  const w = world({ queued: 1, inject: async () => { throw new Error("Cannot access contents of the page"); } });
  const api = w.deps.api;
  w.deps.api = (path, options) => {
    if (path.endsWith("/finish")) throw new Error("Server unavailable");
    return api(path, options);
  };
  await w.q.open();
  const [stale] = w.tabs.keys();
  await w.q.loaded(stale);
  assert.equal((await w.q.status()).jobs[0].state, "failed");
  await w.q.open();
  const [replacement] = w.tabs.keys();
  assert.notEqual(replacement, stale);
  assert.equal(w.tabs.size, 1);
  assert.deepEqual((await w.q.status()).jobs, [{ jobId: job(1), state: "filling" }]);
  assert.equal(await w.q.show(job(1)), true);
  assert.equal(w.tabs.get(replacement).active, true);
});

test("retrying a failed job leaves a tab the applicant navigated away from alone", async () => {
  const w = world({ queued: 1, inject: async () => { throw new Error("Cannot access contents of the page"); } });
  await w.q.open();
  const [stale] = w.tabs.keys();
  await w.q.loaded(stale);
  w.queue[0].stage = "queued";
  w.tabs.get(stale).url = "https://example.test/other";
  await w.q.open();
  const [, replacement] = w.tabs.keys();
  assert.equal(w.tabs.has(stale), true);
  assert.deepEqual((await w.q.status()).jobIds, [job(1)]);
  await w.q.show(job(1));
  assert.equal(w.tabs.get(replacement).active, true);
});

// --- The service worker's side: who may ask, and what a fill report may carry ---

function serverFake(seen) {
  return async (url, init = {}) => {
    seen.push({ url, method: init.method || "GET", body: init.body ? JSON.parse(init.body) : undefined });
    const path = new URL(url).pathname;
    const body = path === "/autofill/me" ? sampleData() : path.endsWith("/next") ? null : {};
    return { ok: true, status: 200, json: async () => body, headers: { get: () => "application/json" } };
  };
}

test("the service worker answers the web app's own origin, and refuses every other page", async () => {
  const seen = [];
  const send = worker(serverFake(seen), { local: { webUrl: "http://localhost:3000" } });
  const ping = await send({ type: "webApp", message: { type: "ping" } }, 4, "http://localhost:3000/auto-apply", { origin: "http://localhost:3000" });
  assert.equal(ping.ok, true);
  assert.equal(ping.data.installed, true);
  assert.equal(ping.data.pinned, true);
  for (const url of ["http://localhost:3001/auto-apply", "https://evil.test/", "https://jobs.example.test/apply"]) {
    const r = await send({ type: "webApp", message: { type: "run/status" } }, 4, url, { origin: new URL(url).origin });
    assert.equal(r.ok, false, url);
  }
  const other = await send({ type: "webApp", message: { type: "practice/open", urls: ["https://x.test"] } }, 4, "http://localhost:3000/", { origin: "http://localhost:3000" });
  assert.deepEqual(JSON.parse(JSON.stringify(other.data)), { ok: false, error: "This version of the HireLoop extension can't do that." });
  // The side panel's own Auto Apply requests are refused from a page.
  const status = await send({ type: "autoApplyAllowed" }, 4, "http://localhost:3000/");
  assert.equal(status.ok, false);
});

test("run/open from the web app reads the queue from the server and answers in the web app's words", async () => {
  const seen = [];
  const send = worker(serverFake(seen), { local: { webUrl: "http://localhost:3000" } });
  const r = await send({ type: "webApp", message: { type: "run/open" } }, 4, "http://localhost:3000/auto-apply", { origin: "http://localhost:3000" });
  assert.equal(r.ok, true);
  // The fake worker has no refresh token, so it says signed out, and asks the server nothing.
  assert.deepEqual(JSON.parse(JSON.stringify(r.data)), { ok: true, opened: false, reason: "signed_out" });
});

test("a tab whose page loaded before the queue saved it is still filled", async () => {
  // A fast page: Chrome says "complete" before run/open has saved the tab.
  const injected = [];
  let q;
  const w = world({
    queued: 2,
    status: "complete",
    inject: async (id) => injected.push(id),
    onCreate: async (id) => q.loaded(id),
  });
  q = w.q;
  await q.open();
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(injected.sort(), [...w.tabs.keys()].sort(), "each tab filled once it is the queue's");
});

test("a page Chrome reports complete after its tab is saved is filled once", async () => {
  const injected = [];
  const w = world({ queued: 1, status: "complete", inject: async (id) => injected.push(id) });
  const save = w.deps.store.set;
  let told = false;
  w.deps.store.set = async (v) => {
    await save(v);
    const [id] = w.tabs.keys();
    if (!told && v.queueTabs && v.queueTabs[id]) {
      told = true;
      w.q.loaded(id);
    }
  };
  await w.q.open();
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(injected, [...w.tabs.keys()]);
  await w.q.loaded(injected[0]);
  assert.equal(injected.length, 2, "a new page load is filled again");
});

test("a tab that fails while run/open is still opening others stays failed", async () => {
  let q;
  const w = world({
    queued: 3,
    status: "complete",
    inject: async () => {
      throw new Error("error page");
    },
    onCreate: async () => {},
  });
  q = w.q;
  await q.open();
  await new Promise((r) => setTimeout(r, 20));
  const status = await q.status();
  assert.deepEqual(status.jobs.map((t) => t.state), ["failed", "failed", "failed"]);
  assert.equal(w.calls.filter((c) => c.path.endsWith("/finish")).length, 3, "each failed once");
});

// --- A tab's state from every frame, the sites a queue tab fills, and sign-out ---

test("a tab's state comes from every frame's fill: the careers page's ready doesn't hide its form frame's gaps", async () => {
  const w = world({ queued: 1 });
  await w.q.open({});
  const [tab] = w.tabs.keys();
  // The hiring system's form in a frame left two fields empty, then the top page reported its own small form.
  assert.equal(await w.q.filled(tab, { total: 8, needs: 2, questions: 0 }, 5), "needs_you");
  assert.equal(await w.q.filled(tab, { total: 2, needs: 0, questions: 0 }, 0), "needs_you");
  // The frame's form filled again with nothing left: now the tab is ready.
  assert.equal(await w.q.filled(tab, { total: 8, needs: 0, questions: 0 }, 5), "ready");
  // An account form in any frame is the applicant's to send.
  assert.equal(await w.q.filled(tab, { total: 3, needs: 0, questions: 0, account: true }, 9), "needs_you");
});

test("a new page in the tab starts the frames' reports afresh", async () => {
  const w = world({ queued: 1, status: "complete" });
  await w.q.open({});
  const [tab] = w.tabs.keys();
  assert.equal(await w.q.filled(tab, { total: 8, needs: 2, questions: 0 }, 5), "needs_you");
  // The next step of the form, on the same site: the old frame's gaps are gone with its page.
  w.tabs.get(tab).url = "https://boards.example.test/jobs/1/step-2";
  await w.q.loaded(tab);
  assert.equal(await w.q.filled(tab, { total: 6, needs: 0, questions: 0 }, 0), "ready");
});

test("a queue tab fills the form's site, a hiring system and the page it lands on, and nowhere else", async () => {
  const injected = [];
  const w = world({ queued: 1, inject: async (id) => injected.push(w.tabs.get(id).url) });
  w.deps.hiringHost = (host) => host === "myworkdayjobs.com" || host.endsWith(".myworkdayjobs.com");
  await w.q.open({});
  const [tab] = w.tabs.keys();
  const visit = async (url) => {
    w.tabs.get(tab).url = url;
    await w.q.loaded(tab);
  };
  // The posting's address sent the tab to the company's careers page first.
  await visit("https://careers.acme.test/jobs/1");
  await visit("https://jobs.acme.test/apply/1"); // Another page of the same company.
  await visit("https://acme.wd5.myworkdayjobs.com/en-US/careers/job/1/apply"); // Its hiring system.
  await visit("https://boards.example.test/jobs/1"); // The form's own site.
  // The applicant followed a link elsewhere: nothing of theirs fills it.
  await visit("https://news.other.test/article");
  await visit("https://mail.example.org/inbox");
  assert.deepEqual(injected, [
    "https://careers.acme.test/jobs/1",
    "https://jobs.acme.test/apply/1",
    "https://acme.wd5.myworkdayjobs.com/en-US/careers/job/1/apply",
    "https://boards.example.test/jobs/1",
  ]);
  // Back on the form, it fills again.
  await visit("https://acme.wd5.myworkdayjobs.com/en-US/careers/job/1/apply/step-2");
  assert.equal(injected.length, 5);
});

test("signing out takes the queue's tabs and closed jobs away with the session", async () => {
  const seen = [];
  const cleared = [];
  const send = worker(serverFake(seen), { chromeExtra: { action: { setBadgeText: async ({ tabId, text }) => cleared.push({ tabId, text }) } } });
  send.store.session.queueTabs = { 41: { jobId: job(1), url: "https://boards.example.test/jobs/1", state: "needs_you" } };
  send.store.session.queueClosed = [job(2)];
  const r = await send({ type: "signOut" }, 1, "chrome-extension://me/src/popup/popup.html", { tab: undefined });
  assert.equal(r.ok, true);
  assert.equal("queueTabs" in send.store.session, false);
  assert.equal("queueClosed" in send.store.session, false);
  assert.deepEqual(cleared, [{ tabId: 41, text: "" }], "the tab's Ready or Needs you mark comes off");
});

test("the worker fills a form frame that arrived after the page", async () => {
  const send = worker(serverFake([]), { chromeExtra: { scripting: { executeScript: async (o) => {
    if (o.func) return [{ frameId: 0, result: { url: "https://careers.acme.test/", ready: true } }, { frameId: 4, result: { url: "https://job-boards.greenhouse.io/embed/job_app?token=1", ready: false } },
      { frameId: 5, result: { url: "https://jobs.lever.co/x", ready: true } }, { frameId: 6, result: { url: "https://ads.example.test/", ready: false } }];
    injected.push(o.target);
    return [];
  } } } });
  const injected = [];
  assert.equal((await send({ type: "fillFrames" }, 7)).ok, true);
  assert.deepEqual(JSON.parse(JSON.stringify(injected)), [{ tabId: 7, frameIds: [4] }]);
});

test("the worker passes each frame's id with its fill report", async () => {
  const seen = [];
  const send = worker(serverFake(seen));
  send.store.session.queueTabs = { 7: { jobId: job(1), url: "https://jobs.example.test/apply", state: "filling" } };
  const frameUrl = "https://boards.greenhouse.io/acme/jobs/1";
  const top = "https://jobs.example.test/apply";
  await send({ type: "queueFill", counts: { total: 8, needs: 2, questions: 0 } }, 7, frameUrl, { frameId: 3, tab: { id: 7, url: top } });
  await send({ type: "queueFill", counts: { total: 2, needs: 0, questions: 0 } }, 7, top, { frameId: 0, tab: { id: 7, url: top } });
  assert.equal(send.store.session.queueTabs[7].state, "needs_you", "the top page's small form doesn't hide the frame's gaps");
  assert.deepEqual(Object.keys(send.store.session.queueTabs[7].frames).sort(), ["0", "3"]);
});

test("a queue tab moved to another posting or site no longer speaks for its job", async () => {
  const injected = [];
  const w = world({ queued: 1, inject: async (id) => injected.push(w.tabs.get(id).url) });
  w.queue[0].job.apply_url = "https://job-boards.greenhouse.io/acme/jobs/111";
  w.deps.hiringHost = (host) => host.endsWith("greenhouse.io") || host === "jobs.lever.co";
  await w.q.open({});
  const [tab] = w.tabs.keys();
  const visit = async (url) => {
    w.tabs.get(tab).url = url;
    await w.q.loaded(tab);
  };
  const form = "https://job-boards.greenhouse.io/acme/jobs/111";
  const other = "https://job-boards.greenhouse.io/acme/jobs/222";
  const elsewhere = "https://careers.other.test/apply";
  await visit(form);
  await visit(other);
  assert.deepEqual(injected, [form]);
  assert.equal(await w.q.openJob(tab, form), job(1));
  assert.equal(await w.q.openJob(tab, `${form}/confirmation`), job(1));
  assert.equal(await w.q.openJob(tab, "https://boards.greenhouse.io/embed/job_app?for=acme&token=111"), job(1));
  assert.equal(await w.q.openJob(tab, other), null);
  assert.equal(await w.q.openJob(tab, elsewhere), null);
  assert.equal(await w.q.openJob(tab, ""), job(1));
  assert.equal(await w.q.isQueueTab(tab, other), false);
  assert.equal(await w.q.filled(tab, { total: 5, needs: 0, questions: 0 }, 0, other), null);
  assert.equal(await w.q.filled(tab, { total: 5, needs: 0, questions: 0 }, 0, form), "ready");
  await visit("https://jobs.lever.co/acme/00000000-0000-4000-8000-0000000000aa/apply");
  assert.equal(await w.q.openJob(tab, "https://jobs.lever.co/acme/00000000-0000-4000-8000-0000000000aa/thanks"), job(1));
  assert.equal(await w.q.openJob(tab, "https://jobs.lever.co/acme/00000000-0000-4000-8000-0000000000bb/apply"), null);
});

test("a submit on another posting in a queue tab never marks the queued job as submitted", async () => {
  const queued = { jobId: job(1), url: "https://job-boards.greenhouse.io/acme/jobs/111", state: "ready", sites: ["greenhouse.io"], landed: true, frames: {} };
  const submitOn = async (url) => {
    const asked = [];
    const answers = { "/autofill/me": { applicant_id: APPLICANT }, "/jobs/added-by-link": { job_id: job(9) } };
    const send = worker(async (address) => {
      const { pathname } = new URL(address);
      asked.push(pathname);
      return new Response(JSON.stringify(answers[pathname] || {}), { status: 200, headers: { "content-type": "application/json" } });
    });
    send.store.session.queueTabs = { 5: structuredClone(queued) };
    const tab = { tab: { id: 5, windowId: 7, url } };
    await send({ type: "submitAttempt", job: { company: "Acme", title: "Role" } }, 5, url, tab);
    await send({ type: "submitConfirmed", job: { company: "Acme", title: "Role" } }, 5, url, tab);
    return asked;
  };
  const own = await submitOn("https://job-boards.greenhouse.io/acme/jobs/111");
  assert.ok(own.some((p) => p.endsWith(`${job(1)}/finish`)));
  const other = await submitOn("https://job-boards.greenhouse.io/acme/jobs/222");
  assert.equal(other.some((p) => p.includes(job(1))), false);
  assert.ok(other.includes(`/jobs/${job(9)}/applied`));
});

test("a submit opens Application Submitted on the page, which says whether the server recorded it", async () => {
  const url = "https://job-boards.greenhouse.io/acme/jobs/111";
  const queued = { jobId: job(1), url, state: "ready", sites: ["greenhouse.io"], landed: true, frames: {} };
  const submit = async ({ inQueue, refuse, group = -1, refuseAnswers, appearance, webUrl = "https://hire.example", title = "Role" }) => {
    const { window } = new JSDOM("<!doctype html><body><p>Thank you for applying</p></body>", { runScripts: "outside-only" });
    window.matchMedia = () => ({ matches: true });
    const closed = [];
    const waits = [];
    window.eval(`
      const attach = Element.prototype.attachShadow;
      Element.prototype.attachShadow = function (options) { window.shadowMode = options.mode; return (window.shadow = attach.call(this, options)); };
      HTMLDialogElement.prototype.showModal = function () { this.open = true; };
      HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event("close")); };
    `);
    const answers = { "/autofill/me": { applicant_id: APPLICANT }, "/jobs/added-by-link": { job_id: job(9) } };
    const send = worker(async (address) => {
      const { pathname } = new URL(address);
      const status = (refuse && /\/(finish|added-by-link)$/.test(pathname)) || (refuseAnswers && pathname.endsWith("/sent")) ? 503 : 200;
      return new Response(JSON.stringify(answers[pathname] || {}), { status, headers: { "content-type": "application/json" } });
    }, { chromeExtra: { scripting: { executeScript: async ({ func, args = [] }) => {
      window.eval(`(${func})(...${JSON.stringify(args)})`);
      return [];
    } }, tabs: { get: async (id) => ({ id, url, groupId: group }), remove: async (id) => { closed.push(id); } }, tabGroups: { get: async () => ({ title: "HireLoop" }) } },
    local: { webUrl, ...(appearance && { appearance }) }, setTimeout: (fn, ms) => { waits.push(ms); return setTimeout(fn, 0); } });
    if (inQueue) send.store.session.queueTabs = { 5: structuredClone(queued) };
    const tab = { tab: { id: 5, windowId: 7, url } };
    await send({ type: "submitAttempt", job: { company: "Acme", title }, answers: [{ question: "Why us?", answer: "The work." }] }, 5, url, tab);
    await send({ type: "submitConfirmed", job: { company: "Acme", title } }, 5, url, tab);
    await new Promise((resolve) => setTimeout(resolve, 20));
    const box = window.shadow && window.shadow.querySelector("dialog[open]");
    return box && {
      window, box, closed, waits,
      heading: box.querySelector("h2").textContent,
      lines: Array.from(box.querySelectorAll("p"), (p) => p.textContent),
      link: box.querySelector("a") && box.querySelector("a").href,
    };
  };
  const queue = await submit({ inQueue: true });
  assert.equal(queue.heading, "Application Submitted");
  assert.deepEqual(queue.lines, ["Role at Acme", "HireLoop recorded it in your Tracker. This tab closes by itself."]);
  assert.equal(queue.link, `https://hire.example/applications/${job(1)}`);
  assert.deepEqual(queue.closed, [5]);
  assert.ok(queue.waits.includes(2000));
  const grouped = await submit({ inQueue: false, group: 3 });
  assert.match(grouped.lines[1], /This tab closes by itself\.$/);
  assert.deepEqual(grouped.closed, [5]);
  const unsaved = await submit({ inQueue: false, group: 3, refuseAnswers: true });
  assert.doesNotMatch(unsaved.lines[1], /closes/, "a tab whose answers weren't saved stays");
  assert.deepEqual(unsaved.closed, []);
  const own = await submit({ inQueue: false });
  assert.deepEqual(own.closed, []);
  assert.deepEqual(own.lines, ["Role at Acme", "HireLoop recorded it in your Tracker."]);
  assert.equal(own.link, `https://hire.example/applications/${job(9)}`);
  assert.equal(own.window.shadowMode, "closed", "the page can't read it, and its words never count as a confirmation");
  own.box.querySelector("button").click();
  assert.equal(own.window.document.documentElement.querySelectorAll("#jfh-submitted-host").length, 0, "Done takes it away");
  assert.equal(own.box.className, "dark", "follows the computer until a look is picked");
  assert.equal((await submit({ inQueue: false, appearance: "light" })).box.className, "light");
  const hostile = await submit({ inQueue: false, title: "<img src=x onerror=alert(1)>" });
  assert.equal(hostile.box.querySelector("img"), null);
  assert.equal((await submit({ inQueue: false, webUrl: "javascript:alert(1)" })).link, null);
  for (const inQueue of [true, false]) {
    const refused = await submit({ inQueue, refuse: true });
    assert.deepEqual(refused.lines, ["Role at Acme", "HireLoop couldn't save it to your Tracker. Check it there."]);
    assert.equal(refused.link, null);
    assert.deepEqual(refused.closed, []);
  }
});

function popupPage() {
  const { window } = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" });
  window.matchMedia = () => ({ matches: false });
  window.eval(`
    window.shown = 0;
    const attach = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function (options) { window.shown++; return (window.shadow = attach.call(this, options)); };
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event("close")); };
  `);
  return window;
}

async function slowSubmit(inQueue) {
  const url = "https://job-boards.greenhouse.io/acme/jobs/111";
  const at = { page: popupPage(), early: [], url };
  let answer;
  const server = new Promise((resolve) => { answer = resolve; });
  let updated;
  const answers = { "/autofill/me": { applicant_id: APPLICANT }, "/jobs/added-by-link": { job_id: job(9) } };
  const send = worker(async (address) => {
    await server;
    return new Response(JSON.stringify(answers[new URL(address).pathname] || {}), { status: 200, headers: { "content-type": "application/json" } });
  }, { local: { webUrl: "https://hire.example" }, chromeExtra: {
    scripting: { executeScript: async ({ func, args = [], injectImmediately }) => {
      at.early.push(injectImmediately);
      at.page.eval(`(${func})(...${JSON.stringify(args)})`);
      return [];
    } },
    tabs: { get: async (id) => ({ id, url: at.url, groupId: -1 }), onUpdated: { addListener: (f) => { const before = updated; updated = (...a) => { if (before) before(...a); f(...a); }; } } },
  } });
  if (inQueue) send.store.session.queueTabs = { 5: { jobId: job(1), url, state: "ready", sites: ["greenhouse.io"], landed: true, frames: {} } };
  const tab = { tab: { id: 5, windowId: 7, url } };
  const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
  at.lines = () => Array.from(at.page.shadow.querySelectorAll("p"), (p) => p.textContent);
  at.answer = async () => { answer(); await settle(); };
  at.move = async () => { at.page = popupPage(); updated(5, { status: "loading" }); updated(5, { status: "complete" }); await settle(); };
  at.close = async () => {
    at.page.shadow.querySelector("button").click();
    await send({ type: "submittedClosed" }, 5, url, tab);
  };
  await send({ type: "submitAttempt", job: { company: "Acme", title: "Role" } }, 5, url, tab);
  send({ type: "submitConfirmed", job: { company: "Acme", title: "Role" } }, 5, url, tab);
  await settle();
  return at;
}

for (const inQueue of [true, false]) {
  const where = inQueue ? "a queue tab" : "the person's own tab";
  test(`Application Submitted opens before the server answers, in ${where}, then says it was recorded`, async () => {
    const at = await slowSubmit(inQueue);
    assert.deepEqual(at.lines(), ["Role at Acme", "Saving it to your Tracker..."]);
    assert.ok(at.early.length && at.early.every((v) => v === true), "never waits for the page to finish loading");
    assert.equal(at.page.shadow.querySelector("a"), null);
    await at.answer();
    assert.match(at.lines()[1], /^HireLoop recorded it in your Tracker\./);
    assert.ok(at.page.shadow.querySelector("a"));
    assert.equal(at.page.shown, 1, "the same pop-up, not a second one");
  });
}

test("Application Submitted does not follow the tab to another site", async () => {
  const at = await slowSubmit(false);
  at.url = "https://jobs.lever.co/initech/1/apply";
  await at.move();
  assert.equal(at.page.shown, 0);
  await at.answer();
  assert.equal(at.page.shown, 0);
});

test("Application Submitted opens again when the site moves to another page, unless the person closed it", async () => {
  const at = await slowSubmit(false);
  await at.move();
  assert.equal(at.page.shown, 1);
  assert.deepEqual(at.lines(), ["Role at Acme", "Saving it to your Tracker..."]);
  await at.close();
  await at.answer();
  assert.equal(at.page.document.querySelectorAll("#jfh-submitted-host").length, 0);
  await at.move();
  assert.equal(at.page.shown, 0);
});

test("formUrl: a Paylocity and a Jobvite posting open on their form", () => {
  const at = (apply_url) => formUrl({ job: { apply_url } });
  assert.equal(at("https://recruiting.paylocity.com/Recruiting/Jobs/Details/4747656"), "https://recruiting.paylocity.com/Recruiting/Jobs/Apply/4747656");
  assert.equal(at("https://recruiting.paylocity.com/recruiting/jobs/Details/4747656/Acme/Intern?src=x"), "https://recruiting.paylocity.com/recruiting/jobs/Apply/4747656?src=x");
  assert.equal(at("https://recruiting.paylocity.com/Recruiting/Jobs/Apply/4747656"), "https://recruiting.paylocity.com/Recruiting/Jobs/Apply/4747656");
  assert.equal(at("https://jobs.jobvite.com/nutanix/job/odl5AfwX"), "https://jobs.jobvite.com/nutanix/job/odl5AfwX/apply");
  assert.equal(at("https://jobs.jobvite.com/nutanix/job/odl5AfwX/apply"), "https://jobs.jobvite.com/nutanix/job/odl5AfwX/apply");
});

const POSTING = "https://boards.example.test/jobs/1";
const NONE = { total: 0, needs: 0, questions: 0, account: false };
const hint = (more) => ({ link: null, press: false, botCheck: false, ...more });

async function onPosting(options = {}) {
  const w = world({ queued: 1, ...options });
  w.deps.hiringHost = (host) => host === "jobs.lever.co";
  await w.q.open({ windowId: 7 });
  const tabId = [...w.tabs.keys()][0];
  await w.q.loaded(tabId);
  w.navigations = [];
  const update = w.deps.tabs.update;
  w.deps.tabs.update = async (id, props) => {
    if (props.url) w.navigations.push(props.url);
    return update(id, props);
  };
  w.report = (more, frameId = 0, counts = NONE, from = w.tabs.get(tabId).url) => w.q.filled(tabId, { ...counts, page: more }, frameId, from);
  w.tab = tabId;
  w.puts = () => w.calls.filter((c) => c.method === "PUT").map((c) => c.body.state);
  w.reason = async () => (await w.q.status()).jobs[0].reason;
  return w;
}

test("a page with no form and one Apply link is opened on that link, in the same tab, once", async () => {
  const w = await onPosting();
  assert.equal(await w.report(hint({ link: `${POSTING}/apply`, press: true })), "filling");
  assert.deepEqual(w.navigations, [`${POSTING}/apply`]);
  assert.deepEqual(w.puts(), []);
  await w.q.loaded(w.tab);
  assert.equal(await w.report(hint({ link: `${POSTING}/apply2`, press: true })), "needs_you");
  assert.deepEqual(w.navigations, [`${POSTING}/apply`]);
  assert.equal(await w.reason(), "press_apply");
});

test("a link to a known hiring system is followed, and its form is filled there", async () => {
  const w = await onPosting();
  const link = "https://jobs.lever.co/acme/00000000-0000-4000-8000-000000000009/apply";
  await w.report(hint({ link, press: true }));
  assert.deepEqual(w.navigations, [link]);
  await w.q.loaded(w.tab);
  assert.equal(await w.report(hint(), 0, { total: 5, needs: 0, questions: 0 }), "ready");
});

test("a page can't send the queue to another site, another posting, plain http or a site not allowed", async () => {
  for (const [link, options] of [
    ["https://evil.example.org/apply", {}],
    ["https://example.test.evil.org/apply", {}],
    ["http://boards.example.test/jobs/1/apply", {}],
    ["https://me:pw@boards.example.test/apply", {}],
    ["https://boards.example.test/apply", { permitted: (url) => !url.endsWith("/apply") }],
    ["javascript:alert(1)", {}],
  ]) {
    const w = await onPosting(options);
    assert.equal(await w.report(hint({ link, press: true })), "needs_you", link);
    assert.deepEqual(w.navigations, [], link);
    assert.equal(await w.reason(), "press_apply", link);
  }
});

test("a followed link that lands somewhere the queue may not fill leaves the tab needing you", async () => {
  const w = await onPosting();
  await w.report(hint({ link: `${POSTING}/apply`, press: true }));
  w.tabs.get(w.tab).url = "https://evil.example.org/form";
  await w.q.loaded(w.tab);
  assert.equal((await w.q.status()).jobs[0].state, "needs_you");
});

test("an Apply button is not pressed: the tab says to press it, in the badge and to the web app", async () => {
  const w = await onPosting();
  assert.equal(await w.report(hint({ press: true })), "needs_you");
  assert.deepEqual(w.navigations, []);
  assert.equal(await w.reason(), "press_apply");
  assert.match(w.badges.at(-1).title, /HireLoop fills a form that opens here/);
  assert.equal(await w.report(hint(), 0, { total: 5, needs: 0, questions: 0 }), "ready");
  assert.equal(await w.reason(), undefined);
});

test("a form that still needs answers loses the reason too", async () => {
  const w = await onPosting();
  await w.report(hint({ press: true }));
  await w.report(hint(), 0, { total: 5, needs: 2, questions: 0 });
  assert.equal(await w.reason(), undefined);
});

test("a bot check says so and follows nothing", async () => {
  const w = await onPosting();
  await w.report(hint({ botCheck: true, link: `${POSTING}/apply` }));
  assert.deepEqual(w.navigations, []);
  assert.equal(await w.reason(), "bot_check");
});

test("a form in one of the page's frames means the page isn't followed", async () => {
  const w = await onPosting();
  await w.report(null, 3, { total: 4, needs: 0, questions: 0 });
  assert.equal(await w.report(hint({ link: `${POSTING}/apply`, press: true })), "ready");
  assert.deepEqual(w.navigations, []);
});

test("only the top page's links are followed", async () => {
  const w = await onPosting();
  await w.report(hint({ link: `${POSTING}/apply`, press: true }), 4);
  assert.deepEqual(w.navigations, []);
});

test("once a tab needs you, a page the applicant browses to is not followed", async () => {
  const w = await onPosting();
  await w.report(hint());
  await w.report(hint({ link: `${POSTING}/apply`, press: true }));
  assert.deepEqual(w.navigations, []);
});

test("a tab that isn't the queue's is never navigated", async () => {
  const w = await onPosting();
  assert.equal(await w.q.filled(999, { ...NONE, page: hint({ link: `${POSTING}/apply` }) }, 0, POSTING), null);
  assert.deepEqual(w.navigations, []);
});

test("a page that never loads keeps the job queued and says the site isn't answering", async () => {
  const w = world({ queued: 1, inject: async () => { throw new Error("Frame with ID 0 is showing error page"); } });
  await w.q.open({ windowId: 7 });
  await w.q.loaded([...w.tabs.keys()][0]);
  assert.deepEqual((await w.q.status()).jobs, [{ jobId: job(1), state: "needs_you", reason: "site_down" }]);
  assert.equal(w.calls.filter((c) => c.method !== "GET").length, 0);
  assert.match(w.badges.at(-1).title, /This site isn't answering\. Try again later\./);
});

test("a tab reloaded after its site didn't answer still follows the Apply link", async () => {
  let down = true;
  const w = await onPosting({ inject: async () => { if (down) throw new Error("Frame with ID 0 is showing error page"); } });
  assert.equal(await w.reason(), "site_down");
  down = false;
  await w.q.loaded(w.tab);
  assert.equal(await w.report(hint({ link: `${POSTING}/apply`, press: true })), "filling");
  assert.deepEqual(w.navigations, [`${POSTING}/apply`]);
});

test("a form the fill worked on is never left, and the tab is not told to press its Submit", async () => {
  const w = await onPosting();
  const page = hint({ link: `${POSTING}/apply`, press: true });
  assert.equal(await w.report(page, 0, { total: 4, needs: 0, questions: 0, account: false }), "ready");
  assert.deepEqual(w.navigations, []);
  assert.equal(await w.reason(), undefined);
});

test("a lone email box does not count as a form the fill worked on", async () => {
  const w = await onPosting();
  assert.equal(await w.report(hint({ link: `${POSTING}/apply`, press: true }), 0, { total: 1, needs: 0, questions: 0, account: true }), "filling");
});

test("tabs whose site isn't answering free their slot, and closed ones are not offered again", async () => {
  let down = true;
  const w = world({ queued: 8, inject: async () => { if (down) throw new Error("Frame with ID 0 is showing error page"); } });
  await w.q.open({ windowId: 7 });
  for (const id of [...w.tabs.keys()]) await w.q.loaded(id);
  down = false;
  assert.deepEqual((await w.q.open({ windowId: 7 })).jobIds.slice(5), [job(6), job(7), job(8)]);
  for (const n of [1, 2, 3, 4, 5]) await w.q.close(job(n));
  for (const n of [6, 7, 8]) await w.q.close(job(n));
  const again = await w.q.open({ windowId: 7 });
  assert.deepEqual(again.jobIds, [job(6), job(7), job(8)]);
  const picked = await w.q.open({ jobIds: [job(1)], windowId: 7 });
  assert.ok(picked.jobIds.includes(job(1)), "picking it opens it again");
});

test("a waiting tab that lands somewhere the queue may not fill says to press Fill", async () => {
  for (const reason of [{ press: true }, { botCheck: true }]) {
    const w = await onPosting();
    await w.report(hint(reason));
    w.tabs.get(w.tab).url = "https://recruiting.ultipro.com/ACM/apply";
    await w.q.loaded(w.tab);
    assert.equal(await w.reason(), "press_fill");
    assert.match(w.badges.at(-1).title, /Press Fill in the HireLoop side panel/);
  }
});

test("on a shared hiring host the link stays with the same company", async () => {
  const lever = "https://jobs.lever.co/acme/00000000-0000-4000-8000-000000000009";
  for (const [from, link, followed] of [
    ["https://acme.bamboohr.com/careers/1", "https://evil.bamboohr.com/careers/9", false],
    ["https://acme.bamboohr.com/careers/1", "https://acme.bamboohr.com/careers/1/apply", true],
    ["https://acme.eightfold.ai/careers/job/996478597866", "https://acme.eightfold.ai/careers/apply?pid=996478597866", true],
    ["https://acme.eightfold.ai/careers/job/996478597866", "https://evil.eightfold.ai/careers/apply?pid=996478597866", false],
    [lever, `${lever}/apply`, true],
    [lever, "https://jobs.lever.co/evil/apply", false],
    [lever, "https://jobs.eu.lever.co/acme/apply", false],
    ["https://boards.greenhouse.io/embed/job_app?for=acme", "https://boards.greenhouse.io/embed/job_app?for=evil", false],
    ["https://ats.rippling.com/en-GB/acme/jobs/1", "https://ats.rippling.com/en-GB/evil/jobs/1/apply", false],
    ["https://jobs.smartrecruiters.com/Acme/3743990017675501", "https://jobs.smartrecruiters.com/oneclick-ui/company/Acme/publication/98e7027b", true],
    ["https://jobs.smartrecruiters.com/Acme/3743990017675501", "https://jobs.smartrecruiters.com/oneclick-ui/company/Evil/publication/98e7027b", false],
    ["https://jobs.dayforcehcm.com/en-US/acme/x/jobs/1", "https://jobs.dayforcehcm.com/en-US/evil/x/apply", false],
  ]) {
    const w = await onPosting();
    w.deps.hiringHost = (host) => /(bamboohr\.com|eightfold\.ai|lever\.co|greenhouse\.io|smartrecruiters\.com)$/.test(host);
    const all = await w.deps.store.get("queueTabs");
    const site = new URL(from).hostname.split(".").slice(-2).join(".");
    Object.assign(all[w.tab], { url: from, sites: [site], postings: { [site]: null } });
    await w.report(hint({ link, press: true }), 0, NONE, from);
    assert.deepEqual(w.navigations, followed ? [link] : [], `${from} -> ${link}`);
  }
});

test("after a passed bot check the Apply link is followed", async () => {
  const w = await onPosting();
  await w.report(hint({ botCheck: true }));
  await w.q.loaded(w.tab);
  assert.equal(await w.report(hint({ link: `${POSTING}/apply`, press: true })), "filling");
  assert.deepEqual(w.navigations, [`${POSTING}/apply`]);
  assert.deepEqual((await w.q.status()).jobs, [{ jobId: job(1), state: "filling" }]);
});

test("a tab whose site didn't answer never fills the site the applicant goes to next", async () => {
  const w = await onPosting({ inject: async () => { throw new Error("Frame with ID 0 is showing error page"); } });
  let injected = 0;
  w.deps.inject = async () => injected++;
  w.tabs.get(w.tab).url = "https://some-forum.example.org/signup";
  await w.q.loaded(w.tab);
  await w.q.loaded(w.tab);
  assert.equal(injected, 0);
  assert.equal(await w.reason(), "press_fill");
  assert.deepEqual((await w.deps.store.get("queueTabs"))[w.tab].sites, ["example.test"]);
});

test("no link is followed on a host that can't tell one company from another", async () => {
  for (const [from, link] of [
    ["https://jobs.jobvite.com/careers/acme/job/a1", "https://jobs.jobvite.com/careers/evil/job/b2/apply"],
    ["https://us1.dayforcehcm.com/CandidatePortal/en-US/acme/Posting/View/1", "https://us1.dayforcehcm.com/CandidatePortal/en-US/evil/Posting/Apply/2"],
    ["https://career4.successfactors.com/career?company=acme", "https://career4.successfactors.com/career?company=evil"],
    ["https://career5.successfactors.eu/career?company=acme", "https://career5.successfactors.eu/career?company=evil"],
    ["https://wd1.myworkdaysite.com/recruiting/acme/x", "https://wd1.myworkdaysite.com/recruiting/evil/x"],
    ["https://recruiting.paylocity.com/x/1", "https://recruiting.paylocity.com/Recruiting/Jobs/Apply/999"],
  ]) {
    const w = await onPosting();
    w.deps.hiringHost = (host) => /(jobvite|successfactors|myworkdaysite)\.com$|successfactors\.eu$/.test(host);
    const all = await w.deps.store.get("queueTabs");
    const site = new URL(from).hostname.split(".").slice(-2).join(".");
    Object.assign(all[w.tab], { url: from, sites: [site], postings: { [site]: null } });
    await w.report(hint({ link, press: true }), 0, NONE, from);
    assert.deepEqual(w.navigations, [], from);
  }
});

test("a fill the applicant asks for on a Press Fill page takes the reason away, and tells the server nothing", async () => {
  const w = await onPosting();
  await w.report(hint({ press: true }));
  w.tabs.get(w.tab).url = "https://recruiting.ultipro.com/A/apply";
  await w.q.loaded(w.tab);
  const puts = w.puts().length;
  assert.equal(await w.report(null, 0, NONE), null);
  assert.equal(await w.reason(), "press_fill");
  assert.equal(await w.report(null, 0, { total: 6, needs: 0, questions: 0 }), null);
  assert.equal(await w.reason(), undefined);
  assert.equal(w.puts().length, puts);
  assert.match(w.badges.at(-1).title, /Needs you/);
});

test("a link to another host name is followed only when it is a known hiring system", async () => {
  for (const [from, link] of [
    ["https://acme.jobs.personio.de/job/1", "https://evil.jobs.personio.de/job/9/apply"],
    ["https://acme.teamtailor.com/jobs/1", "https://evil.teamtailor.com/jobs/9/applications/new"],
    ["https://careers.acme.com/jobs/1", "https://jobs.acme.com/jobs/1/apply"],
  ]) {
    const w = await onPosting();
    const all = await w.deps.store.get("queueTabs");
    const site = new URL(from).hostname.split(".").slice(-2).join(".");
    Object.assign(all[w.tab], { url: from, sites: [site], postings: { [site]: null } });
    await w.report(hint({ link, press: true }), 0, NONE, from);
    assert.deepEqual(w.navigations, [], from);
    assert.equal(await w.reason(), "press_apply", from);
  }
});

test("the Press Apply reason says that pressing may send the application", async () => {
  const w = await onPosting();
  await w.report(hint({ press: true }));
  assert.match(w.badges.at(-1).title, /Press Apply on this page when you are ready to apply\. On some sites that sends it at once\. /);
});

test("a tab whose fill files changed on disk waits for a restart and stays in the queue", async () => {
  let stale = true;
  const injected = [];
  const w = world({ queued: 1, inject: async (id) => {
    if (stale) throw Object.assign(new Error("updated"), { stale: true });
    injected.push(id);
  } });
  await w.q.open({ windowId: 7 });
  const [id] = w.tabs.keys();
  await w.q.loaded(id);
  const entry = (await w.deps.store.get("queueTabs"))[id];
  assert.deepEqual([entry.state, entry.reason], ["needs_you", "updated"]);
  assert.ok(!w.calls.some((c) => c.path.endsWith("/finish")));
  stale = false;
  await w.q.loaded(id);
  assert.deepEqual(injected, [id]);
});
