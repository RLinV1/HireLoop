"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { scan } = require("../src/content/scan.js");
const { match } = require("../src/content/matcher.js");
const { choose } = require("../src/content/options.js");
const { buildFacts } = require("../src/content/profile.js");
const fill = require("../src/content/fill.js");
const { sampleData } = require("./helpers.js");

const RELATIVE = "Do you have a relative or significant other that works for M&T or any of its subsidiaries?";
const CONTRACT = "Are you obligated under any contract, agreement or understanding of a previous employer or otherwise, that could affect your ability to work at M&T Bank, i.e. a non-solicitation restriction or confidentiality agreement? M&T Bank expects all employees to abide by any ongoing agreements with a former employer.";
const DISCHARGED = "Have you ever been involuntarily discharged (excluding workforce restructures) or asked to resign from a position?";
const OUTSIDE = "If employed by M&T Bank, do you intend to hold a position with any outside entity (i.e. serving on the board of a non-profit agency or any other form of employment)? If the answer is yes, this is not an automatic disqualification from consideration for employment; however, please know that any outside affiliation(s) will be reviewed later on in the application process for any potential conflicts of interest.";
const GOVERNMENT = "Have you ever served as a public official or been employed by a governmental body or agency (federal , state or local) , including any elected positions? Please be advised that, depending upon applicable law , you may be restricted from doing business with the governmental body or agency where you formally worked.";

const keyOf = (label, kind = "listbox") => match({ label, kind }).key;

test("common screening questions are matched to their saved answer", () => {
  const cases = {
    relatives_at: [RELATIVE, "Are you related to anyone currently employed by Initech?", "Do you have any family members working at Initech?"],
    non_compete: [CONTRACT, "Are you subject to a non-compete or non-solicitation agreement?", "Do you have any agreements with a current or former employer that would restrict your work here?"],
    involuntary_discharge: [DISCHARGED, "Have you ever been fired or asked to resign?", "Have you ever been terminated from a job?"],
    outside_work: [OUTSIDE, "Do you plan to continue any outside employment if hired?"],
    prior_government_work: [GOVERNMENT, "Have you ever worked for a government agency?"],
    criminal_record: ["Have you ever been convicted of a crime?", "Have you been convicted of a felony or misdemeanor?", "Have you ever been convicted of, or pled guilty to, fraud or tax evasion?", "Have you ever committed tax fraud?"],
    relative_public_official: ["Are any of your family members a government official?"],
    pending_offers: ["Do you have any pending offers?"],
  };
  for (const [key, labels] of Object.entries(cases)) for (const label of labels) assert.equal(keyOf(label), key, label);
});

test("a question that only sounds like a screener is left alone", () => {
  const screeners = new Set(["relatives_at", "relative_public_official", "referred_at", "prior_government_work", "non_compete", "pending_offers", "involuntary_discharge", "outside_work", "criminal_record"]);
  for (const label of [
    "Have you never been convicted of a crime?",
    "Have you ever been arrested or charged with a crime?",
    "Do you have criminal charges pending?",
    "Do you consent to a background check for any convictions?",
    "Were you honorably discharged from the military?",
    "Are you willing to sign a non-compete agreement?",
    "Do you have a relative who has worked for Initech?",
    "Do you have a relative or friend who works at a competitor?",
    "Do you have experience with fraud detection?",
    "Are you currently a U.S. government military or civilian employee?",
    "If yes, have you been convicted of a crime?",
    "Have you ever been employed by Initech?",
    "I agree that I have never been convicted of a felony",
    "Are you authorized to work under a contract with your employer?",
    "Do you have a signed agreement to repay a sign-on bonus to your employer?",
    "Are you bound by any agreement with your current employer regarding notice?",
    "Will you hold a valid driver's license or other job certifications?",
  ]) assert.ok(!screeners.has(keyOf(label)), `${label} -> ${keyOf(label)}`);
  assert.equal(keyOf(CONTRACT, "textarea") === "non_compete", false);
});

function workday(questions, { delay = 0, lists = [["Yes", "No"]] } = {}) {
  const doc = new JSDOM(`<body><div data-automation-id="applyFlowPage">${questions.map((q, i) => `<div data-automation-id="formField-${i}"><fieldset><legend><div data-automation-id="richText"><p>${q}<abbr>*</abbr></p></div></legend><button id="primaryQuestionnaire--${i}" type="button" aria-haspopup="listbox" aria-label=" Select One Required" value="">Select One</button></fieldset></div>`).join("")}</div></body>`, { url: "https://initech.wd5.myworkdayjobs.com/en-US/Jobs/job/x/apply/applyManually" }).window.document;
  doc.defaultView.Element.prototype.checkVisibility = () => true;
  let clock = 0;
  const due = [];
  doc.querySelectorAll("button").forEach((button, i) => button.addEventListener("click", () => {
    if (doc.getElementById("open")) return;
    due.push({ at: clock + delay, run: () => {
      if (doc.getElementById("open")) return;
      const list = doc.createElement("ul");
      list.setAttribute("role", "listbox");
      list.id = "open";
      button.setAttribute("aria-controls", "open");
      for (const label of ["Select One", ...(lists[i] || lists[0])]) {
        const option = doc.createElement("li");
        option.setAttribute("role", "option");
        option.textContent = label;
        option.addEventListener("click", () => { button.textContent = label; list.remove(); });
        list.append(option);
      }
      doc.body.append(list);
    } });
  }));
  const wait = async (ms) => {
    clock += ms;
    for (const job of due.splice(0)) (job.at <= clock ? job.run() : due.push(job));
  };
  return { doc, wait };
}

async function answer(questions, answers, page) {
  const { doc, wait } = workday(questions, page);
  const data = sampleData();
  Object.assign(data.answers, answers);
  const results = await fill.fillPage(() => scan(doc), buildFacts(data), { wait });
  return results.map((r, i) => [r.status, doc.querySelectorAll("button")[i].textContent, r.reason || ""]);
}

const NONE = { relatives_at: [], non_compete: "no", involuntary_discharge: "no", outside_work: "no", prior_government_work: "no", criminal_record: "no" };
const ALL = [RELATIVE, CONTRACT, DISCHARGED, OUTSIDE, GOVERNMENT, "Have you ever been convicted of a crime?"];

test("None of These Apply answers every screening question No", async () => {
  for (const [status, picked] of await answer(ALL, NONE)) assert.deepEqual([status, picked], ["filled", "No"]);
});

test("a screening question with no saved answer is left empty", async () => {
  for (const [status, picked] of await answer(ALL, { relatives_at: null, non_compete: null, prior_government_work: null })) assert.deepEqual([status, picked], ["needs", "Select One"]);
});

test("a saved Yes is marked to check, and a criminal record Yes is left to the person", async () => {
  const [fired, record] = await answer([DISCHARGED, "Have you ever been convicted of a crime?"], { involuntary_discharge: "yes", criminal_record: "yes" });
  assert.deepEqual(fired.slice(0, 2), ["review", "Yes"]);
  assert.deepEqual(record.slice(0, 2), ["needs", "Select One"]);
});

test("a relative at one company says nothing about another", async () => {
  const at = (name) => answer(["Do you have a relative that works for Initech?"], { relatives_at: [name] });
  assert.deepEqual((await at("Initech"))[0].slice(0, 2), ["review", "Yes"]);
  assert.deepEqual((await at("Globex"))[0].slice(0, 2), ["needs", "Select One"]);
});

test("a list that opens after two seconds still gets the age answer", async () => {
  const [age, next] = await answer(["Are you at least 18 years old?", CONTRACT], { ...NONE, age_18_or_over: "yes" }, { delay: 2000 });
  assert.deepEqual(age.slice(0, 2), ["filled", "Yes"]);
  assert.deepEqual(next.slice(0, 2), ["filled", "No"]);
});

const ETHNICITY = ["Asian (United States of America)", "Not Specified (United States of America)", "White (United States of America)"];

test("Not Specified is a way to decline, and never stands in for a saved race", () => {
  const options = ETHNICITY.map((label) => ({ label }));
  assert.equal(choose("race", "declined", options), 1);
  assert.equal(choose("race", "white", options), 2);
  assert.equal(choose("race", "two_or_more", options), -1);
});

test("a list with no way to decline is left empty and says so", async () => {
  const question = "Please select the ethnicity which most accurately describes how you identify yourself.";
  const declined = { race: "declined", hispanic_latino: "declined" };
  const [left] = await answer([question], declined, { lists: [["Asian", "White"]] });
  assert.deepEqual(left, ["needs", "Select One", "This list has no way to decline: pick an answer yourself"]);
  const [picked] = await answer([question], declined, { lists: [ETHNICITY] });
  assert.deepEqual(picked.slice(0, 2), ["filled", ETHNICITY[1]]);
});

const STACK = "Do you have professional experience working with the specific language or tech stack for this role (e.g., Python, Java, React)? By clicking yes, you are confirming you have necessary requirements for this position.";
const ENTERPRISE = "Have you worked in an enterprise software environment before?";

test("the two software questions follow their saved answers", async () => {
  assert.equal(keyOf(STACK), "role_tech_stack");
  assert.equal(keyOf(ENTERPRISE, "combobox"), "enterprise_software");
  const picked = async (answers) => (await answer([STACK, ENTERPRISE], answers)).map((r) => r.slice(0, 2));
  assert.deepEqual(await picked({ role_tech_stack: "yes", enterprise_software: "yes" }), [["review", "Yes"], ["review", "Yes"]]);
  assert.deepEqual(await picked({ role_tech_stack: "no", enterprise_software: "no" }), [["filled", "No"], ["filled", "No"]]);
  assert.deepEqual(await picked({}), [["needs", "Select One"], ["needs", "Select One"]]);
});

test("a question about one skill, years or selling is not one of them", () => {
  for (const label of [
    "Do you have professional experience with Python?",
    "How many years of experience do you have with the tech stack for this role?",
    "Do you have 5 years of experience with the tech stack for this role?",
    "Do you have experience speaking the language for this role?",
    "Do you have experience selling to enterprise software companies?",
    "Do you have prior experience supporting a large enterprise environment (>20,000 assets) within the Federal government?",
  ]) assert.ok(!["role_tech_stack", "enterprise_software"].includes(keyOf(label)), label);
});

test("more ways to ask for a start date", () => {
  for (const label of ["When is the earliest you would be able to start a new role?", "When is the earliest you would want to start working with us?", "What date are you available to begin work?", "Start work date"]) {
    assert.equal(keyOf(label, "text"), "earliest_start", label);
    assert.equal(keyOf(label, "combobox"), "earliest_start", label);
  }
  assert.notEqual(keyOf("What date did you start your last job?", "text"), "earliest_start");
});
