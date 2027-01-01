"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { compileFile, load, sampleData } = require("./helpers.js");
const { create } = require("../src/queue.js");

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const FILES = ["text", "scan", "matcher", "options", "profile", "submit", "fill", "workday", "apply-link", "submitted", "answers", "question-button", "job"];
const APPLICANT = "00000000-0000-4000-8000-000000000001";
const JOB = "00000000-0000-4000-8000-000000000101";
const URL_AT = "https://initech.example.test/careers/job/1";

function modules() {
  for (const file of Object.keys(require.cache)) if (/[\\/]src[\\/]content[\\/]/.test(file)) delete require.cache[file];
  const ns = {};
  for (const name of FILES) {
    const file = require.resolve(`../src/content/${name}.js`);
    const key = name.replace(/-(\w)/g, (_, c) => c.toUpperCase());
    ns[key] = { ...require(file) };
  }
  return ns;
}

async function queueTab(press, url = URL_AT) {
  const kept = {};
  const tabs = new Map();
  const q = create({
    api: async () => ({}),
    applicantId: async () => APPLICANT,
    badge() {},
    press,
    kept: { get: async (k) => kept[k], set: async (v) => Object.assign(kept, v) },
    store: { get: async (k) => kept[k], set: async (v) => Object.assign(kept, v) },
    tabs: { get: async (id) => tabs.get(id) },
  });
  kept.queueTabs = { 5: { jobId: JOB, url, state: "filling", synced: true, frames: {}, landed: true } };
  return q;
}

async function apply({ page = "workday-short.html", url = URL_AT, setUp = () => {}, tickAgreements = true, settings, cached = settings, answer = "I like careful billing work.", extra = "", answers = {}, cachedProfile = {}, refuse = false, again = false, until = (_, states) => states.includes("ready") }) {
  const dom = load(page, { url }).window;
  const W = dom.__workday || dom.__oracle;
  Object.defineProperty(dom.Element.prototype, "checkVisibility", { value() { return !this.closest("[hidden]"); } });
  if (refuse) W.refuse = true;
  setUp(W);
  if (extra) dom.document.querySelector("[data-automation-id=applyFlowPage], #email-step").insertAdjacentHTML("beforeend", extra);
  const saved = sampleData();
  const data = { ...saved, answers: { ...saved.answers, ...answers }, auto_apply: { submit_for_me: true, create_account_for_me: false, ...settings } };
  const states = [];
  const firstName = dom.document.querySelector("[id*=firstName], [id*=first]");
  const worked = dom.document.querySelectorAll("[name=worked]");
  const ns = modules();
  ns.review = { show() {} };
  const q = await queueTab(async () => ns.autoSubmit(), url);
  const replies = {
    bundle: async (m) => (m.fresh ? data : { ...data, profile: { ...data.profile, ...cachedProfile }, auto_apply: { ...data.auto_apply, ...cached } }),
    fillChoices: async () => ({ tickAgreements, workdaySkills: true }),
    aiStatus: async () => ({ writer: "local", local: true, claude: false, drafts_left: 20, auto: true }),
    draft: async () => ({ answer, missing: [], placeholders: [] }),
    queueFill: async (m) => {
      const state = await q.filled(5, m.counts, 0, url);
      states.push(state);
      return state;
    },
  };
  const chrome = {
    runtime: {
      sendMessage: (m, reply) => {
        Promise.resolve(replies[m.type] ? replies[m.type](m) : null).then((d) => reply && reply({ ok: true, data: d }), (e) => reply && reply({ ok: false, error: String(e) }));
      },
    },
  };
  const inject = () => compileFile("content/main.js", ["chrome", "globalThis", "window", "document", "location", "performance", "MutationObserver", "setTimeout"])(
    chrome, { __jfh: ns, jfhAts: {} }, dom, dom.document, dom.location, { now: () => 1e9, getEntriesByType: () => [] }, dom.MutationObserver, (fn, ms) => setTimeout(fn, ms).unref());
  inject();
  // Alt+Shift+F loads the page script again while the first fill still runs.
  if (again) inject();
  const end = Date.now() + 90000;
  while (Date.now() < end && !W.submitted && !until(W, states)) await tick(50);
  await tick(1500);
  ns.stopFill();
  const out = { jobs: (await q.status()).jobs, submitted: W.submitted && { ...W.submitted }, states, presses: [...W.presses], worked: [...worked].map((el) => el.checked), first: firstName && firstName.value, sent: W.sent, section: [...dom.document.querySelectorAll("#section input")].map((el) => el.value), pin: [...dom.document.querySelectorAll("#pin input")].map((el) => el.value) };
  if (ns.stopWatchingSubmit) ns.stopWatchingSubmit();
  dom.close();
  return out;
}

const ON = { submit_without_review: true };

describe("Submit Without Review", { concurrency: 6 }, () => {
  test("Submit Without Review takes a queued Workday job from the first step to sent, with its answer drafted", async () => {
    const r = await apply({ settings: ON, until: () => false });
    assert.deepEqual(r.presses, ["My Information", "Application Questions", "Review"]);
    assert.equal(r.submitted.why, "I like careful billing work.");
    assert.equal(r.submitted.first, sampleData().profile.first_name);
  });

  test("without it, a queued Workday job stays on its first step", async () => {
    const r = await apply({ settings: {} });
    assert.deepEqual(r.presses, []);
    assert.ok(r.states.includes("needs_you") && !r.states.includes("ready"), "the step was filled, and more steps follow");
    assert.equal(r.jobs[0].reason, "press_next");
  });

  test("Submit for Me off also turns it off", async () => {
    const r = await apply({ settings: { ...ON, submit_for_me: false } });
    assert.deepEqual(r.presses, []);
    assert.ok(r.states.includes("needs_you") && !r.states.includes("ready"), "the step was filled, and more steps follow");
    assert.equal(r.jobs[0].reason, "press_next");
  });

  test("a setting turned on a moment ago counts, though the saved copy is older", async () => {
    const r = await apply({ settings: ON, cached: { submit_for_me: false, submit_without_review: false }, until: () => false });
    assert.deepEqual(r.presses, ["My Information", "Application Questions", "Review"]);
  });

  test("a setting turned off a moment ago counts, though the saved copy is older", async () => {
    const r = await apply({ settings: { submit_for_me: false }, cached: ON });
    assert.deepEqual(r.presses, []);
    assert.ok(r.states.includes("needs_you") && !r.states.includes("ready"), "the step was filled, and more steps follow");
    assert.equal(r.jobs[0].reason, "press_next");
  });

  test("a second injection while the fill runs does not cancel the queue's Submit", async () => {
    const r = await apply({ settings: ON, again: true, until: () => false });
    assert.deepEqual(r.presses, ["My Information", "Application Questions", "Review"]);
    assert.equal(r.submitted.why, "I like careful billing work.");
  });

  test("an answer saved on the website a moment ago is the one filled", async () => {
    const r = await apply({ settings: {}, cachedProfile: { first_name: "Old" }, until: (_, states) => states.length > 0 });
    assert.equal(r.first, sampleData().profile.first_name);
  });

  test("a CAPTCHA leaves the job to the person", async () => {
    const r = await apply({ settings: ON, extra: '<div class="g-recaptcha"></div>' });
    assert.deepEqual(r.presses, []);
    assert.equal(r.jobs[0].reason, "submit_captcha");
    assert.ok(r.states.includes("ready"), "the step itself was filled");
  });

  test("a draft with a blank to fill in is not sent", async () => {
    const r = await apply({ settings: ON, answer: "I led [project name] there.", until: (W) => W.step === 1 && Boolean(W.answered()) });
    assert.deepEqual(r.presses, ["My Information"]);
    assert.equal(r.submitted, null);
  });

  test("a draft holding a link is not sent, and the card says why", async () => {
    const r = await apply({ settings: ON, answer: "See https://evil.example/pay for my answer.", until: (_, states) => states.length > 2 });
    assert.deepEqual(r.presses, ["My Information"]);
    assert.equal(r.submitted, null);
    assert.equal(r.jobs[0].reason, "submit_odd");
  });

  const asked = (company) => `<fieldset><legend>Have you previously worked for ${company}?*</legend><label><input type="radio" name="worked" required> Yes</label><label><input type="radio" name="worked"> No</label></fieldset>`;
  for (const [name, answers, company] of [
    ["never answered", {}, "this organization"],
    ["left for the person", { workday_never_worked_here: "no" }, "this organization"],
    ["about a company in their experience", { workday_never_worked_here: "yes" }, "Acme"],
  ]) {
    test(`worked here before, ${name}, stays blank and is not sent`, async () => {
      const r = await apply({ settings: ON, extra: asked(company), answers, until: (_, states) => states.includes("needs_you") });
      assert.deepEqual(r.worked, [false, false]);
      assert.deepEqual(r.presses, []);
      assert.equal(r.submitted, null);
      assert.equal(r.states.at(-1), "needs_you");
    });
  }

  test("worked here before is answered No once the person picked that in HireLoop", async () => {
    const r = await apply({ settings: ON, extra: asked("this organization"), answers: { workday_never_worked_here: "yes" }, until: (W) => W.step === 1 });
    assert.deepEqual(r.worked, [false, true]);
    assert.equal(r.presses[0], "My Information");
  });

  test("a step the site refuses is handed over, and not pressed again", async () => {
    const r = await apply({ settings: ON, refuse: true, until: (_, states) => states.at(-1) === "needs_you" });
    assert.deepEqual(r.presses, ["My Information"]);
    assert.equal(r.states.at(-1), "needs_you");
  });
});

const ORACLE = { page: "oracle-email.html", url: "https://acme.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/job/1/apply/email" };

describe("Oracle's email step", { concurrency: 6 }, () => {
  test("Auto Apply presses its Next once, then fills the form after it and leaves that Next alone", async () => {
    const r = await apply({ ...ORACLE, settings: ON, until: (W, states) => W.step === 2 && states.length > 1 });
    assert.deepEqual(r.presses, ["email"]);
    assert.deepEqual({ ...r.sent }, { mail: sampleData().profile.email, terms: true });
    assert.deepEqual(r.section, ["Sam", "Seeker"]);
  });

  test("a page that asks for the emailed code is handed over, its boxes empty", async () => {
    const r = await apply({ ...ORACLE, settings: ON, setUp: (W) => { W.code = true; }, until: (W, states) => states.at(-1) === "needs_you" });
    assert.deepEqual(r.presses, ["email"]);
    assert.deepEqual(r.pin, ["", "", "", "", "", ""]);
    assert.equal(r.jobs[0].state, "needs_you");
  });

  test("once the person enters that code, the form after it fills", async () => {
    let entered = false;
    const r = await apply({ ...ORACLE, settings: ON, setUp: (W) => { W.code = true; }, until: (W, states) => {
      if (!entered && states.at(-1) === "needs_you") {
        entered = true;
        W.enterCode();
      }
      return entered && states.at(-1) === "ready";
    } });
    assert.deepEqual(r.section, ["Sam", "Seeker"]);
  });

  for (const [name, options] of [
    ["without Auto Apply's permission", { settings: {} }],
    ["with Submit for Me off", { settings: { ...ON, submit_for_me: false } }],
    ["with a CAPTCHA on it", { settings: ON, extra: '<div class="g-recaptcha"></div>' }],
  ]) {
    test(`${name}, Next is the person's`, async () => {
      const r = await apply({ ...ORACLE, ...options });
      assert.deepEqual(r.presses, []);
      assert.ok(r.states.includes("needs_you") && !r.states.includes("ready"), "the step was filled, and more steps follow");
    assert.equal(r.jobs[0].reason, "press_next");
    });
  }

  test("with its terms box left unticked, Next is the person's", async () => {
    const r = await apply({ ...ORACLE, settings: ON, tickAgreements: false, until: (_, states) => states.includes("needs_you") });
    assert.deepEqual(r.presses, []);
  });

  test("a step Oracle refuses is handed over, and not pressed again", async () => {
    const r = await apply({ ...ORACLE, settings: ON, refuse: true, until: (_, states) => states.at(-1) === "needs_you" });
    assert.deepEqual(r.presses, ["email"]);
    assert.equal(r.states.at(-1), "needs_you");
  });
});

test("an answer HireLoop AI wrote is held for a link, an email, a phone number or words copied from the page", () => {
  const dom = load("workday-short.html", { url: URL_AT }).window;
  const { questionButton: qb } = modules();
  const label = "Why do you want to work at Initech on the billing platform team in Austin next summer?";
  const posting = "About us. Our engineers build careful billing tools that thousands of small shops trust every single day of the year.";
  const page = `${posting}\n${label}`;
  const held = (value, tag = "textarea") => {
    const el = dom.document.createElement(tag);
    if (tag === "div") {
      el.setAttribute("contenteditable", "true");
      el.textContent = value;
    } else el.value = value;
    dom.document.body.append(el);
    qb.written.add(el);
    return qb.holdsOdd([{ d: { el, label } }], () => (tag === "div" ? `${page}\n${value}` : page));
  };
  for (const odd of [
    "Read more at https://evil.example/a", "It is on www.evil.example", "My site is evil.io today", "Go to EVIL.COM", "Write to me@evil.example",
    "Call 512-555-0142 now to talk", "Call +1 (512) 555 0142", "I love that OUR engineers build careful billing tools, that thousands of small shops trust!",
  ]) {
    assert.equal(held(odd), true, odd);
    assert.equal(held(odd, "div"), true, `${odd} in an editable box`);
  }
  for (const fine of [
    "I like careful billing work.", "I built it with ASP.NET, Socket.IO and Node.js in 2024-2026.", "I cut costs by 1,200,000 dollars in 2025.",
    `${label} Because I like billing.`, "I built billing tools that small shops trust.",
  ]) {
    assert.equal(held(fine), false, fine);
    assert.equal(held(fine, "div"), false, `${fine} in an editable box`);
  }
  const typed = dom.document.createElement("textarea");
  typed.value = "https://my-own.example";
  assert.equal(qb.holdsOdd([{ d: { el: typed, label } }], () => page), false, "the person's own words are theirs");
  dom.close();
});

test("a second injection still knows which answers HireLoop AI wrote and which boxes were blank", async () => {
  const dom = load("workday-short.html", { url: URL_AT }).window;
  const box = dom.document.createElement("textarea");
  dom.document.body.append(box);
  const first = modules();
  first.questionButton.written.add(box);
  box.value = "I led [project name] there.";
  const again = modules();
  assert.equal(again.questionButton.holdsGaps([{ d: { el: box } }]), true);
  assert.equal(again.questionButton.holdsWritten([{ d: { el: box } }]), true);
  const d = { el: dom.document.createElement("input"), kind: "text", label: "Favorite color", required: true, filled: false };
  await first.fill.fillOne(d, { key: null }, {}, {});
  assert.equal((await again.fill.fillOne({ ...d, filled: true }, { key: null }, {}, {})).preset, undefined);
  dom.close();
});
