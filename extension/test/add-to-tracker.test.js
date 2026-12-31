"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const jobReader = require("../src/content/job.js");
const { worker } = require("./helpers.js");

const JOB_ID = "11111111-2222-3333-4444-555555555555";
const PAGE = { url: "https://careers.initech.example/jobs/7", job: { company: "Initech", title: "Backend Intern" }, text: "Build things in Python." };
const PANEL = { url: "chrome-extension://me/src/popup/popup.html", tab: undefined };

function setup({ frames = [{ frameId: 0, result: PAGE }], stage = "saved", refuse } = {}) {
  const seen = [];
  const scripts = [];
  const send = worker(async (url, init) => {
    if (url.startsWith("http://localhost:8000/")) seen.push({ url, method: init.method, body: init.body && JSON.parse(init.body) });
    return { ok: true, status: 200, json: async () => ({ job_id: JOB_ID, stage }), headers: new Map() };
  }, {
    chromeExtra: { scripting: { executeScript: async (call) => {
      scripts.push(call);
      if (refuse) throw new Error("Cannot access contents of the page");
      return call.files ? [] : frames;
    } } },
  });
  return { seen, scripts, press: (frameId) => send({ type: "trackPage", tabId: 4, frameId }, 1, PANEL.url, PANEL), lookup: (pageUrl) => send({ type: "resumes", tabId: 4, pageUrl }, 1, PANEL.url, PANEL) };
}

test("Add to Tracker saves the open job with its description and runs only the page reader", async () => {
  const t = setup();
  const reply = await t.press();
  assert.equal(reply.ok, true, reply.error);
  assert.equal(reply.data, "saved");
  assert.deepEqual(t.seen, [{
    url: "http://localhost:8000/jobs/added-by-link", method: "POST",
    body: { url: PAGE.url, company: "Initech", title: "Backend Intern", description: PAGE.text, track_only: true },
  }]);
  assert.deepEqual(t.scripts.flatMap((s) => s.files || []), ["src/content/job.js"]);
  assert.ok(t.scripts.every((s) => s.target.tabId === 4 && s.target.frameIds.join() === "0"));
});

test("a form in a frame keeps its own link and takes the page's words", async () => {
  const form = { url: "https://boards.greenhouse.io/embed/job_app?for=initech&token=7", job: { company: "Embed", title: "" }, text: "First name" };
  const t = setup({ frames: [{ frameId: 0, result: PAGE }, { frameId: 3, result: form }] });
  await t.press(3);
  assert.deepEqual(t.scripts[0].target.frameIds.join(), "0,3");
  assert.equal(t.seen[0].body.url, form.url);
  assert.equal(t.seen[0].body.title, "Backend Intern");
  assert.equal(t.seen[0].body.description, PAGE.text);
});

const WORKDAY = "https://initech.wd5.myworkdayjobs.com";
const APPLY = "/en-US/careers/job/Remote/Data-Engineer_R123/apply";

test("Workday's sign-in page is looked up and saved as the job it leads back to", async () => {
  const login = `${WORKDAY}/en-US/careers/login?redirect=${encodeURIComponent(APPLY)}`;
  const t = setup({ frames: [{ frameId: 0, result: { ...PAGE, url: login } }] });
  await t.press();
  assert.equal(t.seen[0].body.url, WORKDAY + APPLY.replace("/apply", ""));
  await t.lookup(login);
  assert.equal(new URL(t.seen[1].url).searchParams.get("page_url"), WORKDAY + APPLY);
});

test("a sign-in page that leads to another site, or is not Workday's, keeps its own address", async () => {
  for (const url of [
    `${WORKDAY}/careers/login?redirect=${encodeURIComponent("https://evil.example/job/1")}`,
    `${WORKDAY}/careers/login?redirect=${encodeURIComponent("//evil.example/job/1")}`,
    `${WORKDAY}/careers/login`,
    `https://careers.initech.example/login?redirect=${encodeURIComponent(APPLY)}`,
  ]) {
    const t = setup();
    await t.lookup(url);
    assert.equal(new URL(t.seen[0].url).searchParams.get("page_url"), url);
  }
});

test("a page Chrome won't let HireLoop read sends nothing and says what to do", async () => {
  const t = setup({ refuse: true });
  const reply = await t.press();
  assert.equal(reply.ok, false);
  assert.match(reply.error, /toolbar icon/);
  assert.equal(t.seen.length, 0);
});

function doc(html, url, title) {
  return new JSDOM(`<!doctype html><title>${title}</title>${html}`, { url }).window.document;
}

test("the reader names the job from the page, never from a form step", () => {
  const page = doc("<h1>Backend Intern</h1><p>Python</p>", "https://careers.initech.example/jobs/7", "Backend Intern - Initech");
  assert.equal(jobReader.openJob(page).title, "Backend Intern");
  assert.match(jobReader.pageText(page), /Python/);
  const step = doc("<h1>Create Account</h1>", "https://initech.wd5.myworkdayjobs.com/en-US/careers/job/Remote/Data-Engineer_R123/apply", "Create Account");
  assert.equal(jobReader.openJob(step).title, "Data Engineer");
});

const PROSE = "You will build data services in Python and SQL with a small team. ".repeat(5);
const at = "https://careers.initech.example/jobs/7";

test("the saved text leaves out menus, footers, cookie notices and the form", () => {
  const page = doc(`<header>Sign in Search jobs</header><nav>Home Careers</nav><div id="cookie-banner">Accept cookies</div>
    <main><header><h1>Backend Intern</h1></header><p>${PROSE}</p><ul><li>Python</li><li>SQL</li></ul>
    <form><label>First name</label><input value="Sam"></form></main><aside role="navigation">More jobs</aside><footer>Privacy</footer>
    <script>var tracking = 1</script>`, at, "Backend Intern - Initech");
  const text = jobReader.jobText(page);
  assert.match(text, /^Backend Intern\n/);
  assert.match(text, /Python\nSQL$/);
  assert.doesNotMatch(text, /Sign in|Home|cookies|First name|More jobs|Privacy|tracking/);
});

test("the posting's own data is the description when it names the open job", () => {
  const data = (title) => `<script type="application/ld+json">${JSON.stringify({ "@graph": [{ "@type": "JobPosting", title,
    description: `&lt;p&gt;${PROSE}&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Docker&lt;/li&gt;&lt;/ul&gt;` }] })}</script>`;
  const body = "<h1>Backend Intern</h1><p>Short page.</p>";
  const text = jobReader.jobText(doc(data("Backend Intern") + body, at, "Initech"));
  assert.match(text, /^You will build/);
  assert.match(text, /\nDocker$/);
  assert.doesNotMatch(jobReader.jobText(doc(data("Sales Lead") + body, at, "Initech")), /Docker/);
  assert.doesNotMatch(jobReader.jobText(doc(data("Backend Intern") + data("Backend Intern") + body, at, "Initech")), /Docker/);
});

test("a page built inside one form, or with broken data, still saves its text", () => {
  const page = doc(`<script type="application/ld+json">{oops</script><form><h1>Backend Intern</h1><p>${PROSE}</p></form>`, at, "Initech");
  assert.match(jobReader.jobText(page), /You will build data services/);
});

test("a code in the page's address stays out of the tracker's link", async () => {
  const t = setup({ frames: [{ frameId: 0, result: { ...PAGE, url: `${PAGE.url}?verificationCode=482913` } }] });
  await t.press();
  assert.equal(t.seen[0].body.url, PAGE.url);
});
