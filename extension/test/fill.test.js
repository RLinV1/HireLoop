"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { load, sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAll, fillPage, attach } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");
const { display } = require("../src/content/text.js");

const quick = { wait: () => Promise.resolve(), getResume: async () => ({ name: "Sam_Seeker_Resume.pdf", type: "application/pdf", bytes: new Uint8Array([37, 80, 68, 70]) }) };

async function fillFixture(name, facts = buildFacts(sampleData())) {
  const dom = load(name);
  const doc = dom.window.document;
  const submits = [];
  doc.addEventListener("submit", (e) => { submits.push("submit"); e.preventDefault(); }, true);
  doc.querySelectorAll("[type=submit], button[type=submit], [data-automation-id*=next]").forEach((b) =>
    b.addEventListener("click", () => submits.push("click")));
  const results = await fillAll(scan(doc), facts, quick);
  const status = Object.fromEntries(results.map((r) => [display(r.d.label || r.d.placeholder || r.d.automation), r.status]));
  return { dom, doc, results, status, submits };
}

test("stopping mid-form keeps the earlier fields, types no later ones, and Fill again finishes", async () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  const facts = buildFacts(sampleData());
  let calls = 0;
  const first = await fillPage(() => scan(doc), facts, { wait: () => Promise.resolve(), stopped: () => ++calls > 2 });
  const filled = first.filter((r) => r.status === "filled");
  assert.ok(filled.length >= 1 && filled.length <= 2, "only the fields before the stop are filled");
  const typed = Array.from(doc.querySelectorAll("input, textarea")).map((e) => e.value).join("|");
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(Array.from(doc.querySelectorAll("input, textarea")).map((e) => e.value).join("|"), typed);
  const left = first.filter((r) => r.reason === "Not filled: you stopped it");
  assert.ok(left.length >= 1 && left.every((r) => r.status === "needs" && r.d.required));
  const again = await fillPage(() => scan(doc), facts, { wait: () => Promise.resolve() });
  assert.ok(again.filter((r) => r.status === "filled").length >= 1);
  assert.equal(doc.querySelector("#first_name").value, "Sam");
  assert.equal(doc.querySelector("#last_name").value, "Seeker");
});

test("greenhouse-like: fills facts, picks EEO options, leaves the rest", async () => {
  const { doc, status, submits } = await fillFixture("greenhouse-like.html");
  const v = (id) => doc.getElementById(id).value;
  assert.equal(v("first_name"), "Sam");
  assert.equal(v("last_name"), "Seeker");
  assert.equal(v("email"), "sam@example.com");
  assert.equal(v("phone"), "631-555-0100");
  assert.equal(v("job_application_location"), "Stony Brook, NY");
  assert.equal(v("q_linkedin"), "https://www.linkedin.com/in/sam-seeker-made-up-test-applicant");
  assert.equal(v("q_website"), "", "no website saved: blank");
  assert.equal(status["Website"], "unmatched", "optional and not saved: listed, not flagged");
  assert.equal(v("q_auth"), "1");
  assert.equal(v("q_sponsor"), "0");
  assert.equal(v("gender"), "3");
  assert.equal(v("hispanic_ethnicity"), "No");
  assert.equal(v("race"), "2");
  assert.equal(v("veteran_status"), "1");
  assert.equal(v("disability_status"), "2");
  assert.equal(v("preferred_name"), "", "no preferred name saved: never the first name");
  assert.equal(v("q_ref"), "", "someone else's email stays empty");
  assert.equal(v("q_hear"), "LinkedIn");
  assert.equal(v("q_why"), "", "written answers are drafted for review, never typed in unasked");
  assert.equal(status["Why do you want to work at Initech?"], "question");
  assert.equal(doc.getElementById("consent").checked, true, "a privacy box is ticked");
  assert.equal(status["I agree to the privacy policy"], "review", "and shown, to untick");
  assert.equal(doc.getElementById("g-recaptcha-response").value, "", "captchas are never touched");
  assert.equal(status["Resume/CV"], "needs", "jsdom has no DataTransfer; a browser attaches it");
  assert.deepEqual(submits, [], "nothing is submitted");
  for (const id of ["first_name", "q_auth", "gender"]) assert.equal(doc.getElementById(id).getAttribute("data-jfh"), "filled");
});

test("filling fires the events frameworks listen for, through the prototype setter", async () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  const input = doc.getElementById("first_name");
  // A framework-style value tracker: it replaces the element's own setter,
  // as React does, so only a change made underneath it is seen as typing.
  let tracked = "";
  const proto = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value");
  Object.defineProperty(input, "value", { configurable: true, get() { return proto.get.call(this); }, set(v) { tracked = v; proto.set.call(this, v); } });
  const seen = [];
  for (const type of ["input", "change", "focusout"]) input.addEventListener(type, (e) => seen.push(`${type}:${e.bubbles}`));
  await fillAll(scan(doc), buildFacts(sampleData()), quick);
  assert.equal(input.value, "Sam");
  assert.equal(tracked, "", "the element's own (framework) setter was bypassed");
  assert.deepEqual(seen, ["input:true", "change:true", "focusout:true"]);
});

test("lever-like: full name, radios and EEO wording variants", async () => {
  const { doc, status } = await fillFixture("lever-like.html");
  const q = (sel) => doc.querySelector(sel);
  assert.equal(q("[name=name]").value, "Sam Seeker");
  assert.equal(q("[name=email]").value, "sam@example.com");
  assert.equal(q("[name=location]").value, "Stony Brook, NY");
  assert.equal(q("[name=org]").value, "Acme");
  assert.equal(q("[name='urls[GitHub]']").value, "https://github.com/sam-seeker-made-up--test");
  assert.equal(q("[name='urls[Twitter]']").value, "");
  assert.equal(q("[name='cards[a1b2][field1]'][value=No]").checked, true);
  assert.equal(q("[name='cards[a1b2][field1]'][value=Yes]").checked, false);
  assert.equal(doc.querySelectorAll("[name='cards[a1b2][field2]']:checked").length, 0, "relocation not saved: no answer picked");
  assert.equal(status["Are you willing to relocate?"], "unmatched");
  assert.equal(q("[name='eeo[race]']").value, "Asian (Not Hispanic or Latino)");
  assert.equal(q("[name='eeo[veteran]']").value, "I am not a veteran");
  assert.equal(q("[name='eeo[gender]']").value, "Decline to self-identify");
});

test("ashby-like: button yes/no is clicked, combobox text is typed for review", async () => {
  const dom = load("ashby-like.html");
  const doc = dom.window.document;
  const clicks = [];
  doc.querySelectorAll(".yesno-option").forEach((b) => b.addEventListener("click", () => clicks.push(b.textContent)));
  const results = await fillAll(scan(doc), buildFacts(sampleData()), quick);
  const by = Object.fromEntries(results.map((r) => [display(r.d.label), r]));
  assert.equal(doc.getElementById("_systemfield_name").value, "Sam Seeker");
  assert.deepEqual(clicks, ["Yes"]);
  assert.equal(by["Location"].status, "review");
  assert.equal(doc.getElementById("loc").value, "Stony Brook, NY");
  assert.equal(by["Anything else you would like us to know?"].status, "question");
});

test("workday-like step: names, address, a listbox pick, prefilled country kept", async () => {
  const { doc, status, submits } = await fillFixture("workday-like.html");
  assert.equal(doc.getElementById("input-1").value, "Sam");
  assert.equal(doc.getElementById("input-2").value, "Seeker");
  assert.equal(doc.getElementById("input-3").value, "1 Main St");
  assert.equal(doc.getElementById("input-4").value, "Stony Brook");
  assert.equal(doc.getElementById("input-5").value, "11790");
  assert.equal(doc.getElementById("input-6").value, "631-555-0100");
  assert.equal(doc.getElementById("state-btn").textContent, "New York");
  assert.equal(status["State"], "filled");
  assert.equal(status["Country United States of America"], "kept");
  assert.equal(status["Phone Device Type"], "needs");
  assert.equal(status["Have you previously worked for Initech?"], "unmatched");
  assert.equal(doc.querySelectorAll("[name=candidateIsPreviousWorker]:checked").length, 0);
  assert.deepEqual(submits, [], "Save and Continue is the applicant's to press");
});

test("smartrecruiters-like: inputs inside shadow roots are filled", async () => {
  const { doc } = await fillFixture("smartrecruiters-like.html");
  const input = (field) => doc.querySelector(`[data-field=${field}]`).shadowRoot.querySelector("input");
  assert.equal(input("first-name").value, "Sam");
  assert.equal(input("last-name").value, "Seeker");
  assert.equal(input("email").value, "sam@example.com");
  assert.equal(input("confirm-email").value, "sam@example.com");
  assert.equal(input("city").value, "Stony Brook");
  assert.equal(input("linkedin").value, "https://www.linkedin.com/in/sam-seeker-made-up-test-applicant");
});

test("generic form: selects, dates, groups; unknowns, others' contacts and filled fields left", async () => {
  const { doc, status } = await fillFixture("generic.html");
  const q = (sel) => doc.querySelector(sel);
  assert.equal(q("[autocomplete=given-name]").value, "Sam");
  assert.equal(q("[placeholder='Email address']").value, "sam@example.com");
  assert.equal(q("[name=zip]").value, "11790");
  assert.equal(q("#st").value, "NY");
  assert.equal(q("#school").value, "Stony Brook University");
  assert.equal(q("#degree").value, "Bachelor's Degree");
  assert.equal(q("#major").value, "Computer Science");
  assert.equal(q("#grad").value, "2027-05");
  assert.equal(q("#start").value, "2027-06-01");
  assert.equal(q("#gpa").value, "3.8");
  assert.equal(q("#salary").value, "", "a yearly salary isn't derived from an hourly figure");
  assert.equal(q("#rate").value, "30");
  assert.equal(q("[name=adult][value=y]").checked, true);
  assert.equal(q("[name=dis][value='2']").checked, true);
  assert.equal(q("[name=pro][value=they]").checked, true);
  assert.equal(doc.querySelectorAll("[name=pro]:checked").length, 1);
  assert.equal(q("#em-name").value, "");
  assert.equal(q("#em-phone").value, "", "an emergency contact's phone is not the applicant's");
  assert.equal(q("#already").value, "Stony Brook", "the saved city replaces the one the site put there");
  assert.equal(status["City"], "review");
  assert.equal(q("#pw").value, "");
  assert.equal(q(".editor").textContent, "");
  assert.equal(status["Describe a time you solved a hard technical problem."], "question");
});

test("a site's answer in other capitals is replaced by the saved one", async () => {
  const filled = async (city, email) => {
    const { document } = new (require("jsdom").JSDOM)(`<form><label for="c">City*</label><input id="c" required value="${city}"><label for="e">Email*</label><input id="e" type="email" required value="${email}"></form>`, { pretendToBeVisual: true }).window;
    const results = await fillAll(scan(document), { city: "Brooklyn", email: "sam@example.com" }, quick);
    return [document.getElementById("c").value, results[0].status, document.getElementById("e").value, results[1].status];
  };
  assert.deepEqual(await filled("BROOKLYN", "Sam@Example.com"), ["Brooklyn", "review", "Sam@Example.com", "kept"]);
  assert.deepEqual(await filled("Brooklyn", "sam@example.com"), ["Brooklyn", "kept", "sam@example.com", "kept"]);
});

test("a second run changes nothing already filled", async () => {
  const dom = load("generic.html");
  const doc = dom.window.document;
  const facts = buildFacts(sampleData());
  await fillAll(scan(doc), facts, quick);
  const again = await fillAll(scan(doc), { ...facts, first_name: "Other" }, { ...quick, overwrite: false });
  assert.equal(doc.querySelector("[autocomplete=given-name]").value, "Sam");
  assert.equal(again.filter((r) => r.status === "filled").length, 0);
  const same = await fillAll(scan(doc), facts, quick);
  assert.equal(same.filter((r) => /^The site had put/.test(r.reason || "")).length, 0, "its own answers are never replaced");
});

test("with nothing saved, nothing is filled and required fields are flagged", async () => {
  const { doc, results } = await fillFixture("greenhouse-like.html", {});
  assert.equal(results.filter((r) => r.status === "filled").length, 0);
  assert.equal(doc.getElementById("first_name").value, "");
  assert.equal(doc.getElementById("gender").value, "");
});

test("a question that appears after an answer is filled in the same run", async () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  // The page shows the sponsorship question only once authorization is answered.
  const sponsor = doc.getElementById("q_sponsor").closest(".field");
  sponsor.hidden = true;
  doc.getElementById("q_auth").addEventListener("change", () => { sponsor.hidden = false; });
  const { fillPage } = require("../src/content/fill.js");
  const results = await fillPage(() => scan(doc), buildFacts(sampleData()), quick);
  assert.equal(doc.getElementById("q_auth").value, "1");
  assert.equal(doc.getElementById("q_sponsor").value, "0", "the revealed question is answered");
  assert.equal(results.filter((r) => r.d.el.id === "q_auth").length, 1, "each field is reported once");
});

test("a required date split in boxes is flagged, not filled", async () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  doc.getElementById("application_form").insertAdjacentHTML("beforeend",
    '<div><label id="from-l">From*</label><div role="group" aria-labelledby="from-l">' +
    '<input id="from-m" role="spinbutton" aria-label="Month" placeholder="MM" data-automation-id="dateSectionMonth-input">' +
    '<input id="from-y" role="spinbutton" aria-label="Year" placeholder="YYYY" data-automation-id="dateSectionYear-input"></div></div>');
  const results = await fillAll(scan(doc), buildFacts(sampleData()), quick);
  const of = (id) => results.find((r) => r.d.el.id === id);
  assert.equal(doc.getElementById("from-m").value, "");
  assert.equal(doc.getElementById("from-y").value, "");
  assert.equal(of("from-m").status, "needs");
  assert.equal(of("from-y").status, "needs");
});

// Live Greenhouse (job-boards.greenhouse.io, 2026-12-10): react-select opens
// only on a whole press, searches its server only once open, and keeps a
// hidden required stand-in input next to each list.
test("greenhouse live: a list that opens only on a press is filled, its stand-in input skipped", async () => {
  const { JSDOM } = require("jsdom");
  const doc = new JSDOM(`<!doctype html><body><form>
    <label id="deg-l" for="deg">Degree</label>
    <div class="select-shell"><input id="deg" role="combobox" aria-labelledby="deg-l" aria-expanded="false" aria-haspopup="true">
    <input required tabindex="-1" aria-hidden="true" value=""></div>
    <div id="menu"></div>
  </form></body>`, { url: "https://job-boards.greenhouse.io/acme/jobs/1", pretendToBeVisual: true }).window.document;
  const el = doc.getElementById("deg");
  el.addEventListener("click", () => {
    el.setAttribute("aria-expanded", "true");
    doc.getElementById("menu").innerHTML = ["High School", "Bachelor's Degree", "Master's Degree"]
      .map((t, i) => `<div role="option" id="o${i}">${t}</div>`).join("");
    doc.querySelectorAll("[role=option]").forEach((o) => o.addEventListener("click", () => { el.dataset.picked = o.textContent; }));
  });
  const fields = scan(doc);
  assert.equal(fields.filter((d) => !d.label).length, 0, "the hidden stand-in is not a field");
  const results = await fillAll(fields, buildFacts(sampleData()), quick);
  const deg = results.find((r) => r.d.el === el);
  assert.equal(deg.status, "filled");
  assert.equal(el.dataset.picked, "Bachelor's Degree");
});

test("a Workday listbox whose star is hidden from screen readers is required, and says so", async () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  doc.body.insertAdjacentHTML("beforeend", `
    <div data-automation-id="formField-source">
      <label id="source--source-label" for="source--source">How Did You Hear About Us?<abbr title="required" aria-hidden="true">*</abbr></label>
      <button type="button" id="source--source" name="source" aria-haspopup="listbox" aria-labelledby="source--source-label source--source">Select One</button>
    </div>`);
  const data = sampleData();
  const results = await fillAll(scan(doc), buildFacts(data), { wait: () => Promise.resolve() });
  const r = results.find((x) => x.d.el && x.d.el.id === "source--source");
  assert.equal(r.d.required, true);
  assert.equal(r.key, "how_heard");
  assert.equal(r.status, "needs", "required and not saved: flagged, not listed as optional");
});

test("a saved 'how did you hear' answer reaches the facts", () => {
  const data = sampleData();
  data.answers.how_heard = "LinkedIn";
  assert.equal(buildFacts(data).how_heard, "LinkedIn");
});

test("Lever's location search: typed with key presses, a suggestion picked, so leaving the box keeps it (Palantir, 2026-12-13)", async () => {
  const { JSDOM } = require("jsdom");
  const doc = new JSDOM(`<!doctype html><body><form class="application">
    <div class="application-question"><label>Current location<span class="required">✱</span>
      <input class="location-input" id="location-input" type="text" name="location" required>
      <input type="hidden" id="selected-location" name="selectedLocation">
      <div class="dropdown-container" style="display:none"><div class="dropdown-results"></div>
        <div class="dropdown-no-results">No location found. Try entering a different location</div>
        <div class="dropdown-loading-results">Loading</div></div>
    </label></div></form></body>`).window.document;
  // Lever's retrieveLocations.js, in short: a key press searches; a press on a
  // result picks it; leaving the box with the list still open empties it.
  const box = doc.getElementById("location-input");
  const container = doc.querySelector(".dropdown-container");
  const results = doc.querySelector(".dropdown-results");
  const places = ["Stony Brook, NY, USA", "Stony Point, NY, USA"];
  box.addEventListener("input", () => { container.style.display = "block"; });
  box.addEventListener("keydown", () => {
    results.innerHTML = places.filter((p) => p.toLowerCase().startsWith(box.value.toLowerCase().split(",")[0]))
      .map((p, i) => `<div class="dropdown-location" id="location-${i}">${p}</div>`).join("");
  });
  box.addEventListener("blur", () => {
    if (container.style.display !== "none") { box.value = ""; doc.getElementById("selected-location").value = ""; }
  });
  doc.addEventListener("mousedown", (e) => {
    if (!e.target.classList.contains("dropdown-location")) return;
    container.style.display = "none";
    box.value = e.target.textContent;
    doc.getElementById("selected-location").value = e.target.id;
    results.innerHTML = "";
  });
  const out = await fillAll(scan(doc), buildFacts({ profile: { location: "Stony Brook, NY" }, answers: {} }), quick);
  const r = out.find((x) => x.d.el === box);
  assert.equal(r.status, "filled");
  assert.equal(box.value, "Stony Brook, NY, USA");
  assert.equal(doc.getElementById("selected-location").value, "location-0");
  box.dispatchEvent(new doc.defaultView.FocusEvent("blur"));
  assert.equal(box.value, "Stony Brook, NY, USA", "leaving the box keeps the pick");
});

test("a page that empties its boxes as its script starts (Greenhouse's React, 2026-12-13) gets them filled again", async () => {
  const { fillPage } = require("../src/content/fill.js");
  const { JSDOM } = require("jsdom");
  const doc = new JSDOM(`<!doctype html><body><form>
    <label for="first_name">First Name</label><input id="first_name" type="text">
    <label for="email">Email</label><input id="email" type="text">
  </form></body>`).window.document;
  // The page's own script takes over a moment after the fill and resets the
  // boxes to its own empty state, as React's hydration did on the live page.
  let hydrated = false;
  const wait = async () => {
    if (!hydrated) {
      hydrated = true;
      doc.getElementById("first_name").value = "";
      doc.getElementById("email").value = "";
    }
  };
  const results = await fillPage(() => scan(doc), buildFacts(sampleData()), { wait });
  assert.equal(doc.getElementById("first_name").value, "Sam");
  assert.equal(doc.getElementById("email").value, "sam@example.com");
  assert.equal(results.filter((r) => r.d.el.id === "first_name").length, 1, "one result per box");
});

test("a list's options are its own: another list left open is not read (Greenhouse's phone country beside Location, 2026-12-13)", async () => {
  const { JSDOM } = require("jsdom");
  const doc = new JSDOM(`<!doctype html><body><form>
    <div class="phone"><label for="country">Country</label>
      <div class="select__container"><input id="country" role="combobox" aria-autocomplete="list" type="text">
        <div class="select__menu" role="listbox"><div role="option">Afghanistan+93</div><div role="option">Albania+355</div></div></div></div>
    <div class="loc"><label for="candidate-location">Location (City)</label>
      <div class="select__container"><input id="candidate-location" role="combobox" aria-autocomplete="list" type="text"></div></div>
  </form></body>`).window.document;
  const loc = doc.getElementById("candidate-location");
  const box = loc.parentElement;
  // The city search answers from a server, a few looks after the typing.
  let asked = null;
  let looks = 0;
  loc.addEventListener("input", () => { box.querySelector("[role=listbox]")?.remove(); asked = loc.value; looks = 0; });
  const ctx = { ...quick, wait: async () => {
    looks++;
    if (asked && looks === 3 && /stony brook/i.test(asked) && !box.querySelector("[role=listbox]")) {
      box.insertAdjacentHTML("beforeend", `<div class="select__menu" role="listbox"><div role="option">Stony Brook, New York, United States</div></div>`);
      box.querySelector("[role=option]").addEventListener("click", (e) => { box.dataset.picked = e.target.textContent; });
    }
  } };
  const out = await fillAll(scan(doc).filter((d) => d.el === loc), buildFacts({ profile: { location: "Stony Brook, NY" }, answers: {} }), ctx);
  assert.equal(out[0].status, "filled");
  assert.equal(out[0].value, "Stony Brook, New York, United States");
  assert.equal(box.dataset.picked, "Stony Brook, New York, United States");
});

test("a resume HireLoop couldn't send says why, not that there is none (2026-12-13)", async () => {
  const { JSDOM } = require("jsdom");
  const doc = new JSDOM(`<!doctype html><form><label for="r">Resume/CV</label><input type="file" id="r"></form>`).window.document;
  const facts = buildFacts(sampleData());
  const fields = scan(doc).filter((d) => d.el.id === "r");
  const failed = await fillAll(fields, facts, { ...quick, getResume: async () => ({ error: "Resume file not found" }) });
  assert.equal(failed[0].status, "needs");
  assert.match(failed[0].reason, /Couldn't get your resume from HireLoop \(Resume file not found\)/);
  const none = await fillAll(fields, facts, { ...quick, getResume: async () => null });
  assert.equal(none[0].reason, "No resume on your profile to attach");
});

test("a drafted answer to a number box goes in as its number (2026-12-13)", () => {
  const { JSDOM } = require("jsdom");
  const { fillAnswer } = require("../src/content/fill.js");
  const doc = new JSDOM(`<!doctype html><form><label for="y">How many years of relevant work experience do you have?</label><input type="number" id="y"></form>`).window.document;
  const d = scan(doc)[0];
  assert.equal(require("../src/content/matcher.js").match(d).key, "question");
  assert.equal(fillAnswer(d, "About 2 years, from my internships."), true);
  assert.equal(d.el.value, "2");
  const empty = new JSDOM(`<!doctype html><form><label for="y">How many years?</label><input type="number" id="y"></form>`).window.document;
  assert.equal(fillAnswer(scan(empty)[0], "I'd rather discuss this."), false);
});

test("a date box for the day the form is filled gets today's date, in the box's format (2026-12-13)", async () => {
  const { JSDOM } = require("jsdom");
  const doc = new JSDOM(`<!doctype html><form>
    <div><h4>Voluntary Self-Identification of Disability</h4>
      <label>Name<input type="text" name="eeo[disabilitySignature]" id="sig"></label>
      <label>Date<input type="text" name="eeo[disabilitySignatureDate]" id="d1" placeholder="MM/DD/YYYY"></label></div>
    <label>Today's date<input type="date" id="d2"></label>
    <label>Date available to start<input type="text" id="d3"></label>
  </form>`).window.document;
  const now = new Date();
  const p = (n) => String(n).padStart(2, "0");
  const out = await fillAll(scan(doc), buildFacts(sampleData()), quick);
  const by = (id) => out.find((r) => r.d.el.id === id);
  assert.equal(doc.getElementById("d1").value, `${p(now.getMonth() + 1)}/${p(now.getDate())}/${now.getFullYear()}`);
  assert.equal(doc.getElementById("d2").value, `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`);
  assert.equal(doc.getElementById("sig").value, "", "the signature is the applicant's");
  assert.notEqual(by("d3") && by("d3").key, "today");
});

test("a search box is searched only after the list the field before left open is closed (Greenhouse, 2026-12-13)", async () => {
  const { JSDOM } = require("jsdom");
  const doc = new JSDOM(`<!doctype html><body><form>
    <div><label for="country">Country</label><div class="select__container"><input id="country" role="combobox" type="text"></div></div>
    <div><label for="candidate-location">Location (City)</label><div class="select__container"><input id="candidate-location" role="combobox" type="text"></div></div>
  </form></body>`).window.document;
  const country = doc.getElementById("country");
  const loc = doc.getElementById("candidate-location");
  let countryClosed = false;
  country.addEventListener("keydown", (e) => { if (e.key === "Escape") countryClosed = true; });
  country.focus();
  // The city list searches only once the other list is shut.
  loc.addEventListener("input", () => {
    const box = loc.parentElement;
    box.querySelector("[role=listbox]")?.remove();
    if (countryClosed && /stony brook/i.test(loc.value)) {
      box.insertAdjacentHTML("beforeend", `<div role="listbox"><div role="option">Stony Brook, New York, United States</div></div>`);
    }
  });
  const out = await fillAll(scan(doc).filter((d) => d.el === loc), buildFacts({ profile: { location: "Stony Brook, NY" }, answers: {} }), quick);
  assert.equal(countryClosed, true);
  assert.equal(out[0].status, "filled");
});

test("what the applicant types while a fill runs is not written over", async () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  const fields = scan(doc);
  doc.getElementById("phone").value = "+44 7000 TYPED";
  const results = await fillAll(fields, buildFacts(sampleData()), quick);
  assert.equal(doc.getElementById("phone").value, "+44 7000 TYPED");
  assert.equal(results.find((r) => r.d.el.id === "phone").status, "kept");
  assert.equal(doc.getElementById("first_name").value, "Sam");
});

async function whileFilling(body, during, facts = buildFacts(sampleData()), ctx = {}) {
  const { JSDOM } = require("jsdom");
  const doc = new JSDOM(body, { url: "https://example.test/apply", pretendToBeVisual: true }).window.document;
  const slow = async () => {
    during(doc);
    return null;
  };
  const results = await fillAll(scan(doc), facts, { wait: () => Promise.resolve(), getResume: slow, ...ctx });
  return { doc, status: Object.fromEntries(results.map((r) => [r.d.el.id, r.status])) };
}

test("a cover letter or preferred name typed while a fill runs is kept", async () => {
  const facts = buildFacts(sampleData());
  delete facts.preferred_name;
  const { doc, status } = await whileFilling(
    `<label>Resume<input type="file" id="r"></label><label>Cover letter<textarea id="c" name="cover_letter"></textarea></label><label>Preferred first name*<input id="n" required></label>`,
    (d) => {
      d.getElementById("c").value = "MY OWN WORDS";
      d.getElementById("n").value = "Robin";
    },
    facts,
    { getCoverLetter: async () => ({ letter: { id: "1", name: "L", text: "SAVED LETTER" }, match: "default" }) },
  );
  assert.equal(doc.getElementById("c").value, "MY OWN WORDS");
  assert.equal(doc.getElementById("n").value, "Robin");
  assert.equal(status.c, "kept");
  assert.equal(status.n, "kept");
});

test("a dial code the page wrote during a fill is not a phone number", async () => {
  const { doc } = await whileFilling(`<label>Resume<input type="file" id="r"></label><label>Phone<input id="t" type="tel"></label>`, (d) => {
    d.getElementById("t").value = "+1";
  });
  assert.equal(doc.getElementById("t").value, "631-555-0100");
});

test("a list, radio or checkbox choice made while a fill runs is kept", async () => {
  const body = `<label>Resume<input type="file" id="r"></label>
    <label>State<select id="s"><option value="">Select</option><option>New York</option><option>Texas</option></select></label>
    <fieldset><legend>Are you legally authorized to work in the United States?</legend><label><input type="radio" name="a" id="yes">Yes</label><label><input type="radio" name="a" id="no">No</label></fieldset>
    <label><input type="checkbox" id="age">Are you at least 18 years of age?</label>`;
  const untouched = await whileFilling(body, () => {});
  assert.equal(untouched.doc.getElementById("s").value, "New York");
  assert.equal(untouched.doc.getElementById("yes").checked, true);
  const { doc } = await whileFilling(body, (d) => {
    d.getElementById("s").value = "Texas";
    d.getElementById("no").checked = true;
  });
  assert.equal(doc.getElementById("s").value, "Texas");
  assert.equal(doc.getElementById("no").checked, true);
});

test("countLeft: a step that only asks for a file is not an application ready to submit", () => {
  const { countLeft } = require("../src/content/fill.js");
  const upload = { status: "filled", key: "resume", d: { kind: "file" } };
  assert.equal(countLeft([upload], null).account, true);
  assert.equal(countLeft([upload, { status: "never", d: { kind: "text" } }], null).account, true);
  assert.equal(countLeft([upload, { status: "filled", key: "first_name", d: { kind: "text" } }], null).account, false);
});

test("countLeft: a page whose only field is never touched holds no form; every empty required field counts", () => {
  const { countLeft } = require("../src/content/fill.js");
  assert.equal(countLeft([{ status: "never", d: {} }], null).total, 0);
  assert.equal(countLeft([{ status: "unmatched", d: {} }, { status: "unmatched", d: {} }], null).total, 0);
  assert.deepEqual(
    countLeft([{ status: "filled", d: {} }, { status: "needs", soft: true, d: { required: true } }, { status: "needs", soft: true, d: {} }, { status: "question", d: { required: true } }], null),
    { total: 4, needs: 1, questions: 1, account: false, ticked: [] },
  );
});

test("countLeft: a first step that only asks for an email is not an application ready to submit", () => {
  const { countLeft } = require("../src/content/fill.js");
  const email = { status: "filled", key: "email", d: { required: true } };
  assert.equal(countLeft([email], null).account, true);
  assert.equal(countLeft([email, { status: "unmatched", key: null, d: {} }], null).account, true);
  assert.equal(countLeft([email, { status: "filled", key: "resume", d: {} }], null).account, false);
});

test("countLeft: a page whose only answers are its own pickers holds no application", () => {
  const { countLeft } = require("../src/content/fill.js");
  const language = { status: "kept", key: "languages", d: {} };
  assert.equal(countLeft([language, { status: "never", d: {} }], null).total, 0);
  assert.equal(countLeft([{ status: "filled", key: "location", d: {} }, { status: "kept", key: "country", d: {} }, { status: "unmatched", key: null, d: {} }], null).total, 0);
  assert.ok(countLeft([language, { status: "filled", key: "first_name", d: {} }], null).total > 0);
  assert.ok(countLeft([{ status: "filled", key: "city", d: {} }, { status: "needs", key: null, d: { required: true } }], null).total > 0);
});

test("countLeft: a first step that only asks how to reach the applicant is not ready to submit", () => {
  const { countLeft } = require("../src/content/fill.js");
  const step = [{ status: "filled", key: "email", d: {} }, { status: "kept", key: "phone_country", d: {} }, { status: "filled", key: "phone", d: {} }];
  assert.equal(countLeft(step, null).account, true);
  assert.equal(countLeft([...step, { status: "filled", key: "first_name", d: {} }], null).account, false);
});

function uploadPage(onFile) {
  const dom = load("generic.html");
  const doc = dom.window.document;
  doc.body.innerHTML = `<header data-automation-id="header"><button aria-haspopup="listbox" id="settings">Settings</button></header>
    <div id="one"><label for="cv">Resume/CV</label><input type="file" id="cv"></div>
    <div id="two"><label for="other">Writing sample</label><input type="file" id="other"></div>`;
  const W = dom.window;
  W.DataTransfer = class { constructor() { this.files = []; this.items = { add: (f) => this.files.push(f) }; } };
  const cv = doc.getElementById("cv");
  let held = [];
  let uploads = 0;
  Object.defineProperty(cv, "files", { get: () => held, set: (f) => { held = f; } });
  cv.addEventListener("change", () => {
    uploads++;
    const [file] = held;
    held = [];
    onFile(doc, file);
  });
  const run = () => fillAll(scan(doc), buildFacts(sampleData()), { wait: () => new Promise((resolve) => setTimeout(resolve, 1)), getResume: async () => ({ name: "Sam_Seeker_Resume.pdf", bytes: new Uint8Array([1]) }) });
  return { doc, run, uploads: () => uploads };
}

test("an upload box that empties itself counts as attached once the page shows the file, and never twice", async () => {
  const { run, uploads } = uploadPage((doc, file) => {
    setTimeout(() => doc.getElementById("one").insertAdjacentHTML("beforeend", `<p>${file.name}</p>`), 0);
  });
  const status = async () => (await run()).find((r) => r.key === "resume").status;
  assert.equal(await status(), "filled");
  assert.equal(await status(), "kept");
  assert.equal(uploads(), 1);
});

function avaturePage() {
  const { doc, run, uploads } = uploadPage(() => {});
  doc.body.innerHTML = `<ul><li><a class="list__item__link" id="paste" data-registermethod="paste">Copy &amp; Paste</a></li>
    <li><a class="list__item__link" id="pick" data-registermethod="file">From Device</a></li></ul>
    <form id="manualRegisterMethodsForm"><fieldset id="pickFieldSetContainer" class="manualRegisterMethodExtra" style="display:none">
      <label for="resumeFile">From Device</label><input type="file" id="resumeFile" name="resumeFile" style="display:none">
      <span id="fileNameContainer">No file selected</span><button type="submit" id="go">Continue</button></fieldset></form>`;
  const input = doc.getElementById("resumeFile");
  const seen = { pickers: 0, continues: 0 };
  let held = [];
  Object.defineProperty(input, "files", { get: () => held, set: (f) => { held = f; } });
  input.addEventListener("change", () => { doc.getElementById("fileNameContainer").textContent = held[0].name; });
  input.addEventListener("click", (event) => { if (!event.defaultPrevented) seen.pickers++; });
  doc.getElementById("go").addEventListener("click", () => seen.continues++);
  doc.getElementById("pick").addEventListener("click", () => {
    doc.getElementById("pickFieldSetContainer").style.display = "";
    input.click();
  });
  const shown = () => doc.getElementById("pickFieldSetContainer").style.display !== "none";
  return { doc, run, uploads, seen, shown, input, held: () => held };
}

test("Avature's From Device: the resume goes in, its hidden step opens, and no file window or Continue press", async () => {
  const page = avaturePage();
  const resume = (await page.run()).find((r) => r.key === "resume");
  assert.equal(resume.status, "filled");
  assert.equal(page.held()[0].name, "Sam_Seeker_Resume.pdf");
  assert.equal(page.shown(), true);
  assert.deepEqual(page.seen, { pickers: 0, continues: 0 });
  assert.equal((await page.run()).find((r) => r.key === "resume").status, "kept");
});

test("Avature's From Device: a file already in the closed step opens it on Fill again", async () => {
  const page = avaturePage();
  page.input.files = [{ name: "Sam_Seeker_Resume.pdf" }];
  assert.equal((await page.run()).find((r) => r.key === "resume").status, "filled");
  assert.equal(page.shown(), true);
});

test("switching resumes sends the new file even when both have the same name", async () => {
  const { doc, run, uploads } = uploadPage((page, file) => page.getElementById("one").insertAdjacentHTML("beforeend", `<p>${file.name}</p>`));
  await run();
  const file = { name: "Sam_Seeker_Resume.pdf", bytes: new Uint8Array([2]) };
  assert.equal(await attach(doc.getElementById("cv"), file, () => Promise.resolve(), true), "filled");
  assert.equal(uploads(), 2);
});

test("an upload box that empties itself and shows nothing still needs the applicant", async () => {
  const { run } = uploadPage(() => {});
  assert.equal((await run()).find((r) => r.key === "resume").status, "needs");
});

test("a menu in the page's header is not a form field", () => {
  const { doc } = uploadPage(() => {});
  assert.ok(!scan(doc).some((d) => d.el.id === "settings"));
});

test("a dropdown named 'Select One Required' is asked by its legend, and so is a checkbox set inside it", () => {
  const doc = load("workday-questions.html").window.document;
  const fields = Object.fromEntries(scan(doc).map((d) => [d.el.id, d]));
  assert.equal(display(fields.age.label), "Are you currently 18 years of age or older?");
  assert.equal(fields.age.required, true);
  assert.match(fields.rel0.label, /^If you have a relative employed by Initech/);
  assert.equal(fields.rel0.kind, "checkboxes");
  doc.getElementById("age").textContent = "Yes";
  doc.getElementById("age").setAttribute("aria-label", " Yes Required");
  const age = scan(doc).find((d) => d.el.id === "age");
  assert.equal(display(age.label), "Are you currently 18 years of age or older?");
  assert.equal(age.filled, true);
});

test("18 or older is Yes unless the applicant saved another answer, and stands for them to check", async () => {
  const ask = async (saved) => {
    const doc = load("generic.html").window.document;
    doc.body.innerHTML = `<label for="age">Are you 18 years of age or older?*</label><select id="age"><option value="">Select</option><option>Yes</option><option>No</option></select>`;
    const data = sampleData();
    data.answers.age_18_or_over = saved;
    const [r] = await fillAll(scan(doc), buildFacts(data), {});
    return [doc.getElementById("age").value, r.status];
  };
  assert.deepEqual(await ask(null), ["Yes", "review"]);
  assert.deepEqual(await ask("yes"), ["Yes", "filled"]);
  assert.deepEqual(await ask("no"), ["No", "filled"]);
});

test("a question that only holds the number 18 gets no age answer", () => {
  const { match } = require("../src/content/matcher.js");
  for (const q of ["Do you have 18+ months of experience with Python?", "Have you completed 18 or more credits?", "Do you have at least 18 hours/week availability?"]) {
    assert.notEqual(match({ kind: "select", label: q, aria: "", name: "", id: "", placeholder: "", autocomplete: "", automation: "", options: [] }).key, "age_18_or_over", q);
  }
});

test("a chosen react-select value counts as filled, so Fill again leaves it", () => {
  const doc = load("generic.html").window.document;
  doc.body.innerHTML = `<label for="city">Location (City)</label><div class="select__container"><div class="select__control"><div class="select__value-container">
    <div class="select__single-value">Stony Brook, New York, United States</div><div class="select__input-container"><input id="city" role="combobox" class="select__input"></div></div></div></div>`;
  assert.equal(scan(doc).find((d) => d.el.id === "city").filled, true);
  doc.querySelector(".select__single-value").remove();
  assert.equal(scan(doc).find((d) => d.el.id === "city").filled, false);
});

test("a file name elsewhere on the page, or inside a longer one, is not an attached resume", async () => {
  for (const where of ["far", "near"]) {
    const { doc, run, uploads } = uploadPage((page, file) => page.getElementById("one").insertAdjacentHTML("beforeend", `<p>${file.name}</p>`));
    doc.getElementById("two").remove();
    if (where === "far") {
      const cv = doc.getElementById("one");
      for (let i = 0; i < 6; i++) { const wrap = doc.createElement("div"); cv.parentElement.insertBefore(wrap, cv); wrap.append(cv); if (i) wrap.append(wrap.firstChild); }
      doc.body.insertAdjacentHTML("beforeend", "<p>Recently used: Sam_Seeker_Resume.pdf</p>");
    } else doc.getElementById("one").insertAdjacentHTML("beforeend", "<p>old_Sam_Seeker_Resume.pdf</p>");
    await run();
    assert.equal(uploads(), 1, where);
  }
});

test("an empty list beside a chosen one is still empty", () => {
  const doc = load("generic.html").window.document;
  doc.body.innerHTML = `<div class="form-container"><div><div class="x-control"><div class="singleValue">Austin</div><input id="a" role="combobox" aria-label="City"></div></div>
    <div><div class="x-control"><input id="b" role="combobox" aria-label="State"></div></div></div>`;
  const filled = Object.fromEntries(scan(doc).map((d) => [d.el.id, d.filled]));
  assert.deepEqual(filled, { a: true, b: false });
});

test("two lists under one legend keep their own names", () => {
  const doc = load("generic.html").window.document;
  doc.body.innerHTML = `<fieldset><legend>Graduation date</legend><button id="m" aria-haspopup="listbox" aria-label="Month Required">Month</button><button id="y" aria-haspopup="listbox" aria-label="Year Required">Year</button></fieldset>`;
  assert.deepEqual(scan(doc).map((d) => d.label), ["Month Required", "Year Required"]);
});

async function fillGraduation(reject) {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  doc.body.innerHTML = '<form><label for="g">Anticipated Graduation Date</label><input id="g" type="text" placeholder="Pick date..."></form>';
  const box = doc.getElementById("g");
  box.addEventListener("change", () => { if (reject.test(box.value)) box.value = ""; });
  const [result] = await fillAll(scan(doc), buildFacts(sampleData()), quick);
  return { box, result };
}

test("a graduation date box gets the full date first, flagged because only the month was saved", async () => {
  const { box, result } = await fillGraduation(/^$/);
  assert.equal(box.value, "05/01/2027");
  assert.equal(result.status, "review");
});

test("a graduation date box that drops a full date gets month and year", async () => {
  const { box, result } = await fillGraduation(/^\d+\/\d+\/\d+$/);
  assert.equal(box.value, "05/2027");
  assert.equal(result.status, "filled");
});

test("a graduation date box that keeps neither is left for the applicant", async () => {
  const { box, result } = await fillGraduation(/./);
  assert.equal(box.value, "");
  assert.equal(result.status, "needs");
});

test("a borough's search types New York City after its own name finds nothing", async () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  doc.body.innerHTML = '<form><label for="loc">Location</label><input id="loc" type="text" role="combobox" aria-autocomplete="list" aria-controls="list"><ul id="list" role="listbox"></ul></form>';
  const box = doc.getElementById("loc");
  const list = doc.getElementById("list");
  const typed = [];
  box.addEventListener("input", () => {
    typed.push(box.value);
    list.innerHTML = box.value === "New York City" ? '<li role="option">New York City, New York, United States</li>' : "";
    for (const o of list.children) o.addEventListener("click", () => { box.value = o.textContent; list.innerHTML = ""; });
  });
  const data = sampleData();
  data.profile.location = "Brooklyn, New York";
  const [result] = await fillAll(scan(doc), buildFacts(data), quick);
  assert.deepEqual(typed.filter(Boolean).slice(0, 3), ["Brooklyn, New York", "Brooklyn", "New York City"]);
  assert.equal(result.status, "filled");
  assert.equal(box.value, "New York City, New York, United States");
});

test("with no saved answer, 'how did you hear' is LinkedIn", () => {
  assert.equal(buildFacts(sampleData()).how_heard, "LinkedIn");
});

test("a list without the saved answer gets its closest option, marked to check", async () => {
  const doc = load("greenhouse-like.html").window.document;
  doc.body.innerHTML = '<form><label for="m">Major</label><select id="m"><option value="">Select...</option><option>Computer Engineering</option><option>Computer Science</option></select></form>';
  const facts = { ...buildFacts(sampleData()), field_of_study: "Computer" };
  const [result] = await fillAll(scan(doc), facts, quick);
  assert.equal(doc.getElementById("m").value, "Computer Science");
  assert.equal(result.status, "review");
  assert.match(result.reason, /Closest option to your saved answer \(Computer\)/);
});

test("a search box that drops free text gets the closest suggestion, marked to check", async () => {
  const doc = load("greenhouse-like.html").window.document;
  doc.body.innerHTML = '<form><label for="s">School</label><input id="s" type="text" role="combobox" aria-autocomplete="list" aria-controls="list"><ul id="list" role="listbox"></ul></form>';
  const box = doc.getElementById("s");
  const list = doc.getElementById("list");
  let picked = "";
  box.addEventListener("input", () => {
    list.innerHTML = box.value ? '<li role="option">Stony Point College</li><li role="option">SUNY at Stony Brook</li>' : "";
    for (const o of list.children) o.addEventListener("click", () => { picked = box.value = o.textContent; list.innerHTML = ""; });
  });
  box.addEventListener("focusout", () => { if (box.value !== picked) box.value = ""; });
  const facts = { ...buildFacts(sampleData()), school: "Stony Brook University" };
  const [result] = await fillAll(scan(doc), facts, quick);
  assert.equal(box.value, "SUNY at Stony Brook");
  assert.equal(result.status, "review");
});

test("a school under another of its names is the closest one, and an added campus, place or word order is not", () => {
  const { choose, closest } = require("../src/content/options.js");
  const near = (value, label) => [choose, closest].map((f) => f("school", value, [{ label }], {}));
  for (const label of ["SUNY Stony Brook", "State University of New York at Stony Brook", "The State University of New York - Stony Brook", "Stony Brook University (SUNY)"]) {
    assert.deepEqual(near("Stony Brook University", label), [-1, 0], label);
  }
  assert.deepEqual(near("Stony Brook University", "Stony Brook University"), [0, 0]);
  assert.deepEqual(near("The University of Texas", "University of Texas"), [0, 0]);
  assert.deepEqual(near("University of Texas at Austin", "University of Texas - Austin"), [-1, 0]);
  for (const [value, label] of [
    ["Stony Brook University", "SUNY Buffalo"], ["Stony Brook University", "Stony Brook Medicine"],
    ["University of Maryland", "University of Maryland Baltimore"], ["University of Texas", "University of Texas at Arlington"],
    ["Miami University", "University of Miami"], ["York University", "New York University"], ["Boston University", "Boston College"],
    ["Boston University", "University of Massachusetts Boston"], ["University of California San Diego", "University of California San Francisco"],
  ]) {
    assert.deepEqual(near(value, label), [-1, -1], value + " / " + label);
  }
});

async function schoolList(school, answer, delay) {
  const doc = load("greenhouse-like.html").window.document;
  doc.body.innerHTML = '<form><label for="s">School</label><input id="s" type="text" role="combobox" aria-autocomplete="list" aria-controls="list"><ul id="list" role="listbox"></ul></form>';
  const box = doc.getElementById("s");
  const list = doc.getElementById("list");
  let picked = "";
  let timer;
  const put = (labels) => {
    list.innerHTML = labels.map((label) => `<li role="option">${label}</li>`).join("");
    for (const o of list.children) o.addEventListener("click", () => { picked = box.value = o.textContent; list.innerHTML = ""; });
  };
  let waited = 0;
  box.addEventListener("input", () => {
    const query = box.value;
    timer = null;
    put([]);
    if (delay && query) timer = { at: waited + delay, labels: answer(query) };
    else put(answer(query));
  });
  box.addEventListener("focusout", () => { if (box.value !== picked) box.value = ""; });
  const wait = async (ms) => {
    waited += ms;
    if (timer && waited >= timer.at) { put(timer.labels); timer = null; }
  };
  const [result] = await fillAll(scan(doc), { ...buildFacts(sampleData()), school }, { ...quick, wait });
  return [box.value, result.status];
}

test("a school is searched by its short name, and Other is taken only after a search that listed options", async () => {
  const stony = "Stony Brook University";
  assert.deepEqual(await schoolList(stony, (q) => (q === "Stony Brook" ? ["SUNY Stony Brook"] : [])), ["SUNY Stony Brook", "review"]);
  assert.deepEqual(await schoolList(stony, (q) => (q === "Stony Brook" ? ["SUNY Stony Brook", "Other"] : ["Other"])), ["SUNY Stony Brook", "review"]);
  assert.deepEqual(await schoolList(stony, () => ["Clemson", "Other (not Listed)"]), ["Other (not Listed)", "review"]);
  assert.deepEqual(await schoolList(stony, (q) => (q ? [stony, "Other"] : ["Aarhus University", "Other"]), 5000), ["", "needs"]);
});

test("a short school search never takes a different university", async () => {
  assert.deepEqual(await schoolList("Miami University", (q) => (q === "Miami" ? ["University of Miami"] : [])), ["", "needs"]);
  assert.deepEqual(await schoolList("Boston University", (q) => (q === "Boston" ? ["University of Massachusetts Boston"] : [])), ["", "needs"]);
});

function twoLists(control, delay) {
  const doc = load("greenhouse-like.html").window.document;
  doc.body.innerHTML = '<form><div><label id="l1">Are you legally authorized to work in the United States?</label>' + control("a", "l1")
    + '</div><div><label id="l2">Will you require sponsorship?</label>' + control("b", "l2") + '</div></form><div id="portal"></div>';
  const picked = {};
  for (const id of ["a", "b"]) {
    const box = doc.getElementById(id);
    box.addEventListener("click", () => setTimeout(() => {
      const portal = doc.getElementById("portal");
      portal.innerHTML = '<ul role="listbox"><li role="option">Yes</li><li role="option">No</li></ul>';
      box.setAttribute("aria-expanded", "true");
      for (const o of portal.querySelectorAll("li")) o.addEventListener("click", () => { picked[id] = o.textContent; portal.innerHTML = ""; box.setAttribute("aria-expanded", "false"); });
    }, delay));
  }
  return { doc, picked };
}

const BUTTON_LIST = (id, label) => `<button type="button" id="${id}" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="${label}"></button>`;
const INPUT_LIST = (id, label) => `<input id="${id}" role="combobox" aria-expanded="false" aria-labelledby="${label}">`;

for (const [name, control] of [["list buttons", BUTTON_LIST], ["comboboxes", INPUT_LIST]]) {
  test(`two ${name} drawing one list late at the end of the page each get their own answer`, async () => {
    for (const delay of [200, 320]) {
      const { doc, picked } = twoLists(control, delay);
      await fillAll(scan(doc), buildFacts(sampleData()), {});
      assert.deepEqual(picked, { a: "Yes", b: "No" }, `${delay} ms`);
    }
  });
}

test("an option another control names as its own is never picked", async () => {
  for (const claim of ['aria-controls="theirs"', 'aria-owns="theirs"', 'aria-activedescendant="first"']) {
    const doc = load("greenhouse-like.html").window.document;
    doc.body.innerHTML = '<form><div><label id="l1">Are you legally authorized to work in the United States?</label><button type="button" aria-haspopup="listbox" aria-labelledby="l1"></button></div></form>'
      + `<div ${claim}></div><ul id="theirs" role="listbox"><li id="first" role="option">Yes</li><li role="option">No</li></ul>`;
    let clicked = 0;
    for (const o of doc.querySelectorAll("li")) o.addEventListener("click", () => { clicked++; });
    const [result] = await fillAll(scan(doc), buildFacts(sampleData()), quick);
    assert.deepEqual([result.status, clicked], ["needs", 0], claim);
  }
});

test("a closed react-select that opens only on a press is pressed without first waiting out its options", async () => {
  const doc = load("greenhouse-like.html").window.document;
  doc.body.innerHTML = '<form><label for="d">Are you legally authorized to work in the United States?</label><input id="d" class="select__input" role="combobox" aria-expanded="false" type="text"><ul id="list"></ul></form>';
  const box = doc.getElementById("d");
  box.addEventListener("mousedown", (e) => {
    if (e.buttons !== 1) return;
    box.setAttribute("aria-expanded", "true");
    doc.getElementById("list").innerHTML = '<li role="option">Yes</li><li role="option">No</li>';
  });
  let waited = 0;
  const [result] = await fillAll(scan(doc), buildFacts(sampleData()), { ...quick, wait: async (ms) => { waited += ms; } });
  assert.equal(result.status, "filled");
  assert.ok(waited <= 500, `${waited} ms`);
});

test("a custom list or Yes/No pick made while a fill runs is kept", async () => {
  const body = `<label>Resume<input type="file" id="r"></label>
    <label id="sl">State</label><button id="s" type="button" aria-haspopup="listbox" aria-controls="u" aria-labelledby="sl">Select One</button>
    <ul id="u" role="listbox"><li role="option">New York</li><li role="option">Texas</li></ul>
    <p>Are you legally authorized to work in the United States?</p><div id="g"><button type="button" id="yes">Yes</button><button type="button" id="no">No</button></div>`;
  const wire = (doc) => {
    for (const o of doc.querySelectorAll("li")) o.onclick = () => { doc.getElementById("s").textContent = o.textContent; };
    for (const b of doc.querySelectorAll("#g button")) b.onclick = () => b.setAttribute("aria-pressed", "true");
  };
  const untouched = await whileFilling(body, wire);
  assert.equal(untouched.doc.getElementById("s").textContent, "New York");
  assert.equal(untouched.doc.getElementById("yes").getAttribute("aria-pressed"), "true");
  const { doc, status } = await whileFilling(body, (d) => {
    wire(d);
    d.getElementById("s").textContent = "Texas";
    d.getElementById("no").setAttribute("aria-pressed", "true");
  });
  assert.equal(doc.getElementById("s").textContent, "Texas");
  assert.equal(doc.getElementById("yes").getAttribute("aria-pressed"), null);
  assert.equal(status.s, "kept");
});

test("states the page refills during a fill are not the person's choice", async () => {
  const { doc } = await whileFilling(
    `<label>Resume<input type="file" id="r"></label><label>State<select id="s"><option value="">Select</option><option>Ontario</option></select></label>`,
    (d) => {
      d.getElementById("s").innerHTML = "<option>Alabama</option><option>New York</option>";
      d.getElementById("s").selectedIndex = 1;
      d.getElementById("s").selectedIndex = 0;
    },
  );
  assert.equal(doc.getElementById("s").value, "New York");
});

function drawn(body, wire) {
  const { JSDOM } = require("jsdom");
  const doc = new JSDOM(body, { url: "https://example.test/apply", pretendToBeVisual: true }).window.document;
  wire(doc);
  return fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() }).then(() => doc);
}

test("a preview the list puts on its button as it opens is not the person's pick", async () => {
  const doc = await drawn(
    `<label id="gl">Gender</label><button id="g" type="button" aria-haspopup="listbox" aria-controls="u" aria-labelledby="gl">Select One</button><ul id="u" role="listbox"></ul>`,
    (d) => {
      const button = d.getElementById("g");
      button.onclick = () => {
        d.getElementById("u").innerHTML = "<li role='option'>Female</li><li role='option'>Male</li><li role='option'>Decline to answer</li>";
        button.textContent = "Female";
        for (const o of d.querySelectorAll("li")) o.onclick = () => { button.textContent = o.textContent; };
      };
    },
  );
  assert.equal(doc.getElementById("g").textContent, "Decline to answer");
});

test("options a list draws inside its own box are not the person's pick", async () => {
  const doc = await drawn(`<label id="sl">State*</label><div id="s" role="combobox" tabindex="0" aria-labelledby="sl" aria-required="true">Select</div>`, (d) => {
    const box = d.getElementById("s");
    box.onclick = (e) => {
      if (e.target !== box || box.firstElementChild) return;
      box.innerHTML = "<ul role='listbox'><li role='option'>Texas</li><li role='option'>New York</li></ul>";
      for (const o of box.querySelectorAll("li")) o.onclick = () => { box.textContent = o.textContent; };
    };
  });
  assert.equal(doc.getElementById("s").textContent, "New York");
});

test("a state picked after the page refilled the list is kept", async () => {
  const { doc } = await whileFilling(
    `<label>Resume<input type="file" id="r"></label><label>State<select id="s"><option value="">Select</option><option>Ontario</option></select></label>`,
    (d) => {
      d.getElementById("s").innerHTML = '<option value="">Select</option><option>New York</option><option>Texas</option>';
      d.getElementById("s").value = "Texas";
    },
  );
  assert.equal(doc.getElementById("s").value, "Texas");
});

const UNKNOWN = `
  <label for="ex">Have you worked at Initech before?*</label>
  <div class="select__control"><input id="ex" role="combobox" aria-required="true" aria-expanded="false"></div>
  <fieldset><legend>Which shift suits you? *</legend>
    <label><input type="radio" name="shift" value="d" required> Day</label>
    <label><input type="radio" name="shift" value="n" required> Night</label></fieldset>
  <label><input id="agree" type="checkbox" required> I agree to the privacy policy</label>`;
const unknownPage = () => new (require("jsdom").JSDOM)(`<body><form>${UNKNOWN}</form></body>`, { pretendToBeVisual: true }).window.document;

test("fill again keeps the answers the applicant picked to questions it has no saved answer for", async () => {
  const doc = unknownPage();
  const run = async () => fillAll(scan(doc), buildFacts(sampleData()), quick);
  assert.deepEqual((await run()).map((r) => r.status), ["needs", "needs", "review"]);
  doc.getElementById("ex").insertAdjacentHTML("beforebegin", '<div class="select__single-value">No</div>');
  doc.querySelector("[value=d]").checked = true;
  const again = await run();
  assert.deepEqual(again.map((r) => r.status), ["kept", "kept", "review"]);
  assert.equal(again[2].ticked, "I agree to the privacy policy", "a later fill still says HireLoop ticked it");
  assert.ok(again.every((r) => !r.preset));
});

test("an answer the page came with is kept but told apart from the applicant's own", async () => {
  const doc = unknownPage();
  doc.querySelector("[value=n]").checked = true;
  doc.getElementById("agree").checked = true;
  const results = await fillAll(scan(doc), buildFacts(sampleData()), quick);
  assert.deepEqual(results.map((r) => [r.status, Boolean(r.preset)]), [["needs", false], ["kept", true], ["kept", true]]);
});

const leftOn = async (html, late) => {
  const { countLeft } = require("../src/content/fill.js");
  const doc = new (require("jsdom").JSDOM)(`<body>${html}</body>`, { pretendToBeVisual: true }).window.document;
  let looks = 0;
  const results = await fillPage(() => {
    if (late && looks++ === 1) doc.querySelector("button").insertAdjacentHTML("beforebegin", late);
    return scan(doc);
  }, buildFacts(sampleData()), quick);
  return { results, left: countLeft(results, null) };
};

test("an optional setting the page picked is not the applicant's work", async () => {
  const sort = '<label>Results per page<select><option value="10">10</option><option value="25" selected>25</option></select></label><form><button>Apply now</button></form>';
  assert.equal((await leftOn(sort)).left.total, 0);
  const gate = '<form><label>Email*<input type="email" required></label><label>Preferred contact time<select><option value="am">Morning</option></select></label><label><input type="checkbox" checked> I agree to receive marketing emails</label><button>Submit</button></form>';
  assert.equal((await leftOn(gate)).left.account, true);
});

test("a required question that appears during the fill already answered is told apart too", async () => {
  const { results } = await leftOn('<form><label>First Name*<input required></label><button>Submit</button></form>',
    '<fieldset><legend>Which shift suits you? *</legend><label><input type="radio" name="z" value="d" required checked> Day</label><label><input type="radio" name="z" value="n" required> Night</label></fieldset>');
  assert.deepEqual(results.map((r) => [r.status, Boolean(r.preset)]), [["filled", false], ["kept", true]]);
});

test("a required list still on its placeholder is not answered, whatever the placeholder's value", async () => {
  const { results } = await leftOn('<form><label>Which office suits you?*<select required><option value="0">- Select -</option><option value="1">New York</option></select></label><button>Submit</button></form>');
  assert.equal(results[0].status, "needs");
});

function locationSearch(afterPick, chip = false) {
  const { window } = new JSDOM(`<form><div id="box"><label for="loc">Location *</label><input id="loc" role="combobox" aria-required="true" aria-expanded="false" aria-controls="list"><span id="chip"></span><div id="list" role="listbox"></div></div>
    <label for="site">LinkedIn Link</label><input id="site"></form>`, { pretendToBeVisual: true });
  const { document } = window;
  const input = document.getElementById("loc");
  const list = document.getElementById("list");
  let picks = 0;
  input.addEventListener("input", () => {
    list.innerHTML = input.value ? `<div role="option">Stony Brook, NY, USA</div>` : "";
    input.setAttribute("aria-expanded", String(Boolean(input.value)));
    if (!input.value) return;
    list.firstChild.addEventListener("click", () => {
      picks++;
      const label = "Stony Brook, NY, USA";
      list.innerHTML = "";
      input.setAttribute("aria-expanded", "false");
      input.value = chip ? "" : label;
      if (chip) document.getElementById("chip").textContent = label;
      window.setTimeout(() => afterPick(input, picks), 1);
    });
  });
  return { document, input, picks: () => picks, wait: () => new Promise((r) => window.setTimeout(r, 4)) };
}

async function fillLocation(page) {
  const results = await fillPage(() => scan(page.document), buildFacts(sampleData()), { wait: page.wait });
  return results.find((r) => r.d.el === page.input);
}

test("a location the page dropped once is picked again", async () => {
  const page = locationSearch((input, picks) => { if (picks === 1) input.value = ""; });
  const result = await fillLocation(page);
  assert.equal(page.input.value, "Stony Brook, NY, USA");
  assert.equal(result.status, "filled");
  assert.equal(page.input.getAttribute("data-jfh"), "filled");
});

test("a location the page keeps dropping needs the person, never reads as filled", async () => {
  const page = locationSearch((input) => { input.value = ""; });
  const result = await fillLocation(page);
  assert.equal(page.input.value, "");
  assert.equal(result.status, "needs");
  assert.equal(result.value, undefined);
  assert.match(result.reason, /dropped the answer/);
  assert.equal(page.input.getAttribute("data-jfh"), "needs");
});

test("a pick shown beside its emptied search box still counts as filled", async () => {
  const page = locationSearch(() => {}, true);
  const result = await fillLocation(page);
  assert.equal(page.input.value, "");
  assert.equal(result.status, "filled");
});

test("a text box the page keeps emptying needs the person", async () => {
  const { window } = new JSDOM(`<form><label for="loc">Location *</label><input id="loc" required></form>`, { pretendToBeVisual: true });
  const input = window.document.getElementById("loc");
  input.addEventListener("blur", () => { input.value = ""; });
  const result = await fillLocation({ document: window.document, input, wait: () => Promise.resolve() });
  assert.equal(result.status, "needs");
  assert.equal(input.getAttribute("data-jfh"), "needs");
});

test("stopping the fill still tells an emptied box apart from a filled one", async () => {
  let stop = false;
  const page = locationSearch((input) => { input.value = ""; stop = true; });
  const results = await fillPage(() => scan(page.document), buildFacts(sampleData()), { wait: page.wait, stopped: () => stop });
  const result = results.find((r) => r.d.el === page.input);
  assert.equal(page.picks(), 1, "nothing is picked after the stop");
  assert.equal(result.status, "needs");
});

test("a box the person changed is not picked again for them", async () => {
  const page = locationSearch((input) => { input.value = ""; globalThis.__jfhTypedAt.set(input, Date.now()); });
  const result = await fillLocation(page);
  assert.equal(page.picks(), 1);
  assert.equal(result.status, "needs");
});

test("part of another word beside the box is not the pick", async () => {
  const page = locationSearch((input) => { input.value = ""; });
  page.document.getElementById("chip").textContent = "West Stony Brook, NY, USAF base";
  assert.equal((await fillLocation(page)).status, "needs");
});

function ageList(taken) {
  const { window } = new JSDOM(`<form><label id="q">Are you at least 18 years old?*</label><button type="button" id="age" aria-haspopup="listbox" aria-labelledby="q" aria-required="true">Select One</button><div id="pop"></div></form>`, { pretendToBeVisual: true });
  const { document } = window;
  const button = document.getElementById("age");
  const pop = document.getElementById("pop");
  let picks = 0;
  const close = () => { pop.innerHTML = ""; button.setAttribute("aria-expanded", "false"); };
  button.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  button.addEventListener("click", () => {
    pop.innerHTML = `<ul role="listbox" id="ages"><li role="option">Yes</li><li role="option">No</li></ul>`;
    button.setAttribute("aria-controls", "ages");
    button.setAttribute("aria-expanded", "true");
    for (const option of pop.querySelectorAll("li")) {
      option.addEventListener("click", () => {
        picks++;
        if (!taken(picks)) return;
        window.setTimeout(() => { button.textContent = option.textContent; close(); }, taken(picks));
      });
    }
  });
  return { document, button, picks: () => picks };
}

async function fillAge(page) {
  const facts = { ...buildFacts(sampleData()), age_18_or_over: "yes" };
  const results = await fillPage(() => scan(page.document), facts, { wait: (ms) => new Promise((r) => setTimeout(r, ms / 50)) });
  return results.find((r) => r.d.el === page.button);
}

test("a list button that ignored the first pick is picked again", async () => {
  const page = ageList((n) => n > 1 && 1);
  const result = await fillAge(page);
  assert.equal(page.button.textContent, "Yes");
  assert.equal(result.status, "filled");
  assert.equal(page.picks(), 2);
});

test("a list button that still says Select One needs the person, never reads as filled", async () => {
  const page = ageList(() => 0);
  const result = await fillAge(page);
  assert.equal(page.button.textContent, "Select One");
  assert.equal(result.status, "needs");
  assert.equal(result.value, undefined);
  assert.match(result.reason, /dropped the answer/);
  assert.equal(page.button.getAttribute("data-jfh"), "needs");
  assert.equal(page.button.getAttribute("aria-expanded"), "false");
});

test("a list button that shows its pick late is filled and picked once", async () => {
  const page = ageList(() => 30);
  const result = await fillAge(page);
  assert.equal(page.button.textContent, "Yes");
  assert.equal(result.status, "filled");
  assert.equal(page.picks(), 1);
});

test("a LinkedIn link gets the www. some sites insist on, also when they refused the one in the box", async () => {
  const { document } = new JSDOM('<label for="a">LinkedIn</label><input id="a" aria-invalid="true" value="https://linkedin.com/in/sam"><label for="b">LinkedIn profile</label><input id="b">').window;
  for (const linkedin_url of ["linkedin.com/in/sam", "http://linkedin.com/in/sam", "https://www.linkedin.com/in/sam"]) {
    const facts = buildFacts({ profile: { linkedin_url }, answers: {} });
    assert.equal(facts.linkedin_url, "https://www.linkedin.com/in/sam");
  }
  assert.equal(buildFacts({ profile: { linkedin_url: "https://uk.linkedin.com/in/sam" }, answers: {} }).linkedin_url, "https://uk.linkedin.com/in/sam");
  await fillAll(scan(document), buildFacts({ profile: { linkedin_url: "linkedin.com/in/sam" }, answers: {} }), { mark: false });
  assert.deepEqual(["a", "b"].map((id) => document.getElementById(id).value), ["https://www.linkedin.com/in/sam", "https://www.linkedin.com/in/sam"]);
});
