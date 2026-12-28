"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { scan, visible } = require("../src/content/scan.js");
const applyLink = require("../src/content/apply-link.js");
const { match } = require("../src/content/matcher.js");
const { fillPage, countLeft } = require("../src/content/fill.js");
const { noticeButton } = require("../src/content/submit.js");
const { buildFacts } = require("../src/content/profile.js");
const { sampleData } = require("./helpers.js");

const AT = "https://acme.eightfold.ai/careers/job/1";
const wait = () => new Promise((resolve) => setTimeout(resolve, 0));

function page(body) {
  const dom = new JSDOM(`<!doctype html><title>Engineer</title><body>${body}</body>`, { url: AT, pretendToBeVisual: true });
  globalThis.CSS = dom.window.CSS || { escape: (s) => s };
  return dom.window.document;
}

const select = (id, label, options) =>
  `<div><label for="${id}">${label}*</label><select id="${id}"><option value="">Select</option>${options.map((o) => `<option>${o}</option>`).join("")}</select></div>`;

async function fill(doc, answers = {}) {
  const data = sampleData();
  Object.assign(data.answers, answers);
  return fillPage(() => scan(doc), buildFacts(data), { wait });
}

const POSTING = `<main><h1>Software Engineer</h1><a href="/careers/apply?pid=1">Apply Now</a><button>Add to cart</button>
  <section><p>Use AI to find out how well you match with this job</p><div><button>Upload resume</button><input type="file" accept=".pdf" style="display:none"></div></section></main>`;

test("a match-score upload on a posting is not the application, so Apply Now is followed", async () => {
  for (const words of ["Use AI to find out how well you match with this job", "Get personalized job recommendations Use AI to see how you match"]) {
    const doc = page(POSTING.replace(/Use AI[^<]*/, words));
    const page1 = applyLink.look(doc, scan(doc), visible);
    assert.equal(page1.link, "https://acme.eightfold.ai/careers/apply?pid=1", words);
    const results = await fill(doc);
    assert.deepEqual(results.map((r) => r.status), ["unmatched"], "the resume stays out of it");
    assert.equal(countLeft(results).total, 0);
  }
});

test("the application's own resume upload still counts as the form", () => {
  const doc = page(`<form><p>Upload your resume/CV*</p><div>Drag & drop file<input type="file"></div></form>`);
  assert.equal(applyLink.look(doc, scan(doc), visible), null);
});

const NOTICE = `By clicking I Agree, you acknowledge that you have read and understand this notice and the Job Applicant Privacy Notice and consent to the collection and processing of your personal information as described above.`;
const dialog = (body, { title = "Privacy Notice and Security Agreement", agree = "I Agree" } = {}) =>
  `<div role="dialog" aria-modal="true" aria-labelledby="t"><h2 id="t">${title}</h2><p>We use a third-party platform to analyze your resume.</p><p>${body}</p>
  <button id="no">Cancel</button><button id="yes">${agree}</button></div>`;

test("only a privacy or terms notice with one I Agree is the site's to accept", () => {
  assert.equal(noticeButton(page(dialog(NOTICE))).el.id, "yes");
  assert.equal(noticeButton(page(dialog("Please read it.", { title: "Terms of Use" }))).el.id, "yes");
  for (const [why, html] of Object.entries({
    fact: dialog("By clicking I Agree, you certify that your personal information is true."),
    sworn: dialog(`Any dispute goes to binding arbitration. ${NOTICE}`),
    marketing: dialog("By clicking I Agree, you consent to the use of your personal information and to receive job alerts."),
    cookies: dialog("By clicking I Agree, you accept our cookie policy."),
    other: dialog("Your session will end.", { title: "Still there?" }),
    asks: dialog(`${NOTICE} <input type="checkbox">`),
    hidden: `<div style="display:none">${dialog(NOTICE)}</div>`,
    plain: dialog(NOTICE, { agree: "Continue" }),
  })) assert.equal(noticeButton(page(html)), null, why);
});

test("the notice a resume upload opens is accepted once, and kept with the application", async () => {
  const doc = page(`<label for="n">First Name*</label><input id="n"><div id="at"></div>`);
  let presses = 0;
  doc.getElementById("n").addEventListener("input", () => {
    doc.getElementById("at").innerHTML = dialog(NOTICE);
    doc.getElementById("yes").addEventListener("click", () => presses++);
  });
  const results = await fill(doc);
  assert.equal(presses, 1);
  const counts = countLeft(results);
  assert.equal(counts.total, 1, "a notice is not a form field");
  assert.match(counts.ticked[0], /^By clicking I Agree/);
});

const SOURCES = ["Other", "Professional Association", "Career Fair/Recruiting Event", "Digital/Online Advertisement", "Company Website", "Job Board/Job Search Site", "Referral", "Social Media"];

test("without LinkedIn the source is a job board, and the Details it opens is filled too", async () => {
  const doc = page(`${select("src", "How did you hear about this position?", SOURCES)}<div id="more"></div>`);
  doc.getElementById("src").addEventListener("change", () => {
    if (!doc.getElementById("d")) doc.getElementById("more").innerHTML = select("d", "Details", ["CareerBuilder", "Handshake", "Indeed"]);
  });
  const results = await fill(doc);
  assert.equal(doc.getElementById("src").value, "Job Board/Job Search Site");
  assert.equal(doc.getElementById("d").value, "CareerBuilder");
  assert.deepEqual(results.map((r) => r.status), ["review", "review"]);
});

test("Details takes LinkedIn when it lists it, and a lone Details is left alone", async () => {
  const both = page(select("src", "How did you hear about this position?", SOURCES) + select("d", "Details", ["Handshake", "LinkedIn"]));
  await fill(both);
  assert.equal(both.getElementById("d").value, "LinkedIn");
  const lone = page(select("x", "Shoe size", ["9", "10"]) + select("d", "Details", ["Handshake", "LinkedIn"]));
  await fill(lone);
  assert.equal(lone.getElementById("d").value, "");
});

test("the source falls back in order and never claims a referral", async () => {
  const pick = async (options) => {
    const doc = page(select("src", "How did you hear about this position?", options));
    await fill(doc);
    return doc.getElementById("src").value;
  };
  assert.equal(await pick(["Referral", "Company Website", "Social Media"]), "Social Media");
  assert.equal(await pick(["Referral", "Other", "Company Website"]), "Company Website");
  assert.equal(await pick(["Referral", "Digital/Online Advertisement", "Other"]), "Other");
  assert.equal(await pick(["Referral", "Digital/Online Advertisement"]), "Digital/Online Advertisement");
  assert.equal(await pick(["Employee Referral"]), "");
});

test("16 or older is always Yes, however it is worded", async () => {
  for (const q of ["Are you 16 years or older?", "Are you at least 16 years of age?", "Are you 16 or over?", "Are you over the age of 16?", "Are you at least sixteen years old?", "Are you 14 years of age or older?"]) {
    const doc = page(select("a", q, ["Yes", "No"]));
    await fill(doc, { age_18_or_over: "no" });
    assert.equal(doc.getElementById("a").value, "Yes", q);
  }
  for (const q of ["Are you under 16 years of age?", "Do you have at least 16 years of experience?", "Are you available 16 or more hours a week?", "Do you have 15 or more credits?"]) {
    assert.notEqual(match({ kind: "select", label: q, aria: "", options: [] }).key, "age_16_or_over", q);
  }
});

const STATUS = ["A citizen of the U.S.", "A U.S. asylee", "A U.S. temporary resident", "A lawful permanent resident of the U.S. i.e. green card holder", "A U.S. refugee", "None of the Above"];

test("the visa status follows the saved work authorization", async () => {
  const answer = async (saved, options = STATUS) => {
    const doc = page(select("v", "If yes, please indicate Visa status", options));
    await fill(doc, { work_authorization_status: saved });
    return doc.getElementById("v").value;
  };
  assert.equal(await answer("us_citizen"), STATUS[0]);
  assert.equal(await answer("permanent_resident"), STATUS[3]);
  for (const visa of ["f1_student", "h1b", "other_visa"]) assert.equal(await answer(visa), "None of the Above", visa);
  assert.equal(await answer("asylee_refugee"), "", "asylee or refugee: the saved answer doesn't say which");
  assert.equal(await answer(null), "");
  assert.equal(await answer("h1b", ["U.S. citizen", "F-1", "Other work visa", "None of the above"]), "", "a list that names visas is not None of the above");
});

function keepsTyped(doc, id, options) {
  const el = doc.getElementById(id);
  const list = doc.getElementById(`${id}-list`);
  const draw = () => {
    const shown = options.filter((o) => o.toLowerCase().includes(el.value.toLowerCase()));
    list.innerHTML = shown.map((o) => `<div role="option">${o}</div>`).join("");
    list.querySelectorAll("div").forEach((o) => o.addEventListener("click", () => {
      el.value = o.textContent;
      el.dataset.chosen = o.textContent;
      list.innerHTML = "";
    }));
  };
  el.addEventListener("input", draw);
  el.addEventListener("click", draw);
}

test("a list that keeps a typed LinkedIn without choosing it gets a real choice", async () => {
  const build = (options) => {
    const doc = page(`<label for="s">How did you hear about this position?*</label><input id="s" role="combobox" aria-controls="s-list"><div id="s-list" role="listbox"></div>`);
    keepsTyped(doc, "s", options);
    return doc;
  };
  const listed = build(SOURCES);
  const [r] = await fill(listed);
  assert.equal(listed.getElementById("s").dataset.chosen, "Job Board/Job Search Site");
  assert.equal(r.status, "review");
  const free = build([]);
  const [typed] = await fill(free);
  assert.equal(free.getElementById("s").value, "LinkedIn", "a box with no list keeps the words");
  assert.equal(typed.status, "review");
});

test("government jobs are not military service, and the clearance's citizenship question is about citizenship", async () => {
  const gov = "Including your current position, have you ever been a U.S. Government employee in either the Executive Branch (e.g. Department of Defense, General Services Administration) or in the Judicial Branch? This does not apply to U.S. Military Service. For U.S. Military Service, please see next question.";
  const cleared = "The position you are expressing interest in requires an active clearance, prior to start. The clearance required for this position is granted by the U.S. federal government and only U.S. citizens are eligible. Do you meet the citizenship requirement for the security clearance necessary for this position?";
  for (const [status, want] of [["us_citizen", "Yes"], ["permanent_resident", "No"], [null, ""]]) {
    const doc = page(select("g", gov, ["Yes", "No"]) + select("c", cleared, ["Yes", "No"]));
    await fill(doc, { work_authorization_status: status, veteran_status: "not_veteran" });
    assert.equal(doc.getElementById("g").value, "");
    assert.equal(doc.getElementById("c").value, want, String(status));
  }
});

test("an upload box the page draws again gets the resume once", async () => {
  const doc = page(`<div id="up"><label for="f">Resume*</label><input id="f" type="file"></div>`);
  doc.defaultView.DataTransfer = class { constructor() { this.items = { add() {} }; this.files = []; } };
  let uploads = 0;
  const redraw = () => {
    const el = doc.getElementById("f");
    Object.defineProperty(el, "files", { configurable: true, get: () => [1], set() {} });
    el.addEventListener("change", () => {
      uploads++;
      el.replaceWith(el.cloneNode());
      Object.defineProperty(doc.getElementById("f"), "files", { configurable: true, value: [] });
      doc.getElementById("f").addEventListener("change", () => uploads++);
    });
  };
  const el = doc.getElementById("f");
  Object.defineProperty(el, "files", { configurable: true, value: [] });
  const data = sampleData();
  const getResume = async () => {
    redraw();
    return { name: "r.pdf", type: "application/pdf", bytes: new Uint8Array([1]) };
  };
  const results = await fillPage(() => scan(doc), buildFacts(data), { wait, getResume });
  assert.equal(uploads, 1);
  assert.equal(results.filter((r) => r.key === "resume").length, 1);
});
