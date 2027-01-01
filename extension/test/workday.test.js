"use strict";

// Workday's application flow (test/fixtures/workday-apply.html, built from
// how Workday's pages behave): repeatable panels added with Add, prompts
// searched with Enter, split dates, a checkbox-set question, and the step
// name that tells the helper the applicant moved on. The helper never
// presses Save and Continue, Submit, Back or a panel's Delete.
const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { load, sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const fill = require("../src/content/fill.js");
const workday = require("../src/content/workday.js");
const { buildFacts } = require("../src/content/profile.js");
const { watchTyping } = require("../src/content/submit.js");

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const RESUME = { name: "Sam_Seeker_Resume.pdf", type: "application/pdf", bytes: new Uint8Array([37, 80, 68, 70]) };

function applicant() {
  const data = sampleData();
  const [intern, tutor, school] = data.bank.entries;
  intern.location = "New York, NY";
  intern.bullets = [{ position: 1, text: "Cut API latency 40% with a Redis cache." }, { position: 0, text: "Built a billing service in Python." }];
  tutor.bullets = [{ position: 0, text: "Tutored 30 students a week in calculus." }];
  school.organization = null;
  data.bank.entries.push({ section: "education", title: "Suffolk County Community College", organization: null, degree: "Associate of Science", field_of_study: "Mathematics", gpa: null, start_month: "2021-09-01", end_month: "2023-05-01", end_kind: "month", bullets: [] });
  data.bank.skills = [{ name: "Python" }, { name: "SQL" }, { name: "Kubernetes" }, { name: "Underwater Basket Weaving" }];
  return data;
}

/** One applicant at one Workday page: the helper fills, the test plays the applicant. */
async function flow(edit = () => {}) {
  const dom = load("workday-apply.html", { url: "https://initech.wd5.myworkdayjobs.com/en-US/careers/job/apply" });
  const doc = dom.window.document;
  const W = dom.window.__workday;
  const data = applicant();
  edit(data);
  W.waited = 0;
  const counted = (ms) => { W.waited += ms; return wait(ms); };
  const facts = buildFacts(data);
  // jsdom draws nothing, so every element would count as hidden by checkVisibility.
  Object.defineProperty(dom.window.Element.prototype, "checkVisibility", { value() { return !this.closest("[hidden]"); } });
  async function run(extra = {}) {
    const wd = await workday.fillWorkday(doc, data, facts, { now: "2026-12-11T12:00:00", wait: counted, ...extra });
    const own = (d) => !wd.handled.has(d.el) && !(d.els || []).some((el) => wd.handled.has(el)) && ![d.el, ...(d.els || [])].some(workday.inPanel);
    const rest = await fill.fillPage(() => scan(doc).filter(own), facts, { wait: () => Promise.resolve(), getResume: async () => RESUME, ...extra });
    return [...wd.results, ...rest];
  }
  async function next(want) {
    doc.getElementById("next").click();
    for (let i = 0; i < 40 && W.step !== want; i++) await wait(50);
    assert.equal(W.step, want, `still on step ${W.step}: ${doc.getElementById("errors").textContent}`);
  }
  const v = (id) => doc.getElementById(id).value;
  const t = (id) => doc.getElementById(id).textContent;
  const pills = (id) => Array.from(doc.getElementById(id).closest("[data-automation-id=multiSelectContainer]").querySelectorAll("[data-automation-id=selectedItem]")).map((p) => p.getAttribute("title"));
  return { dom, doc, W, run, next, v, t, pills };
}

describe("Workday", { concurrency: 8 }, () => {
  test("isWorkday knows a tenant's host and Workday-built pages; stepName reads the active step", () => {
    const doc = load("workday-apply.html").window.document;
    assert.equal(workday.isWorkday(doc), true);
    assert.equal(workday.stepName(doc), "My Information");
    const plain = load("generic.html").window.document;
    assert.equal(workday.isWorkday(plain), false);
    assert.equal(workday.isWorkday(load("generic.html", { url: "https://acme.wd1.myworkdaysite.com/recruiting/acme/jobs" }).window.document), true);
  });

  test("searchEnter goes only to a prompt's search box outside a form", () => {
    const doc = load("generic.html").window.document;
    doc.body.insertAdjacentHTML("beforeend", `<div data-automation-id="multiSelectContainer"><input id="p" data-automation-id="searchBox"></div>
      <form><div data-automation-id="multiSelectContainer"><input id="inform" data-automation-id="searchBox"></div></form><input id="plain">`);
    const keys = [];
    doc.addEventListener("keydown", (e) => keys.push(`${e.target.id}:${e.key}`));
    assert.equal(workday.searchEnter(doc.getElementById("p")), true);
    assert.equal(workday.searchEnter(doc.getElementById("inform")), false);
    assert.equal(workday.searchEnter(doc.getElementById("plain")), false);
    assert.deepEqual(keys, ["p:Enter"]);
  });

  test("workday apply flow: every step filled from the applicant's data, never moved on or submitted", async () => {
    const { doc, W, run, next, v, t, pills } = await flow();

    // My Information
    let results = await run();
    assert.equal(v("name--legalName--firstName"), "Sam");
    assert.equal(v("name--legalName--lastName"), "Seeker");
    assert.equal(v("address--addressLine1"), "1 Main St");
    assert.equal(v("address--city"), "Stony Brook");
    assert.equal(t("address--countryRegion"), "New York");
    assert.equal(v("address--postalCode"), "11790");
    assert.equal(v("emailAddress--emailAddress"), "sam@example.com");
    assert.equal(v("phoneNumber--phoneNumber"), "631-555-0100");
    assert.equal(t("country--country"), "United States of America", "prefilled country kept");
    assert.deepEqual(pills("phoneNumber--countryPhoneCode"), ["United States of America (+1)"], "prefilled prompt kept");
    assert.deepEqual(pills("source--source"), ["LinkedIn"], "how they heard isn't saved: LinkedIn");
    const src = results.find((r) => r.d.el.id === "source--source");
    assert.equal(src.status, "filled");
    assert.equal(W.presses, 0);
    // The applicant answers the rest and presses Save and Continue.
    doc.getElementById("source--source").click();
    doc.querySelector("[data-automation-label='Job Board']").click();
    doc.querySelector("[data-automation-label='LinkedIn']").click();
    doc.getElementById("candidateIsPreviousWorker-1").click();
    doc.getElementById("phoneNumber--phoneType").click();
    doc.querySelector("[data-automation-label='Mobile']").click();
    await next(1);

    // My Experience: two jobs, two schools, skills, resume, websites.
    results = await run();
    const jobs = workday.panelsOf(doc, "workExperience");
    assert.equal(jobs.length, 2, "one Work Experience panel per job, added with Add");
    const job = (n, f) => doc.getElementById(`${jobs[n].prefix}${f}`);
    assert.equal(job(0, "jobTitle").value, "Software Intern");
    assert.equal(job(0, "companyName").value, "Acme");
    assert.equal(job(0, "location").value, "New York, NY");
    assert.equal(job(0, "currentlyWorkHere").checked, true);
    assert.equal(doc.getElementById(`${jobs[0].prefix}startDate-dateSectionMonth`).value, "06");
    assert.equal(doc.getElementById(`${jobs[0].prefix}startDate-dateSectionYear`).value, "2025");
    assert.equal(job(0, "roleDescription").value, "• Built a billing service in Python.\n• Cut API latency 40% with a Redis cache.");
    assert.equal(job(1, "jobTitle").value, "Tutor");
    assert.equal(job(1, "currentlyWorkHere").checked, false);
    assert.equal(W.values[`${jobs[1].prefix}startDate`], "01/2023");
    assert.equal(W.values[`${jobs[1].prefix}endDate`], "05/2024");

    const schools = workday.panelsOf(doc, "education");
    assert.equal(schools.length, 2);
    const school = (n, f) => doc.getElementById(`${schools[n].prefix}${f}`);
    assert.deepEqual(pills(`${schools[0].prefix}school`), ["Stony Brook University"], "school found by a search on Enter");
    assert.equal(school(0, "degree").textContent, "Bachelor's Degree");
    assert.deepEqual(pills(`${schools[0].prefix}fieldOfStudy`), ["Computer Science"]);
    assert.equal(school(0, "gradeAverage").value, "3.8");
    assert.equal(W.values[`${schools[0].prefix}firstYearAttended`], "2023");
    assert.equal(W.values[`${schools[0].prefix}lastYearAttended`], "2027");
    assert.deepEqual(pills(`${schools[1].prefix}school`), [], "a school not on Workday's list is left");
    assert.equal(results.find((r) => r.d.el.id === `${schools[1].prefix}school`).status, "needs");
    assert.equal(school(1, "degree").textContent, "Associate's Degree");
    assert.deepEqual(pills(`${schools[1].prefix}fieldOfStudy`), ["Mathematics"]);

    assert.deepEqual(pills("skills--skills"), ["Python", "SQL", "Kubernetes"]);
    assert.match(results.find((r) => r.d.el.id === "skills--skills").reason, /Underwater Basket Weaving/);
    // jsdom has no DataTransfer to attach with; the browser run checks the file itself.
    assert.ok(results.some((r) => r.key === "resume" && r.d.el.id === "resumeAttachments--attachments"));
    assert.equal(v("socialNetworkAccounts--linkedInAccount"), "https://www.linkedin.com/in/sam-seeker-made-up-test-applicant");
    const sites = workday.panelsOf(doc, "webAddress");
    assert.equal(sites.length, 1, "GitHub in Websites; LinkedIn has its own box");
    assert.equal(doc.getElementById(`${sites[0].prefix}url`).value, "https://github.com/sam-seeker-made-up--test");
    assert.equal(W.presses, 1, "only the applicant's own press");
    // The second school is the applicant's to pick.
    const box = doc.getElementById(`${schools[1].prefix}school`);
    box.value = "Ohio";
    box.dispatchEvent(new doc.defaultView.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await wait(400);
    doc.querySelector("[data-automation-label='Ohio State University']").click();
    W.values["resumeAttachments--attachments"] = RESUME.name; // as if attached (see above)
    await next(2);

    // Application Questions
    results = await run();
    assert.equal(t("primaryQuestionnaire--q1"), "Yes");
    assert.equal(t("primaryQuestionnaire--q2"), "No");
    assert.equal(t("primaryQuestionnaire--q3"), "Yes");
    assert.equal(t("primaryQuestionnaire--q4"), "Select One", "on-site not saved: left");
    assert.equal(v("primaryQuestionnaire--q5"), "", "a written question is drafted only on request");
    doc.getElementById("primaryQuestionnaire--q4").click();
    doc.querySelector("[data-automation-label='Yes']").click();
    doc.getElementById("primaryQuestionnaire--q5").value = "I like platforms.";
    doc.getElementById("primaryQuestionnaire--q5").dispatchEvent(new doc.defaultView.Event("input", { bubbles: true }));
    await next(3);

    // Voluntary Disclosures
    await run();
    assert.equal(t("personalInfoUS--ethnicity"), "Asian (Not Hispanic or Latino) (United States of America)");
    assert.equal(t("personalInfoUS--gender"), "I do not wish to answer");
    assert.equal(t("personalInfoUS--veteranStatus"), "I am not a veteran");
    assert.equal(doc.getElementById("termsAndConditions--acceptTermsAndAgreements").checked, true, "a terms box is ticked");
    await next(4);

    // Self Identify: name, today's date (to check), the disability box.
    results = await run();
    assert.equal(v("selfIdentifiedDisabilityData--name"), "Sam Seeker");
    assert.equal(W.values["selfIdentifiedDisabilityData--dateSignedOn"], "12/11/2026");
    assert.equal(results.find((r) => r.key === "date").status, "review");
    assert.deepEqual([0, 1, 2].map((i) => doc.getElementById(`disabilityStatus-${i}`).checked), [false, true, false]);
    assert.equal(v("selfIdentifiedDisabilityData--employeeId"), "");
    await next(5);

    // Review: nothing to fill, and the helper never pressed a footer button.
    results = await run();
    assert.deepEqual(results.map((r) => `${r.d.label}:${r.status}`), []);
    assert.equal(W.submitted, false);
    assert.equal(W.presses, 5, "only the applicant's five Save and Continue presses");
  });

  test("a second fill of My Experience adds no panels and keeps what is there", async () => {
    const { W, run, next } = await flow();
    // My Information already answered, as the applicant would have.
    Object.assign(W.values, { "source--source": ["LinkedIn"], candidateIsPreviousWorker: "No", "name--legalName--firstName": "Sam", "name--legalName--lastName": "Seeker", "address--addressLine1": "1", "address--city": "x", "address--countryRegion": "Ohio", "address--postalCode": "1", "phoneNumber--phoneType": "Mobile", "phoneNumber--phoneNumber": "1" });
    await next(1);
    await run();
    const before = JSON.stringify(W.counts);
    const again = await run();
    assert.equal(JSON.stringify(W.counts), before);
    assert.ok(again.filter((r) => r.key === "workExperience" || r.key === "education").every((r) => r.status === "kept"));
  });

  test("Workday's resume parse already filled the panels: left as they are with replacing off", async () => {
    const { doc, W, run, next } = await flow();
    Object.assign(W.values, { "source--source": ["LinkedIn"], candidateIsPreviousWorker: "No", "name--legalName--firstName": "Sam", "name--legalName--lastName": "Seeker", "address--addressLine1": "1", "address--city": "x", "address--countryRegion": "Ohio", "address--postalCode": "1", "phoneNumber--phoneType": "Mobile", "phoneNumber--phoneNumber": "1" });
    await next(1);
    doc.querySelector("[aria-label='Add Work Experience']").click();
    await wait(300);
    const [panel] = workday.panelsOf(doc, "workExperience");
    const title = doc.getElementById(`${panel.prefix}jobTitle`);
    title.value = "Parsed Title";
    await run({ overwrite: false });
    assert.equal(workday.panelsOf(doc, "workExperience").length, 1);
    assert.equal(title.value, "Parsed Title");
    assert.equal(doc.getElementById(`${panel.prefix}companyName`).value, "");
  });

  const ANSWERED = { "source--source": ["LinkedIn"], candidateIsPreviousWorker: "No", "name--legalName--firstName": "Sam", "name--legalName--lastName": "Seeker", "address--addressLine1": "1", "address--city": "x", "address--countryRegion": "Ohio", "address--postalCode": "1", "phoneNumber--phoneType": "Mobile", "phoneNumber--phoneNumber": "1" };

  /** My Experience with saved drafts already in a section, as Workday's resume parse leaves them. */
  async function drafts(kind, list, edit) {
    const f = await flow(edit);
    Object.assign(f.W.values, ANSWERED);
    await f.next(1);
    for (const values of list) {
      const before = workday.panelsOf(f.doc, kind).length;
      f.doc.querySelector(`[data-automation-id='${kind}Section'] [data-automation-id='add-button']`).click();
      for (let i = 0; i < 20 && workday.panelsOf(f.doc, kind).length === before; i++) await wait(50);
      const panels = workday.panelsOf(f.doc, kind);
      const prefix = panels[panels.length - 1].prefix;
      for (const k of Object.keys(values)) f.W.values[prefix + k] = values[k];
      f.W.render();
    }
    f.W.counts[kind] = 0;
    return f;
  }

  test("a saved draft of one job is kept, its empty boxes filled, and the other job added", async () => {
    const { doc, W, run } = await drafts("workExperience", [{ jobTitle: "software intern", companyName: "Acme, Inc." }]);
    await run();
    const jobs = workday.panelsOf(doc, "workExperience");
    assert.equal(jobs.length, 2);
    const at = (n, f) => doc.getElementById(`${jobs[n].prefix}${f}`);
    assert.equal(at(0, "jobTitle").value, "software intern");
    assert.equal(at(0, "companyName").value, "Acme, Inc.");
    assert.equal(at(0, "location").value, "New York, NY");
    assert.equal(at(0, "currentlyWorkHere").checked, true);
    assert.equal(at(1, "jobTitle").value, "Tutor");
    assert.equal(W.counts.workExperience, 1);
    const again = await run();
    assert.equal(workday.panelsOf(doc, "workExperience").length, 2);
    assert.equal(W.counts.workExperience, 1, "a second fill adds nothing");
    assert.equal(again.filter((r) => r.status === "needs" && r.key === "workExperience").length, 0);
    assert.equal(W.presses, 1, "only the applicant's Save and Continue press");
  });

  const PARSED = { jobTitle: "Software Intern", companyName: "Acme", location: "Remote", roleDescription: "Billing service python latency", "startDate-dateSectionMonth": "02", "startDate-dateSectionYear": "2020" };

  test("what Workday read from the resume into a saved job is replaced by the saved job", async () => {
    const { doc, run } = await drafts("workExperience", [PARSED]);
    const results = await run();
    const [job] = workday.panelsOf(doc, "workExperience");
    const at = (f) => doc.getElementById(`${job.prefix}${f}`).value;
    assert.equal(at("roleDescription"), "• Built a billing service in Python.\n• Cut API latency 40% with a Redis cache.");
    assert.equal(at("location"), "New York, NY");
    assert.notEqual(at("startDate-dateSectionYear"), "2020");
    const row = results.find((r) => r.key === "description" && r.d.el.id.startsWith(job.prefix));
    assert.equal(row.status, "review");
    assert.match(row.reason, /Billing service python latency/);
    const again = await run();
    assert.ok(again.filter((r) => r.d.el.id.startsWith(job.prefix)).every((r) => r.status === "kept"), "a second fill changes nothing");
  });

  test("with Replace What the Site Filled In off, a job Workday filled stays", async () => {
    const { doc, run } = await drafts("workExperience", [PARSED]);
    await run({ overwrite: false });
    const [job] = workday.panelsOf(doc, "workExperience");
    for (const f of Object.keys(PARSED)) assert.equal(doc.getElementById(`${job.prefix}${f}`).value, PARSED[f], f);
  });

  test("bullets the applicant typed into a Workday job stay", async () => {
    const { dom, doc, run } = await drafts("workExperience", [PARSED]);
    watchTyping(doc, (e) => e.mine);
    const [job] = workday.panelsOf(doc, "workExperience");
    const box = doc.getElementById(`${job.prefix}roleDescription`);
    box.value = "My own words";
    box.dispatchEvent(Object.assign(new dom.window.Event("input", { bubbles: true }), { mine: true }));
    await run();
    assert.equal(doc.getElementById(`${job.prefix}roleDescription`).value, "My own words");
    assert.equal(doc.getElementById(`${job.prefix}location`).value, "New York, NY");
  });

  test("a job Workday read with the wrong title is known by its company and start month", async () => {
    const saved = applicant().bank.entries[0];
    const [y, m] = saved.start_month.split("-");
    const draft = { jobTitle: "Intern Software Billing", companyName: "Acme Inc", "startDate-dateSectionMonth": m, "startDate-dateSectionYear": y };
    const { doc, W, run } = await drafts("workExperience", [draft]);
    await run();
    const jobs = workday.panelsOf(doc, "workExperience");
    assert.equal(jobs.length, 2);
    assert.equal(doc.getElementById(`${jobs[0].prefix}jobTitle`).value, "Software Intern");
    assert.equal(doc.getElementById(`${jobs[1].prefix}jobTitle`).value, "Tutor");
    assert.equal(W.counts.workExperience, 1);
  });

  const MISREAD = { jobTitle: "IntelHawk - Software Developer", companyName: "Clearwater Analytics", location: "Boise, ID", roleDescription: "Removed manual work across 5+\nplatforms.", "startDate-dateSectionMonth": "01", "startDate-dateSectionYear": "2026", "endDate-dateSectionMonth": "03", "endDate-dateSectionYear": "2026" };
  const savedJob = (title, organization, start, end, text) => ({ section: "experience", title, organization, start_month: start, end_month: end, end_kind: end ? "month" : "present", bullets: text ? [{ position: 0, text }] : [] });
  const intelhawk = (data) => { data.bank.entries = [savedJob("Software Developer", "IntelHawk", "2026-01-01", "2026-03-01", "Removed manual work across 5+ platforms.")]; };

  test("a job Workday filled with another job's company becomes the saved job, with nothing of Workday's left", async () => {
    const { doc, W, run } = await drafts("workExperience", [MISREAD], intelhawk);
    const results = await run();
    const jobs = workday.panelsOf(doc, "workExperience");
    assert.equal(jobs.length, 1);
    const at = (f) => doc.getElementById(`${jobs[0].prefix}${f}`).value;
    assert.equal(at("jobTitle"), "Software Developer");
    assert.equal(at("companyName"), "IntelHawk");
    assert.equal(at("location"), "", "no saved location: Workday's goes");
    assert.equal(at("roleDescription"), "• Removed manual work across 5+ platforms.");
    assert.equal(at("endDate-dateSectionYear"), "2026");
    assert.equal(W.counts.workExperience, 0);
    const row = results.find((r) => r.d.el.id === `${jobs[0].prefix}companyName`);
    assert.equal(row.status, "review");
    assert.match(row.reason, /IntelHawk - Software Developer at Clearwater Analytics/);
    const again = await run();
    assert.ok(again.filter((r) => r.d.el.id.startsWith(jobs[0].prefix)).every((r) => r.status === "kept"), "a second fill changes nothing");
  });

  test("a job Workday misread becomes the saved current job", async () => {
    const { doc, run } = await drafts("workExperience", [MISREAD], (data) => { data.bank.entries = [savedJob("Engineer", "Initech", "2026-04-01", null)]; });
    await run();
    const [job] = workday.panelsOf(doc, "workExperience");
    const at = (f) => doc.getElementById(`${job.prefix}${f}`);
    assert.equal(at("companyName").value, "Initech");
    assert.equal(at("roleDescription").value, "");
    assert.equal(at("currentlyWorkHere").checked, true);
    assert.equal(at("startDate-dateSectionMonth").value, "04");
  });

  test("a misread job Workday marked as current gets the saved end date, however late its boxes come", async () => {
    const { "endDate-dateSectionMonth": m, "endDate-dateSectionYear": y, ...open } = MISREAD;
    const { doc, run } = await drafts("workExperience", [{ ...open, currentlyWorkHere: true }], intelhawk);
    await run();
    const [job] = workday.panelsOf(doc, "workExperience");
    const at = (f) => doc.getElementById(`${job.prefix}${f}`);
    assert.equal(at("currentlyWorkHere").checked, false);
    assert.equal(at("endDate-dateSectionMonth").value, m);
    assert.equal(at("endDate-dateSectionYear").value, y);
  });

  test("a misread job whose saved dates are not known has its date marked to check", async () => {
    const { doc, run } = await drafts("workExperience", [MISREAD], (data) => { intelhawk(data); data.bank.entries[0].end_month = null; });
    const results = await run();
    const [job] = workday.panelsOf(doc, "workExperience");
    const row = results.find((r) => r.key === "date" && r.d.el.id.startsWith(`${job.prefix}endDate`));
    assert.equal(row.status, "review");
    assert.match(row.reason, /another job/);
  });

  test("a job Workday misread stays when replacing is off or the applicant typed in it", async () => {
    const off = await drafts("workExperience", [MISREAD], intelhawk);
    await off.run({ overwrite: false });
    const [kept] = workday.panelsOf(off.doc, "workExperience");
    for (const f of Object.keys(MISREAD)) assert.equal(off.doc.getElementById(`${kept.prefix}${f}`).value, MISREAD[f], f);

    const own = await drafts("workExperience", [MISREAD], intelhawk);
    watchTyping(own.doc, (e) => e.mine);
    const [mine] = workday.panelsOf(own.doc, "workExperience");
    own.doc.getElementById(`${mine.prefix}location`).dispatchEvent(Object.assign(new own.dom.window.Event("input", { bubbles: true }), { mine: true }));
    await own.run();
    assert.equal(own.doc.getElementById(`${mine.prefix}companyName`).value, "Clearwater Analytics");
  });

  test("a degree, major and GPA Workday read wrongly are replaced, unless the applicant picked them", async () => {
    const wrong = { school: ["Stony Brook University"], degree: "Master's Degree", gradeAverage: "2.1", fieldOfStudy: ["Mathematics"] };
    const one = await drafts("education", [wrong]);
    await one.run();
    const at = (f, x) => f.doc.getElementById(`${workday.panelsOf(f.doc, "education")[0].prefix}${x}`);
    assert.equal(at(one, "degree").textContent, "Bachelor's Degree");
    assert.equal(at(one, "gradeAverage").value, "3.8");
    assert.deepEqual(Array.from(one.W.values[`${workday.panelsOf(one.doc, "education")[0].prefix}fieldOfStudy`]), ["Computer Science"]);

    const two = await drafts("education", [wrong]);
    watchTyping(two.doc, (e) => e.mine);
    for (const x of ["degree", "fieldOfStudy"]) at(two, x).dispatchEvent(Object.assign(new two.dom.window.Event("click", { bubbles: true }), { mine: true }));
    await two.run();
    assert.equal(at(two, "degree").textContent, "Master's Degree");
    assert.deepEqual(Array.from(two.W.values[`${workday.panelsOf(two.doc, "education")[0].prefix}fieldOfStudy`]), ["Mathematics"]);
  });

  test("a draft job that has an end date is not ticked as the current job", async () => {
    const { doc, run } = await drafts("workExperience", [{ jobTitle: "Software Intern", companyName: "Acme", "endDate-dateSectionMonth": "08", "endDate-dateSectionYear": "2025" }]);
    await run();
    const [first] = workday.panelsOf(doc, "workExperience");
    assert.equal(doc.getElementById(`${first.prefix}currentlyWorkHere`).checked, false);
    assert.equal(doc.getElementById(`${first.prefix}endDate-dateSectionYear`).value, "2025");
  });

  test("with replacing off, a draft school keeps what it has, gets its empty field of study, and the other school is added", async () => {
    const { doc, W, run } = await drafts("education", [{ school: ["Stony Brook University"], degree: "Master's Degree", gradeAverage: "3.9" }]);
    await run({ overwrite: false });
    const schools = workday.panelsOf(doc, "education");
    assert.equal(schools.length, 2);
    const at = (n, f) => doc.getElementById(`${schools[n].prefix}${f}`);
    assert.equal(at(0, "degree").textContent, "Master's Degree");
    assert.equal(at(0, "gradeAverage").value, "3.9");
    assert.deepEqual(Array.from(W.values[`${schools[0].prefix}fieldOfStudy`]), ["Computer Science"]);
    assert.equal(W.counts.education, 1);
    await run({ overwrite: false });
    assert.equal(W.counts.education, 1, "a second fill adds nothing");
  });

  test("with replacing off, a filled panel that matches no saved entry stays alone and nothing is added", async () => {
    const { doc, W, run } = await drafts("workExperience", [{ jobTitle: "Barista", companyName: "Cafe Zed", location: "Buffalo" }]);
    const results = await run({ overwrite: false });
    const jobs = workday.panelsOf(doc, "workExperience");
    assert.equal(jobs.length, 1);
    assert.equal(doc.getElementById(`${jobs[0].prefix}jobTitle`).value, "Barista");
    assert.equal(doc.getElementById(`${jobs[0].prefix}roleDescription`).value, "");
    assert.equal(W.counts.workExperience, 0);
    const needs = results.filter((r) => r.status === "needs" && r.key === "workExperience");
    assert.equal(needs.length, 1);
    assert.match(needs[0].reason, /2 .*saved/);
  });

  test("an empty panel the applicant added gets the other saved job, never a copy of the first", async () => {
    const { doc, W, run } = await drafts("workExperience", [{ jobTitle: "Software Intern", companyName: "Acme", location: "New York, NY", roleDescription: "x" }, {}]);
    await run();
    const [one, two] = workday.panelsOf(doc, "workExperience");
    assert.equal(workday.panelsOf(doc, "workExperience").length, 2);
    const at = (p, f) => doc.getElementById(`${p.prefix}${f}`);
    assert.equal(at(one, "jobTitle").value, "Software Intern");
    assert.equal(at(two, "jobTitle").value, "Tutor");
    assert.equal(at(two, "companyName").value, "Library");
    assert.equal(at(two, "location").value, "");
    assert.equal(at(two, "startDate-dateSectionMonth").value, "01");
    assert.equal(at(two, "startDate-dateSectionYear").value, "2023");
    assert.equal(at(two, "endDate-dateSectionMonth").value, "05");
    assert.equal(at(two, "endDate-dateSectionYear").value, "2024");
    assert.equal(W.counts.workExperience, 0);
  });

  test("an empty panel stays empty when every saved job has a panel", async () => {
    const { doc, run } = await drafts("workExperience", [{ jobTitle: "Software Intern", companyName: "Acme" }, { jobTitle: "Tutor", companyName: "Library" }, {}]);
    await run();
    const [, , blank] = workday.panelsOf(doc, "workExperience");
    assert.equal(workday.panelsOf(doc, "workExperience").length, 3);
    for (const f of ["jobTitle", "companyName", "location", "startDate-dateSectionMonth", "startDate-dateSectionYear", "endDate-dateSectionYear"]) assert.equal(doc.getElementById(`${blank.prefix}${f}`).value, "", f);
  });

  test("two panels of the same saved job are both left, and the missing job is still added", async () => {
    const { doc, W, run } = await drafts("workExperience", [{ jobTitle: "Software Intern", companyName: "Acme" }, { jobTitle: "Software Intern", companyName: "Acme" }]);
    const results = await run();
    const jobs = workday.panelsOf(doc, "workExperience");
    assert.equal(jobs.length, 3);
    assert.equal(doc.getElementById(`${jobs[2].prefix}jobTitle`).value, "Tutor");
    assert.equal(W.counts.workExperience, 1);
    assert.equal(results.filter((r) => r.status === "needs" && r.key === "workExperience").length, 0);
  });

  test("a website already in Websites is not added twice", async () => {
    const { doc, W, run } = await drafts("webAddress", [{ url: "http://www.GitHub.com/sam/" }]);
    await run();
    assert.equal(workday.panelsOf(doc, "webAddress").length, 1);
    assert.equal(W.counts.webAddress, 0);
  });

  test("followSteps calls back once per new step, after Workday draws it", async () => {
    const { doc, W, next } = await flow();
    const seen = [];
    const stop = workday.followSteps(doc, (name) => seen.push(name), { settle: 100 });
    Object.assign(W.values, { "source--source": ["LinkedIn"], candidateIsPreviousWorker: "No", "name--legalName--firstName": "Sam", "name--legalName--lastName": "Seeker", "address--addressLine1": "1", "address--city": "x", "address--countryRegion": "Ohio", "address--postalCode": "1", "phoneNumber--phoneType": "Mobile", "phoneNumber--phoneNumber": "1" });
    doc.getElementById("address--city").value = "Stony Brook";
    doc.getElementById("address--city").dispatchEvent(new doc.defaultView.Event("input", { bubbles: true }));
    await wait(250);
    assert.deepEqual(seen, [], "typing on the same step is not a new step");
    await next(1);
    await wait(300);
    assert.deepEqual(seen, ["My Experience"]);
    stop();
  });

  test("followSteps started after the applicant moved on still tells of the step they reached", async () => {
    const { JSDOM } = require("jsdom");
    const { document: doc } = new JSDOM("<h2 data-automation-id='pageHeader'>Application Questions</h2>").window;
    const seen = [];
    const stop = workday.followSteps(doc, (name) => seen.push(name), { settle: 20, from: "My Experience" });
    await wait(100);
    assert.deepEqual(seen, ["Application Questions"]);
    stop();
  });

  test("a saved 'how did you hear' answer listed twice in Workday's search is picked once", async () => {
    // Adobe's Workday (2026-12-12): typing "LinkedIn" in How Did You Hear
    // About Us? leaves the categories on screen; Enter lists LinkedIn twice
    // (Job Board and Social Media). The helper used to call that a tie and
    // leave the question for the applicant.
    const { W, run, pills } = await flow((data) => { data.answers.how_heard = "LinkedIn"; });
    const results = await run();
    assert.deepEqual(pills("source--source"), ["LinkedIn"]);
    const src = results.find((r) => r.d.el.id === "source--source");
    assert.equal(src.status, "filled");
    assert.equal(src.value, "LinkedIn");
    assert.deepEqual(Array.from(W.searches).filter((s) => s.id === "source--source").map((s) => s.q), ["LinkedIn"], "searched with Enter once");
    assert.equal(W.presses, 0);
  });

  test("an application page counts as drawn once its own part is there, not at the header's first control", () => {
    const { drawn } = require("../src/content/workday.js");
    const { JSDOM } = require("jsdom");
    const at = (body, path = "/careers/job/Austin/Analyst_R1/apply/applyManually") =>
      new JSDOM(`<body><button data-automation-id="utilityButtonSignIn">Sign In</button><input aria-label="Careers">${body}</body>`, { url: `https://acme.wd1.myworkdayjobs.com${path}` }).window.document;
    assert.equal(drawn(at("")), false);
    assert.equal(drawn(at('<div data-automation-id="applyFlowPage"></div>')), false);
    assert.equal(drawn(at('<div data-automation-id="applyFlowPage"><input data-automation-id="email"></div>')), true);
    assert.equal(drawn(at('<div data-automation-id="applyFlowPage"><button data-automation-id="SignInWithEmailButton">Sign in with email</button></div>')), true);
    assert.equal(drawn(at('<div data-automation-id="errorContainer">The page you are looking for doesn\'t exist.</div>')), true);
    assert.equal(drawn(at("", "/careers/job/Austin/Analyst_R1")), true);
    const other = new JSDOM("<body></body>", { url: "https://example.test/apply" }).window.document;
    assert.equal(drawn(other), true);
  });

  test("a prompt whose options say 'not checked' and stand twice is answered with the saved one", async () => {
    const { run, pills } = await flow((data) => { data.answers.how_heard = "LinkedIn"; });
    const results = await run();
    assert.deepEqual(pills("source--source"), ["LinkedIn"]);
    const source = results.find((r) => r.d.el.id === "source--source");
    assert.deepEqual([source.status, source.value], ["filled", "LinkedIn"]);
  });

  test("a phone device type is set to Mobile for the applicant to check", async () => {
    const { run, t } = await flow();
    const results = await run();
    assert.equal(t("phoneNumber--phoneType"), "Mobile");
    assert.equal(results.find((r) => r.key === "phone_type").status, "review");
  });

  test("a date is left only once every part of it is typed and kept", async () => {
    const { W, run, next } = await flow((data) => { data.answers.how_heard = "LinkedIn"; });
    await run();
    W.values.candidateIsPreviousWorker = "No";
    await next(1);
    await run();
    assert.deepEqual(Array.from(W.invalidDates), []);
  });

  test("Computer Science becomes Computer and Information Science on a list without it", async () => {
    const { doc, W, run, next, pills } = await flow((data) => { data.answers.how_heard = "LinkedIn"; });
    W.majors.splice(W.majors.indexOf("Computer Science"), 1, "Applied Computer Science", "Computer and Information Science", "Computer Engineering");
    await run();
    W.values.candidateIsPreviousWorker = "No";
    await next(1);
    await run();
    const [school] = workday.panelsOf(doc, "education");
    assert.deepEqual(pills(`${school.prefix}fieldOfStudy`), ["Computer and Information Science"]);
  });

  test("stopping a Workday fill types nothing more, lists what is left, and Fill again finishes it", async () => {
    const { doc, W, run, v } = await flow();
    const values = () => Array.from(doc.querySelectorAll("input, textarea")).map((e) => e.value).join("|");
    let calls = 0;
    const results = await run({ stopped: () => ++calls > 4 });
    const after = values();
    await wait(200);
    assert.equal(values(), after, "nothing is typed after the stop");
    assert.equal(W.presses, 0);
    assert.ok(results.some((r) => r.status === "needs" && r.reason === "Not filled: you stopped it"), "required fields not reached are listed");
    assert.notEqual(v("emailAddress--emailAddress"), "sam@example.com");
    await run();
    assert.equal(v("emailAddress--emailAddress"), "sam@example.com");
    assert.equal(v("name--legalName--firstName"), "Sam");
  });

  async function majorOn(list, saved) {
    const { doc, W, run, next, pills } = await flow((data) => { data.answers.how_heard = "LinkedIn"; if (saved) data.bank.entries.filter((e) => e.section === "education").forEach((e) => { e.field_of_study = saved; }); });
    W.majors.splice(0, W.majors.length, ...list);
    await run();
    W.values.candidateIsPreviousWorker = "No";
    await next(1);
    await run();
    const [school] = workday.panelsOf(doc, "education");
    return pills(`${school.prefix}fieldOfStudy`);
  }

  test("Computer Science takes Computer and Information Science over its own name on Workday", async () => {
    assert.deepEqual(await majorOn(["Computer Science", "Computer and Information Science", "Applied Computer Science"]), ["Computer and Information Science"]);
  });

  test("Computer Science takes Computer and Information Sciences next, then its own name, never Applied", async () => {
    assert.deepEqual(await majorOn(["Applied Computer Science", "Computer Science", "Computer and Information Sciences"]), ["Computer and Information Sciences"]);
    assert.deepEqual(await majorOn(["Applied Computer Science", "Computer Science", "Data Science"]), ["Computer Science"]);
  });

  test("a major name Workday does not list is given up as soon as it says No Items", async () => {
    const { doc, W, run, next, pills } = await flow((data) => { data.answers.how_heard = "LinkedIn"; });
    await run();
    W.values.candidateIsPreviousWorker = "No";
    await next(1);
    await run();
    const [school] = workday.panelsOf(doc, "education");
    const id = `${school.prefix}fieldOfStudy`;
    assert.deepEqual(pills(id), ["Computer Science"]);
    const at = W.searches.filter((s) => s.id === id).map((s) => s.at);
    assert.ok(at.length > 1);
    assert.ok(at.slice(1).every((t, i) => t - at[i] < 2500), "a clear no-items answer ends the wait");
  });

  test("a No Items that Workday shows for a moment before its answer does not end the search", async () => {
    const { doc, W, run, next, pills } = await flow((data) => { data.answers.how_heard = "LinkedIn"; });
    await run();
    W.values.candidateIsPreviousWorker = "No";
    await next(1);
    W.search.early = true;
    await run();
    const [school] = workday.panelsOf(doc, "education");
    assert.deepEqual(pills(`${school.prefix}school`), ["Stony Brook University"]);
    assert.equal(W.searches.filter((s) => s.id === `${school.prefix}school`).length, 1);
  });

  test("a CS spelling of the major gets the same order, a different major does not", async () => {
    const list = ["Computer Science", "Computer and Information Science", "Computer Engineering"];
    assert.deepEqual(await majorOn(list, "B.S. Computer Science"), ["Computer and Information Science"]);
    assert.deepEqual(await majorOn(list, "CS"), ["Computer and Information Science"]);
    assert.deepEqual(await majorOn(list, "Computer Engineering"), ["Computer Engineering"]);
  });

  async function skillsPage({ saved, listed, pre, search, ctx }) {
    const f = await flow((data) => { data.answers.how_heard = "LinkedIn"; data.bank.skills = saved.map((name) => ({ name })); });
    await f.run();
    f.W.values.candidateIsPreviousWorker = "No";
    if (listed) f.W.skillList = listed;
    if (pre) f.W.values["skills--skills"] = pre.slice();
    if (search) Object.assign(f.W.search, search);
    await f.next(1);
    const results = await f.run(ctx);
    const box = f.doc.getElementById("skills--skills");
    return { ...f, box, result: results.find((r) => r.d.el.id === "skills--skills"), open: () => f.doc.querySelector("[data-automation-id=promptPopup]") };
  }
  const SAVED = ["Python", "PostgreSQL", "TypeScript", "Docker"];

  test("a search Workday answers by picking its one match is not waited on", async () => {
    const { W, run, pills, doc } = await flow((data) => { data.answers.how_heard = "LinkedIn"; });
    W.search.auto = true;
    const tree = doc.getElementById("source--source");
    tree.addEventListener("click", () => doc.querySelectorAll("[data-automation-id=promptPopup]").forEach((p) => p.remove()));
    W.waited = 0;
    const results = await run();
    assert.deepEqual(pills("source--source"), ["LinkedIn"]);
    assert.equal(results.find((r) => r.d.el.id === "source--source").status, "filled");
    assert.ok(W.waited < 1500, `waited ${W.waited} ms`);
  });

  test("skills: one already on the page stays, and each saved skill that is missing is added", async () => {
    const { pills, W, result, box, open } = await skillsPage({ saved: SAVED, listed: ["Python", "PostgreSQL", "TypeScript", "Docker", "Docker Swarm"], pre: ["postgresql"] });
    assert.deepEqual(pills("skills--skills").sort(), ["Docker", "Python", "TypeScript", "postgresql"]);
    assert.equal(result.reason, undefined);
    assert.equal(box.value, "");
    assert.equal(open(), null);
    assert.equal(W.searches.filter((s) => s.id === "skills--skills").length, 3);
  });

  test("skills: with Fill In My Skills off, the box is left alone and nothing is searched", async () => {
    const { pills, W, result } = await skillsPage({ saved: ["Python"], ctx: { skipSkills: true } });
    assert.deepEqual(pills("skills--skills"), []);
    assert.equal(result.status, "unmatched");
    assert.equal(W.searches.filter((s) => s.id === "skills--skills").length, 0);
  });

  test("skills: a saved skill that is already a pill is neither searched nor removed", async () => {
    const { pills, W, result } = await skillsPage({ saved: ["Python"], pre: ["Python"] });
    assert.deepEqual(pills("skills--skills"), ["Python"]);
    assert.equal(result.status, "kept");
    assert.equal(W.searches.filter((s) => s.id === "skills--skills").length, 0);
  });

  test("skills: a slow search, a blank list first and the last results still showing do not stop the rest", async () => {
    const { pills, result, box } = await skillsPage({ saved: ["SQL", "PostgreSQL", ...SAVED], search: { delay: 900, blank: 700, leftover: true } });
    assert.deepEqual(pills("skills--skills").sort(), ["Docker", "PostgreSQL", "Python", "SQL", "TypeScript"]);
    assert.equal(result.status, "filled");
    assert.equal(box.value, "");
  });

  test("skills: only the same skill with a bracketed note is taken, never a longer or shorter name", async () => {
    const { pills, result } = await skillsPage({
      saved: ["Python", "Docker", "Java", "C", "Go"],
      listed: ["Python (Programming Language)", "Docker Swarm", "Docker (Software)", "JavaScript", "C++", "Go Lang"],
    });
    assert.deepEqual(pills("skills--skills").sort(), ["Docker (Software)", "Python (Programming Language)"]);
    assert.match(result.reason, /Java/);
    assert.match(result.reason, /\bC\b/);
    assert.match(result.reason, /Go/);
    assert.doesNotMatch(result.reason, /Python|Docker/);
  });

  test("skills: one that Workday does not list is named, answered at once, and the rest are added", async () => {
    const { pills, W, result, box, open } = await skillsPage({ saved: ["Python", "Underwater Basket Weaving", "SQL"] });
    assert.deepEqual(pills("skills--skills"), ["Python", "SQL"]);
    assert.match(result.reason, /Underwater Basket Weaving/);
    const [, none, after] = W.searches.filter((s) => s.id === "skills--skills");
    assert.equal(none.q, "Underwater Basket Weaving");
    assert.ok(after.at - none.at < 2500, "a clear no-items answer ends the wait");
    assert.equal(box.value, "");
    assert.equal(open(), null);
  });

  test("a school and a major Workday is slow to show are picked once, and count as filled", async () => {
    const { doc, W, run, next, pills } = await flow((data) => { data.answers.how_heard = "LinkedIn"; });
    await run();
    W.values.candidateIsPreviousWorker = "No";
    await next(1);
    W.search.pick = 1500;
    const results = await run();
    const [first] = workday.panelsOf(doc, "education");
    for (const [field, want] of [["school", "Stony Brook University"], ["fieldOfStudy", "Computer Science"]]) {
      const id = `${first.prefix}${field}`;
      assert.deepEqual(pills(id), [want]);
      assert.equal(results.find((r) => r.d.el.id === id).status, "filled", id);
    }
    assert.equal(W.searches.filter((s) => s.id === `${first.prefix}school`).length, 1);
  });

  test("skills: the same skill under its longer or shorter name is taken", async () => {
    const { pills, result } = await skillsPage({
      saved: ["Cassandra", "AWS", "React", "NodeJS", "CI/CD", "Spark", "Redis"],
      listed: ["Cassandra DataStax", "Apache Cassandra", "Amazon Web Services (AWS)", "React.js", "React Native", "Node.js", "CI CD", "SparkPost", "Redis Labs"],
      search: { all: true },
    });
    assert.deepEqual(pills("skills--skills").sort(), ["Amazon Web Services (AWS)", "Apache Cassandra", "CI CD", "Node.js", "React.js", "Redis Labs"]);
    assert.match(result.reason, /Not added: Spark;/);
    assert.match(result.reason, /Redis Labs for Redis/);
    assert.equal(result.status, "review");
  });

  test("skills: a name Workday marks with two bracketed notes is still that skill", async () => {
    const { pills, result } = await skillsPage({
      saved: ["PostgreSQL", "Python", "AWS", "React", "C"],
      listed: ["PostgreSQL (Suggested Skill)", "Python (Programming Language) (Suggested Skill)", "Amazon Web Services (AWS) (Suggested Skill)", "React.js (Javascript Library)", "C (Programming Language) (Suggested Skill)", "C++ (Programming Language)"],
      search: { all: true },
    });
    assert.equal(pills("skills--skills").length, 5);
    assert.ok(!pills("skills--skills").includes("C++ (Programming Language)"));
    assert.equal(result.reason, undefined);
    assert.equal(result.status, "filled");
  });

  test("skills: the closest name is taken only when the skill itself is not listed", async () => {
    const { pills, result } = await skillsPage({
      saved: ["Kafka", "Nginx"],
      listed: ["Kafka Streams Processing API", "Kafka Streams", "Nginx Unit", "Nginx"],
      search: { all: true },
    });
    assert.deepEqual(pills("skills--skills").sort(), ["Kafka Streams", "Nginx"]);
    assert.match(result.reason, /Kafka Streams for Kafka/);
    assert.doesNotMatch(result.reason, /Nginx|Not added/);
  });

  function dateStep(html) {
    const { JSDOM } = require("jsdom");
    const doc = new JSDOM(`<!doctype html><body>${html}</body>`, { url: "https://acme.wd1.myworkdayjobs.com/en-US/x/apply" }).window.document;
    Object.defineProperty(doc.defaultView.Element.prototype, "checkVisibility", { value: () => true });
    return doc;
  }
  const parts = (id) => ["Month", "Day", "Year"].map((p) => `<input type="text" role="spinbutton" aria-label="${p}" id="${id}-dateSection${p}" data-automation-id="dateSection${p}-input">`).join("");
  const typed = (doc, id) => ["Month", "Day", "Year"].map((p) => doc.getElementById(`${id}-dateSection${p}`).value).join("/");

  test("a signing date Workday draws without a group wrapper or a wrapper label gets today's date (2026-12-17)", async () => {
    const doc = dateStep(`
      <div data-automation-id="formField-name"><label for="nm">Name*</label><input id="nm"></div>
      <div data-automation-id="formField-dateSignedOn"><label>Date<abbr>*</abbr></label><div><div>${parts("d1")}</div></div></div>
      <div data-automation-id="formField-signed"><label for="d2-dateSectionMonth">Signature Date (MM/DD/YYYY)</label>${parts("d2")}</div>
      <div><label for="d3-dateSectionMonth">Today's Date:</label>${parts("d3")}</div>
      <div><label>Current Date, required</label>${parts("d4")}</div>`);
    const { results } = await workday.fillWorkday(doc, sampleData(), buildFacts(sampleData()), { now: "2026-12-11T12:00:00", wait: () => Promise.resolve() });
    for (const id of ["d1", "d2", "d3", "d4"]) assert.equal(typed(doc, id), "12/11/2026", id);
    assert.equal(results.filter((r) => r.key === "date" && r.status === "review").length, 4);
  });

  test("a date that is not the day of signing never gets today's date (2026-12-17)", async () => {
    const doc = dateStep(`
      <div data-automation-id="formField-a"><label>Date of Birth*</label><div role="group">${parts("b1")}</div></div>
      <div data-automation-id="formField-b"><label>Available start date</label><div role="group">${parts("b2")}</div></div>
      <div data-automation-id="formField-c"><label>Date Available</label>${parts("b3")}</div>
      <div data-automation-id="formField-d"><label>Graduation date*</label>${parts("b4")}</div>`);
    const { results } = await workday.fillWorkday(doc, sampleData(), buildFacts(sampleData()), { now: "2026-12-11T12:00:00", wait: () => Promise.resolve() });
    for (const id of ["b1", "b2", "b3", "b4"]) assert.equal(typed(doc, id), "//", id);
    assert.equal(results.filter((r) => r.status === "review").length, 0);
  });

  test("the signing date in Workday's recorded Self Identify shape gets today's date (2026-12-17)", async () => {
    const id = "selfIdentifiedDisabilityData--dateSignedOn";
    const box = (p) => `<input type="text" role="spinbutton" aria-label="${p}" id="${id}-dateSection${p}-input" data-automation-id="dateSection${p}-input">`;
    const doc = dateStep(`<div data-automation-id="formField-dateSignedOn"><label>Date<span>*</span></label><span id="cv">current value is MM/DD/YYYY</span>
      <div role="group" id="${id}" data-automation-id="dateInputWrapper" aria-labelledby="cv" aria-label="current value is MM/DD/YYYY">${box("Month")}${box("Day")}${box("Year")}
      <div role="button" data-automation-id="dateIcon" aria-label="Calendar"></div></div></div>
      <div data-automation-id="formField-dob"><label>Date of Birth*</label><div role="group" data-automation-id="dateInputWrapper" aria-label="current value is MM/DD/YYYY">${parts("dob")}</div></div>`);
    const { results } = await workday.fillWorkday(doc, sampleData(), buildFacts(sampleData()), { now: "2026-12-11T12:00:00", wait: () => Promise.resolve() });
    assert.deepEqual(["Month", "Day", "Year"].map((p) => doc.getElementById(`${id}-dateSection${p}-input`).value), ["12", "11", "2026"]);
    assert.equal(typed(doc, "dob"), "//");
    assert.equal(results.filter((r) => r.status === "review").length, 1);
  });
});
