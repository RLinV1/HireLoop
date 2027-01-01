"use strict";

// Auto Apply's Submit for me and terms boxes (src/content/submit.js,
// src/queue.js): which boxes are ticked for the applicant, which forms may
// have their Submit pressed, and the queue pressing it once, only for a
// Ready tab with one form, and showing Needs you when the page never says
// the application went in.
const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const submit = require("../src/content/submit.js");
const { fillAll, countLeft } = require("../src/content/fill.js");
const { scan } = require("../src/content/scan.js");
const { buildFacts } = require("../src/content/profile.js");
const { create, submitFrame } = require("../src/queue.js");
const { load, sampleData } = require("./helpers.js");

const APPLICANT = "00000000-0000-4000-8000-000000000001";
const JOB = "00000000-0000-4000-8000-000000000101";

function page(html, url = "https://jobs.example.test/apply") {
  const dom = new JSDOM(`<!doctype html><body>${html}</body>`, { url, pretendToBeVisual: true });
  if (!dom.window.CSS || !dom.window.CSS.escape) dom.window.CSS = { escape: (s) => String(s).replace(/["\\]/g, "\\$&") };
  globalThis.CSS = dom.window.CSS;
  return dom.window.document;
}

test("only boxes that accept the site's terms, privacy policy or data processing are tickable", () => {
  for (const label of [
    "I agree to the privacy policy",
    "I consent to the Terms and Conditions",
    "I have read and accept the Terms of Use and Privacy Notice",
    "I consent to the processing of my personal data for this application",
    "I acknowledge the Candidate Privacy Notice",
    "I agree to the GDPR data processing statement",
  ]) assert.equal(submit.termsBox(label), true, label);
  for (const label of [
    "I certify that the information above is true and complete",
    "I am authorized to work in the United States and agree to the terms",
    "I am 18 years of age or older",
    "I consent to a background check",
    "I agree to receive SMS messages about my application",
    "Keep me informed about future opportunities (privacy policy)",
    "Join our talent community",
    "I wish to self-identify as a veteran",
    "By typing my name I sign this application and accept the terms",
    "I understand",
    "I agree to share my data with third parties",
    "I agree to the privacy policy and consent to be contacted by phone about other roles",
    "I accept the terms and agree to receive calls from an autodialer",
  ]) assert.equal(submit.termsBox(label), false, label);
});

test("a fill ticks the privacy box, reports it, and leaves the certify box alone", async () => {
  const doc = page(`<form>
    <label>First name <input id="fn" name="first_name"></label>
    <label><input type="checkbox" id="terms" required> I agree to the privacy policy</label>
    <label><input type="checkbox" id="cert" required> I certify that my answers are true</label>
    <label><input type="checkbox" id="sms"> I agree to receive SMS updates</label>
  </form>`);
  const results = await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  assert.equal(doc.getElementById("terms").checked, true);
  assert.equal(doc.getElementById("cert").checked, false);
  assert.equal(doc.getElementById("sms").checked, false);
  const counts = countLeft(results, null);
  assert.deepEqual(counts.ticked, ["I agree to the privacy policy"]);
  assert.equal(counts.needs, 1, "the required certify box is still the applicant's");
  const row = results.find((r) => r.d.el.id === "terms");
  assert.equal(row.status, "review", "a ticked box is shown in the review, to untick if they disagree");
});

const agreement = (html) => page(`<form>${html}</form>`);
const fillAgreements = (doc, extra = {}) => fillAll(scan(doc), { disability_status: "no" }, { wait: () => Promise.resolve(), ...extra });

test("a company named Partners does not make its terms box an opt-in", async () => {
  const doc = agreement(`<label for="t">I accept the Terms and Conditions for submitting an application with Cerity Partners.*</label><input type="checkbox" id="t" aria-required="true">`);
  await fillAgreements(doc);
  assert.equal(doc.getElementById("t").checked, true);
  assert.equal(submit.termsBox("I accept the terms and agree that Acme may share my details with its partners"), false);
});

const TEXTS = "Do you consent to receiving text communications related to your job application via SMS from Cerity Partners? Message and data rates may apply. Reply STOP to opt out.";
test("a box to get texts about this application is ticked, marketing texts are not", async () => {
  const doc = agreement(`<fieldset><legend>${TEXTS}</legend><label><input type="checkbox" id="sms"> I agree</label></fieldset>
    <fieldset><legend>Do you consent to receiving marketing texts and job alerts from Cerity Partners?</legend><label><input type="checkbox" id="ads"> I agree</label></fieldset>`);
  const results = await fillAgreements(doc);
  assert.equal(doc.getElementById("sms").checked, true);
  assert.equal(doc.getElementById("ads").checked, false);
  assert.equal(results.find((r) => (r.d.els || [r.d.el]).concat((r.d.options || []).map((o) => o.el)).includes(doc.getElementById("sms"))).status, "review");
});

test("a required agreement on a sign-up page is ticked, a required fact is not", async () => {
  const doc = agreement(`<label><input type="checkbox" id="a" required> I agree to receive emails about my account</label>
    <label><input type="checkbox" id="b"> I agree to receive emails about offers</label>
    <label><input type="checkbox" id="c" required> I certify that I am authorized to work in the United States</label>
    <label><input type="checkbox" id="d" required> I do not agree to the processing of my data</label>`);
  await fillAgreements(doc);
  assert.deepEqual(["a", "b", "c", "d"].map((id) => doc.getElementById(id).checked), [true, false, false, false]);
});

test("with Tick Agreement Boxes off, every agreement is left to the person", async () => {
  const doc = agreement(`<label><input type="checkbox" id="t" required> I agree to the privacy policy</label>
    <label for="s">I have read and understand and I agree to the above*</label><select id="s" required><option value="">Select</option><option>Yes</option><option>No</option></select>`);
  const results = await fillAgreements(doc, { tickAgreements: false });
  assert.equal(doc.getElementById("t").checked, false);
  assert.equal(doc.getElementById("s").value, "");
  assert.deepEqual(results.map((r) => r.status), ["needs", "needs"]);
});

test("an agreement asked as a list is answered Yes, a fact or a refusal is not", async () => {
  const list = (id, label) => `<label for="${id}">${label}*</label><select id="${id}" required><option value="">Select</option><option>Yes</option><option>No</option></select>`;
  const doc = agreement(list("a", "I have read and understand and I agree to the above") + list("b", "I agree that I have never been convicted of a felony") + list("c", "I certify my answers are true"));
  const results = await fillAgreements(doc);
  assert.deepEqual(["a", "b", "c"].map((id) => doc.getElementById(id).value), ["Yes", "", ""]);
  assert.equal(results[0].status, "review");
});

test("terms boxes are ticked by default", async () => {
  const doc = page(`<form><label><input type="checkbox" id="terms" required> I agree to the privacy policy</label></form>`);
  await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  assert.equal(doc.getElementById("terms").checked, true);
});

test("the common wordings of a terms box are ticked, a keep-me-signed-in box never", async () => {
  const words = [
    "I have received the Boeing Applicant Privacy Notice.",
    "I have read the Privacy Notice",
    "I acknowledge the Privacy Notice",
    "I accept the terms and conditions",
    "Yes, I have read and consent to the terms and conditions*",
    "By checking this box I acknowledge the Applicant Privacy Policy",
  ];
  const never = ["Keep me signed in", "Remember me (see our privacy policy)", "Stay logged in and accept the terms"];
  for (const [list, ticked] of [[words, true], [never, false]]) {
    for (const label of list) {
      for (const required of ["", "required"]) {
        const doc = page(`<form><label><input type="checkbox" id="box" ${required}> ${label}</label></form>`);
        await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
        assert.equal(doc.getElementById("box").checked, ticked, `${label} ${required}`);
      }
    }
  }
});

test("a box that certifies only having read and accepted the terms is an agreement, one that certifies a fact is not", () => {
  const { agreementBox } = require("../src/content/submit.js");
  for (const [label, want] of [
    ["I certify that I have read, fully understand and accept all terms of the foregoing statement.*", true],
    ["I hereby certify that I have read and agree to the Terms and Conditions", true],
    ["I certify that I have read and accept the terms, and that my answers are true", false],
    ["I certify that I have read the terms", false],
    ["I certify that the information above is true and complete", false],
    ["I certify that I have read and accept the terms and the background check", false],
  ]) assert.equal(agreementBox(label, null, true), want, label);
});

test("a bare I agree is ticked only when the words around it are about terms or privacy", async () => {
  for (const [around, ticked] of [
    ["Read our Privacy Policy before you continue.", true],
    ["By continuing you accept the Terms of Use.", true],
    ["The hours are nine to five, weekends included.", false],
    ["I certify my answers are true and accept the terms.", false],
    ["", false],
  ]) {
    for (const bare of ["I agree", "I accept*"]) {
      const doc = page(`<form><div><p>${around}</p><label><input type="checkbox" id="box" required> ${bare}</label></div></form>`);
      await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
      assert.equal(doc.getElementById("box").checked, ticked, `${bare}: ${around}`);
    }
  }
});

test("the saved Greenhouse form's privacy box is ticked, and its reCAPTCHA keeps Submit the applicant's", async () => {
  const dom = load("greenhouse-like.html", { url: "https://boards.greenhouse.io/acme/jobs/1" });
  const doc = dom.window.document;
  await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  assert.equal(doc.getElementById("consent").checked, true);
  assert.equal(submit.blocked(doc), "bot_check");
  assert.equal(submit.canSubmit(doc), false);
  let sent = 0;
  doc.addEventListener("submit", (e) => { sent++; e.preventDefault(); });
  assert.equal(submit.pressSubmit(doc), false);
  assert.equal(sent, 0);
});

test("a Workday form's steps keep its Submit the applicant's", () => {
  const doc = page(`<form><button type="submit">Submit</button></form>`, "https://acme.wd5.myworkdayjobs.com/en-US/careers/job/X_R1/apply/applyManually");
  assert.equal(submit.blocked(doc), "steps");
  assert.equal(submit.pressSubmit(doc), false);
  const elsewhere = page(`<form><button type="submit">Submit</button><button data-automation-id="pageFooterNextButton">Next</button></form>`);
  assert.equal(submit.blocked(elsewhere), "steps");
});

test("one final Submit with nothing of the applicant's is pressed, and only then", () => {
  const ok = page(`<form id="f"><input name="a"><button type="submit">Submit Application</button></form>`);
  let sent = 0;
  ok.getElementById("f").addEventListener("submit", (e) => { sent++; e.preventDefault(); });
  let armed = 0;
  assert.equal(submit.pressSubmit(ok, () => armed++), true);
  assert.equal(sent, 1);
  assert.equal(armed, 1, "the submit watch starts before the press");

  const inForm = page(`<form id="f"><input name="a"><button type="submit">Apply</button></form>`);
  inForm.getElementById("f").addEventListener("submit", (e) => { sent++; e.preventDefault(); });
  assert.equal(submit.pressSubmit(inForm), true, "an Apply button inside the form is its Submit");

  const cases = {
    two: `<form><button type="submit">Submit</button><button type="submit">Submit application</button></form>`,
    next: `<form><button type="submit">Next</button></form>`,
    account: `<form><input type="password"><button type="submit">Submit</button></form>`,
    captcha: `<form><div class="h-captcha" data-sitekey="x"></div><button type="submit">Submit</button></form>`,
    frame: `<form><iframe src="https://www.google.com/recaptcha/api2/anchor"></iframe><button type="submit">Submit</button></form>`,
    disabled: `<form><button type="submit" disabled>Submit</button></form>`,
    hidden: `<form><button type="submit" style="display:none">Submit</button></form>`,
    linkedin: `<form><button type="button">Apply with LinkedIn</button></form>`,
    posting: `<h1>Backend Intern</h1><button type="button">Apply now</button><form><input name="a"><button type="button">Next</button></form>`,
  };
  for (const [name, html] of Object.entries(cases)) {
    const doc = page(html);
    let n = 0;
    doc.addEventListener("submit", (e) => { n++; e.preventDefault(); });
    assert.equal(submit.pressSubmit(doc), false, name);
    assert.equal(n, 0, name);
  }
});

test("submitFrame: only the one frame with a form, when it says Submit can be pressed", () => {
  assert.equal(submitFrame({ 0: { total: 9, submit: true } }), 0);
  assert.equal(submitFrame({ 0: { total: 0 }, 3: { total: 9, submit: true } }), 3);
  assert.equal(submitFrame({ 0: { total: 4, submit: true }, 3: { total: 9, submit: true } }), null);
  assert.equal(submitFrame({ 0: { total: 9, submit: false } }), null);
  assert.equal(submitFrame({}), null);
});

function world(kept = {}) {
  const calls = [];
  const store = {};
  const tabs = new Map();
  const presses = [];
  const badges = [];
  let queued = true;
  const deps = {
    api: async (path, options = {}) => {
      calls.push({ path, method: options.method || "GET", body: options.body });
      if (path.includes("/applications/next")) {
        if (!queued) return null;
        queued = false;
        return { job: { id: JOB, title: "Role", company: "Co", apply_url: "https://jobs.lever.co/co/00000000-0000-4000-8000-0000000000aa/apply" }, stage: "queued" };
      }
      return { job_id: JOB, stage: "x" };
    },
    applicantId: async () => APPLICANT,
    signedIn: async () => true,
    permitted: async () => true,
    inject: async () => {},
    press: async (tabId, frameId) => {
      presses.push({ tabId, frameId });
      return true;
    },
    tabs: {
      create: async ({ url }) => {
        const tab = { id: 100 + tabs.size, url, status: "loading" };
        tabs.set(tab.id, tab);
        return tab;
      },
      get: async (id) => tabs.get(id),
      update: async (id) => tabs.get(id),
      remove: async (id) => tabs.delete(id),
    },
    windows: { update: async () => ({}) },
    kept: { get: async (k) => kept[k], set: async (v) => Object.assign(kept, v) },
    store: { get: async (k) => store[k], set: async (v) => Object.assign(store, v) },
    badge: (tabId, text, title) => badges.push({ tabId, text, title }),
  };
  return { q: create(deps), kept, calls, presses, badges, deps, tabs };
}

test("a Ready queue tab gets its Submit pressed once, with the ticked boxes sent to the server", async () => {
  const w = world();
  await w.q.open({});
  const [tab] = w.tabs.keys();
  const page = "https://jobs.lever.co/co/00000000-0000-4000-8000-0000000000aa/apply";
  const counts = { total: 9, needs: 0, questions: 0, account: false, submit: true, ticked: ["I agree to the privacy policy"] };
  assert.equal(await w.q.filled(tab, counts, 0, page), "ready");
  assert.deepEqual(w.presses, [{ tabId: tab, frameId: 0 }]);
  const put = w.calls.find((c) => c.method === "PUT");
  assert.deepEqual(put.body, { state: "ready", ticked: ["I agree to the privacy policy"] });
  // The same report again never presses twice.
  await w.q.filled(tab, counts, 0, page);
  assert.equal(w.presses.length, 1);
  assert.ok(w.badges.some((b) => b.text === "↑"));
});

test("a Submit that wasn't pressed is tried again on the next report, but not when the answer is lost", async () => {
  for (const [first, times] of [[() => false, 2], [() => { throw new Error("The page went away"); }, 1], [() => null, 1]]) {
    const w = world();
    let asked = 0;
    w.deps.press = async () => (++asked === 1 ? first() : true);
    await w.q.open({});
    const [tab] = w.tabs.keys();
    const counts = { total: 9, needs: 0, questions: 0, account: false, submit: true };
    const page = "https://jobs.lever.co/co/00000000-0000-4000-8000-0000000000aa/apply";
    await w.q.filled(tab, counts, 0, page);
    await w.q.filled(tab, counts, 0, page);
    await w.q.filled(tab, counts, 0, page);
    assert.equal(asked, times);
  }
});

test("a Needs you tab, or a form that can't be submitted for the applicant, is never pressed", async () => {
  const w = world();
  await w.q.open({});
  const [tab] = w.tabs.keys();
  const page = "https://jobs.lever.co/co/00000000-0000-4000-8000-0000000000aa/apply";
  assert.equal(await w.q.filled(tab, { total: 9, needs: 1, questions: 0, submit: true }, 0, page), "needs_you");
  assert.equal(await w.q.filled(tab, { total: 9, needs: 0, questions: 0, submit: false }, 0, page), "ready");
  assert.deepEqual(w.presses, []);
});

test("a pressed Submit the page never confirms shows Needs you, here and on the server", async () => {
  const w = world();
  await w.q.open({});
  const [tab] = w.tabs.keys();
  const page = "https://jobs.lever.co/co/00000000-0000-4000-8000-0000000000aa/apply";
  await w.q.filled(tab, { total: 9, needs: 0, questions: 0, submit: true }, 0, page);
  assert.equal(await w.q.stuck(tab), "needs_you");
  const puts = w.calls.filter((c) => c.method === "PUT").map((c) => c.body.state);
  assert.deepEqual(puts, ["ready", "needs_you"]);
  assert.deepEqual((await w.q.status()).jobs, [{ jobId: JOB, state: "needs_you", reason: "submit_unsure" }]);
  assert.equal(await w.q.filled(tab, { total: 0, needs: 0, questions: 0 }, 0, page), "needs_you");
  assert.equal((await w.q.status()).jobs[0].reason, "submit_unsure", "the page loading again keeps the reason");
  // A tab the queue never pressed can't be marked stuck by a page.
  const v = world();
  await v.q.open({});
  const [other] = v.tabs.keys();
  await v.q.filled(other, { total: 9, needs: 0, questions: 0, submit: false }, 0, page);
  assert.equal(await v.q.stuck(other), null);
});

test("a job whose Submit was pressed is not pressed again in a new tab, even after Chrome restarts", async () => {
  const page = "https://jobs.lever.co/co/00000000-0000-4000-8000-0000000000aa/apply";
  const counts = { total: 9, needs: 0, questions: 0, submit: true };
  const w = world();
  await w.q.open({});
  await w.q.filled([...w.tabs.keys()][0], counts, 0, page);
  assert.equal(w.presses.length, 1);

  const again = world(w.kept);
  await again.q.open({});
  const [tab] = again.tabs.keys();
  assert.equal(await again.q.filled(tab, counts, 0, page), "needs_you");
  assert.deepEqual(again.presses, []);
  assert.deepEqual((await again.q.status()).jobs, [{ jobId: JOB, state: "needs_you", reason: "submit_unsure" }]);
  assert.deepEqual(again.calls.filter((c) => c.method === "PUT").map((c) => c.body.state), ["needs_you"]);
});

test("Submit is left alone when the press can't be written down first", async () => {
  const w = world();
  w.deps.kept.set = async () => { throw new Error("full"); };
  await w.q.open({});
  const counts = { total: 9, needs: 0, questions: 0, submit: true };
  assert.equal(await w.q.filled([...w.tabs.keys()][0], counts, 0, "https://jobs.lever.co/co/00000000-0000-4000-8000-0000000000aa/apply"), "ready");
  assert.deepEqual(w.presses, []);
});

test("a Submit that wasn't pressed, or went in, is not remembered", async () => {
  const page = "https://jobs.lever.co/co/00000000-0000-4000-8000-0000000000aa/apply";
  const counts = { total: 9, needs: 0, questions: 0, submit: true };
  const not = world();
  not.deps.press = async () => false;
  await not.q.open({});
  await not.q.filled([...not.tabs.keys()][0], counts, 0, page);
  assert.deepEqual(not.kept.pressedJobs, []);

  const sent = world();
  await sent.q.open({});
  const [tab] = sent.tabs.keys();
  await sent.q.filled(tab, counts, 0, page);
  assert.equal(sent.kept.pressedJobs.length, 1);
  assert.equal(await sent.q.submitted(tab), true);
  assert.deepEqual(sent.kept.pressedJobs, []);
});

test("a pressed form that comes back on a new page shows Needs you, and is never pressed again", async () => {
  const w = world();
  await w.q.open({});
  const [tab] = w.tabs.keys();
  const page = "https://jobs.lever.co/co/00000000-0000-4000-8000-0000000000aa/apply";
  const counts = { total: 9, needs: 0, questions: 0, submit: true };
  assert.equal(await w.q.filled(tab, counts, 0, page), "ready");
  assert.equal(w.presses.length, 1);
  // The form's page loaded again and was filled again.
  assert.equal(await w.q.filled(tab, counts, 0, page), "needs_you");
  assert.equal(w.presses.length, 1);
  assert.deepEqual(w.calls.filter((c) => c.method === "PUT").map((c) => c.body.state), ["ready", "needs_you"]);
});


test("a box the person unticked after HireLoop ticked it stays unticked", async () => {
  const doc = page(`<form><label><input type="checkbox" id="box" required> I agree to the privacy policy</label></form>`);
  const run = () => fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  await run();
  doc.getElementById("box").checked = false;
  const [row] = await run();
  assert.equal(doc.getElementById("box").checked, false);
  assert.equal(row.status, "needs");
});

test("a refusal, a marketing opt-in or a fact about the person's history is never a terms box", () => {
  for (const label of [
    "I do not consent to the processing of my personal data",
    "I do not consent to the processing of my personal data. I may withdraw this at any time",
    "I authorize Acme to obtain a consumer report under the terms of the FCRA",
    "I authorize Acme to contact my employer and I accept the terms",
    "I authorize my former employers to release my personal information for use by Acme under its privacy policy",
    "I authorize Acme to collect personal information from my previous employers, as its privacy policy describes",
    "I give my authorization to verify my personal information under the privacy policy",
    "I authorize Acme to verify my personal information and use it under its privacy policy",
    "Tick this box if you do not agree to the processing of your personal data",
    "If you do not agree to the processing of your personal data, tick this box",
    "I agree that I may withdraw my consent at any time and do not agree to the terms",
    "I have the right to work in the UK and accept the privacy notice",
    "I confirm that I meet the minimum requirements and accept the terms",
    "Please join our mailing list. Privacy Policy applies",
    "I want to hear about new roles. See our Privacy Notice",
    "I don’t agree to the privacy policy",
    "I opt out of the sale of my personal information",
    "I opt-out of the collection of my personal information",
    "I decline the terms and conditions",
    "I object to the processing of my data",
    "I withdraw my consent to the privacy policy",
    "I agree to receive emails from Acme as described in the Privacy Policy",
    "Email me job recommendations. I accept the terms",
    "Send me the newsletter and I accept the Privacy Notice",
    "I agree to the privacy policy and to be contacted about new jobs",
    "I confirm I have read the terms and have never worked for Acme",
    "I accept the terms and have not been convicted of a felony",
    "I accept the privacy policy. I was previously employed here",
    `I agree to the privacy policy. ${"We keep your records safe. ".repeat(15)}I certify my answers are true.`,
    `I agree to the privacy policy. ${"We keep your records safe. ".repeat(400)}`,
  ]) assert.equal(submit.termsBox(label), false, label.slice(0, 100));
  for (const label of [
    "I have read and agree to the Privacy Notice",
    "I consent to the processing of my personal data. I may withdraw my consent at any time",
    "I accept the privacy policy, and know I have the right to withdraw my consent",
    "I have read the Terms of Use. If you do not agree, do not apply",
    "I authorize Acme to collect and process my personal data",
    "I authorize the processing of my personal data",
    "I acknowledge that my personal data will be processed",
    "Yes, I have read and consent to the terms and conditions",
    "I agree to the privacy policy and understand I may be contacted about this application",
    "I consent to the processing of my personal data so you can contact me about this application",
    "I consent to the processing of my personal data for employment purposes",
    `I agree to the privacy policy. ${"We keep your records safe. ".repeat(20)}`,
  ]) assert.equal(submit.termsBox(label), true, label.slice(0, 100));
});

test("a long terms label is judged whole and reported cut", async () => {
  const long = `I agree to the privacy policy. ${"We keep your records safe. ".repeat(20)}`;
  const boxes = (label) => page(`<form><label><input type="checkbox" id="box" required> ${label}</label></form>`);
  const good = boxes(long);
  const [row] = await fillAll(scan(good), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  assert.equal(row.ticked.length, submit.MAX_LABEL);
  const bad = boxes(`${long} I certify my answers are true.`);
  await fillAll(scan(bad), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  assert.equal(bad.getElementById("box").checked, false);
});

test("an unticked box stays unticked when a later Fill injects the files afresh", async () => {
  const doc = page(`<form><label><input type="checkbox" id="box" required> I agree to the privacy policy</label></form>`);
  const run = (fill) => fill.fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  await run(require("../src/content/fill.js"));
  doc.getElementById("box").checked = false;
  delete require.cache[require.resolve("../src/content/fill.js")];
  const [row] = await run(require("../src/content/fill.js"));
  assert.equal(doc.getElementById("box").checked, false);
  assert.equal(row.status, "needs");
});

test("a tab filled again after HireLoop restarted waits for the applicant's own Submit", async () => {
  const w = world();
  await w.q.open({});
  const [tab] = w.tabs.keys();
  const all = await w.deps.store.get("queueTabs");
  await w.deps.store.set({ queueTabs: { ...all, [tab]: { ...all[tab], refilled: true } } });
  const page = "https://jobs.lever.co/co/00000000-0000-4000-8000-0000000000aa/apply";
  const counts = { total: 9, needs: 0, questions: 0, account: false, submit: true };
  assert.equal(await w.q.filled(tab, counts, 0, page), "ready");
  assert.deepEqual(w.presses, []);
});

const STEP = (words, more = "") => `<div data-automation-id="applyFlowPage"><h3 data-automation-id="pageHeader">My Information</h3><input id="a" value="Sam">${more}<button data-automation-id="bottom-navigation-next-button">${words}</button></div>`;

test("Submit Without Review moves a Workday step on, once, and never on a page that needs the person", () => {
  const doc = page(STEP("Save and Continue"));
  let clicks = 0;
  doc.querySelector("button").addEventListener("click", () => clicks++);
  assert.equal(submit.pressNext(doc), true);
  assert.equal(clicks, 1);
  assert.equal(submit.pressNext(doc), false, "the same step is never pressed twice");
  assert.equal(clicks, 1);
  doc.querySelector("h3").textContent = "My Experience";
  assert.equal(submit.pressNext(doc), true);
  for (const more of ['<div class="g-recaptcha"></div>', '<input type="password">', '<input autocomplete="one-time-code">', "<label>Verification code <input></label>"]) {
    assert.equal(submit.canContinue(page(STEP("Save and Continue", more))), false, more);
  }
  for (const words of ["Submit", "Back", "Withdraw", "Delete"]) assert.equal(submit.canContinue(page(STEP(words))), false, words);
  assert.equal(submit.canContinue(page("<form><button>Next</button></form>")), false, "only Workday's own button");
});

const EMAIL = (next, more = "") => `<form><label>Email Address <input type="email" value="sam@example.com"></label>${more}<footer><button type="button" data-qa="emailVerificationCancelButton">Cancel</button>${next}</footer></form>`;

test("Oracle's email step is moved on once, and never on a page that needs the person", () => {
  const doc = page(EMAIL('<button type="submit">Next</button>'));
  let clicks = 0;
  doc.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); clicks++; });
  assert.equal(submit.pressNext(doc), true);
  assert.equal(submit.pressNext(doc), false, "never pressed twice");
  assert.equal(clicks, 1);
  for (const more of ['<div class="h-captcha"></div>', '<input type="password">', '<input autocomplete="one-time-code">']) {
    assert.equal(submit.canContinue(page(EMAIL('<button type="submit">Next</button>', more))), false, more);
  }
  for (const next of ['<button type="submit" disabled>Next</button>', '<button type="submit">Submit</button>', '<button type="button">Next</button>', '<button type="submit">Next</button><button type="submit">Next</button>']) {
    assert.equal(submit.canContinue(page(EMAIL(next))), false, next);
  }
  assert.equal(submit.canContinue(page('<form><button type="submit">Next</button></form>')), false, "a later step has no email form");
});

test("a Workday Submit is pressed only with Submit Without Review", () => {
  const doc = page(STEP("Submit"));
  let clicks = 0;
  doc.querySelector("button").addEventListener("click", () => clicks++);
  assert.equal(submit.canSubmit(doc), false);
  assert.equal(submit.pressSubmit(doc), false);
  assert.equal(submit.canSubmit(doc, true), true);
  assert.equal(submit.pressSubmit(doc, undefined, true), true);
  assert.equal(clicks, 1);
  assert.equal(submit.canSubmit(page(STEP("Submit", '<div class="h-captcha"></div>')), true), false);
  assert.equal(submit.canSubmit(page(STEP("Submit", '<input autocomplete="one-time-code">')), true), false);
});

test("a Needs you tab whose last answer arrives later is submitted once", async () => {
  const w = world();
  await w.q.open({});
  const [tab] = w.tabs.keys();
  const at = "https://jobs.lever.co/co/00000000-0000-4000-8000-0000000000aa/apply";
  assert.equal(await w.q.filled(tab, { total: 9, needs: 0, questions: 1, account: false, submit: true }, 0, at), "needs_you");
  assert.deepEqual(w.presses, []);
  assert.equal(await w.q.filled(tab, { total: 9, needs: 0, questions: 0, account: false, submit: true }, 0, at), "ready");
  assert.equal(w.presses.length, 1);
});

test("a box HireLoop ticked is not taken for the person typing", async () => {
  const doc = page('<form><label>First name <input id="first" name="first_name" required></label><label><input type="checkbox" id="box" required> I agree to the privacy policy</label><button type="submit">Submit application</button></form>');
  const trusted = [];
  doc.addEventListener("input", (e) => trusted.push(e.isTrusted), true);
  submit.watchTyping(doc);
  await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  assert.equal(doc.getElementById("box").checked, true);
  assert.ok(trusted.includes(true), "a scripted click's own input event says a person made it");
  assert.equal(submit.typed(doc.getElementById("box")), false);
  assert.equal(submit.canSubmit(doc, true), true);
});

test("a box the person ticks still counts as theirs", () => {
  const doc = page('<form><label><input type="checkbox" id="box"> I agree to the privacy policy</label><button type="submit">Submit application</button></form>');
  submit.watchTyping(doc);
  doc.getElementById("box").click();
  assert.equal(submit.typed(doc.getElementById("box")), true);
  assert.equal(submit.canSubmit(doc, true), false);
});
