"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { match } = require("../src/content/matcher.js");
const { buildFacts } = require("../src/content/profile.js");
const fill = require("../src/content/fill.js");
const answers = require("../src/content/answers.js");
const questionButton = require("../src/content/question-button.js");

globalThis.CSS = globalThis.CSS || { escape: (s) => String(s) };

const AGE = "Are you at least 18 years of age, or if you are under 18 years of age, do you have the necessary working papers?";
const AUTHORIZED = "Are you legally authorized to work in the United States?";
const SPONSOR = "Will you now, or in the future, require sponsorship for employment visa status (e.g. H-1B status)?";
const START = "Date on which you can start if hired?";
const RELATED = "Are you related to or in a close personal relationship with anyone now employed at Uniland? (An answer of \"Yes\" will not automatically disqualify you from the position for which you are applying.)";
const HEARD = "How did you hear about this job opportunity? (Please choose only one)";
const CONTACT = "May we contact your current employer? Please note that reference checks will be conducted at a specific stage in the interview process.";
const WEEKENDS = "Are you available to work weekends?";
const WEEKNIGHTS = "Are you available to work weeknights?";
const OVERTIME = "Are you available to work overtime as needed?";

const asked = (n, text) => `<div class="q"><div><span>${n}.</span> <span>${text}</span><span class="mdf-required-indicator">*</span></div>`;
const radios = (n, text) => `${asked(n, text)}<div><sdf-radio-group name="set-${n}"><div><span id="g${n}"></span></div>
  <div role="radiogroup" aria-labelledby="g${n}">
    <sdf-radio-button value="Y" role="radio" aria-checked="false" tabindex="0"><span>Yes</span></sdf-radio-button>
    <sdf-radio-button value="N" role="radio" aria-checked="false" tabindex="-1"><span>No</span></sdf-radio-button>
  </div></sdf-radio-group></div></div>`;
const box = (n, text, control) => `<div class="q"><div class="mdf-label"><label for="b${n}">${text}<span>*</span></label></div>${control}</div>`;

function choose(doc) {
  doc.querySelectorAll("[role='radio']").forEach((radio) => radio.addEventListener("click", () => {
    radio.closest("[role='radiogroup']").querySelectorAll("[role='radio']").forEach((r) => r.setAttribute("aria-checked", String(r === radio)));
  }));
}

function drawSelect(doc, label, options) {
  const host = doc.querySelector("sdf-select-simple");
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<div><label id="label">${label}<span class="sr-only">required</span></label></div>
    <div class="combo"><div aria-expanded="false" aria-disabled="false" aria-labelledby="label selected-label select-placeholder" role="button" tabindex="0"><span id="select-placeholder">Choose an option</span></div>
    <div class="pane" style="display:none"><div id="label">${label}</div><div role="listbox" id="listbox" aria-required="true">${options.map((o) => `<sdf-select-item role="option" aria-label="${o}">${o}</sdf-select-item>`).join("")}</div></div></div>`;
  const button = root.querySelector("[role='button']");
  button.addEventListener("click", () => button.setAttribute("aria-expanded", "true"));
  root.querySelectorAll("[role='option']").forEach((o) => o.addEventListener("click", () => {
    button.innerHTML = `<span id="selected-label"><span>${o.textContent}</span></span>`;
    button.setAttribute("aria-expanded", "false");
  }));
  return button;
}

function page() {
  const { document: doc } = new JSDOM(`<div><h2>Please answer the following questions:</h2>
    ${radios(1, AGE)}${radios(2, AUTHORIZED)}${radios(3, SPONSOR)}
    ${box(4, START, '<div><input id="b4" type="text" placeholder="MM/DD/YYYY"></div>')}
    ${radios(6, RELATED)}<div class="q"><sdf-select-simple required></sdf-select-simple></div>
    ${box(9, CONTACT, '<input id="b9" type="text">')}
    ${radios(10, WEEKENDS)}${radios(11, WEEKNIGHTS)}${radios(12, OVERTIME)}</div>`, { pretendToBeVisual: true, url: "https://workforcenow.adp.com/x" }).window;
  choose(doc);
  return { doc, list: drawSelect(doc, HEARD, ["Indeed", "LinkedIn", "Company Website"]) };
}

const SAVED = { contact_current_employer: "no", weekends_ok: "yes", weeknights_ok: "no", overtime_ok: "yes", relatives_at: [] };

async function run(saved) {
  const { doc, list } = page();
  const data = sampleData();
  Object.assign(data.answers, saved);
  const results = await fill.fillPage(() => scan(doc), buildFacts(data), { wait: async () => {} });
  const picked = [...doc.querySelectorAll("[role='radiogroup']")].map((g) => {
    const on = g.querySelector("[aria-checked='true']");
    return on ? on.textContent.trim() : "";
  });
  return { doc, list, results, picked };
}

test("ADP's drawn radios are read as required questions with their own words", () => {
  const { doc } = page();
  const found = scan(doc).filter((d) => d.kind === "buttons");
  assert.deepEqual(found.map((d) => d.label.replace(/\s*\*$/, "")), [AGE, AUTHORIZED, SPONSOR, RELATED, WEEKENDS, WEEKNIGHTS, OVERTIME]);
  assert.ok(found.every((d) => d.required && !d.filled && d.options.map((o) => o.label).join() === "Yes,No"));
});

test("an ADP question page is filled from the saved answers", async () => {
  const { doc, list, results, picked } = await run(SAVED);
  assert.deepEqual(picked, ["Yes", "Yes", "No", "No", "Yes", "No", "Yes"]);
  assert.equal(doc.getElementById("b4").value, "06/01/2027");
  assert.equal(doc.getElementById("b9").value, "No");
  assert.equal(list.textContent, "LinkedIn");
  assert.deepEqual(results.filter((r) => r.status === "needs" || r.status === "question").map((r) => r.d.label), []);
});

test("with nothing saved, each one needs the person and none is guessed", async () => {
  const { doc, picked, results } = await run({ earliest_start: null });
  assert.deepEqual(picked.slice(3), ["", "", "", ""]);
  assert.equal(doc.getElementById("b4").value, "");
  assert.equal(doc.getElementById("b9").value, "");
  for (const key of ["earliest_start", "contact_current_employer", "weekends_ok", "weeknights_ok", "overtime_ok"]) assert.equal(results.find((r) => r.key === key).status, "needs", key);
});

test("someone under 18 is not answered No to a question that also asks about working papers", async () => {
  const { picked, results } = await run({ age_18_or_over: "no" });
  assert.equal(picked[0], "");
  assert.equal(results[0].status, "needs");
});

test("an answer already picked is kept and tracked", async () => {
  const { doc } = page();
  doc.querySelectorAll("[role='radio'][value='N']")[1].click();
  const second = scan(doc)[1];
  assert.equal(second.filled, true);
  assert.equal(answers.collect(doc)[0].answer, "No");
});

test("radios nested in a second shadow root are one question", () => {
  const { document: doc } = new JSDOM(`<wfn-radio-group><label id="l">${AUTHORIZED}</label><div role="radiogroup" aria-labelledby="l"><wfn-radio-button></wfn-radio-button><wfn-radio-button></wfn-radio-button></div></wfn-radio-group>`).window;
  doc.querySelectorAll("wfn-radio-button").forEach((host, i) => {
    host.attachShadow({ mode: "open" }).innerHTML = '<sdf-radio-button role="radio" aria-checked="false"></sdf-radio-button>';
    host.shadowRoot.firstChild.attachShadow({ mode: "open" }).innerHTML = `<label>${["Yes", "No"][i]}</label>`;
  });
  const found = scan(doc);
  assert.equal(found.length, 1);
  assert.equal(found[0].label, AUTHORIZED);
  assert.deepEqual(found[0].options.map((o) => o.label), ["Yes", "No"]);
});

test("a drawn radio beside a real one is not a second question", () => {
  const { document: doc } = new JSDOM('<div role="radiogroup" aria-label="Pick"><button role="radio" aria-checked="false">Yes</button><input type="radio" name="a" value="y"><button role="radio" aria-checked="false">No</button><input type="radio" name="a" value="n"></div>').window;
  assert.equal(scan(doc).length, 1);
});

test("the availability and employer questions match only when they ask that one thing", () => {
  const key = (label, kind = "radio") => match({ label, kind }).key;
  assert.equal(key("Can you work weekends if needed?"), "weekends_ok");
  assert.equal(key("Are you willing to work overtime?"), "overtime_ok");
  assert.equal(key("Are you able to work weekday evenings?"), "weeknights_ok");
  assert.equal(key("Can we contact your present employer?"), "contact_current_employer");
  assert.equal(key("When can you start?", "text"), "earliest_start");
  const ours = ["weekends_ok", "weeknights_ok", "overtime_ok", "contact_current_employer"];
  for (const label of [
    "Are you available to work weekends and holidays?", "Are you available to work weeknights and weekends?", "How many weekends are you available to work?",
    "Are you unable to work weekends?", "Which weekends are you available to work?", "Are you eligible for overtime?", "Have you been able to work overtime in past jobs?",
    "If no, are you available to work weekends?", "May we contact your references?", "May we contact this employer?", "May we contact your current employer? If not, explain why.",
  ]) assert.ok(!ours.includes(key(label)), `${label} -> ${key(label)}`);
});

test("a date box never gets an AI answer", () => {
  assert.notEqual(match({ kind: "text", label: "What is the best date for you to visit our office?", placeholder: "MM/DD/YYYY" }).key, "question");
});

async function buttonAt(over) {
  const { document: doc } = new JSDOM('<main><textarea></textarea></main><footer style="position:sticky"><button>Next</button></footer>', { pretendToBeVisual: true }).window;
  const el = doc.querySelector("textarea");
  el.getBoundingClientRect = () => ({ top: 100, bottom: 200, left: 10, right: 410, width: 400, height: 100 });
  Object.defineProperty(doc.documentElement, "clientWidth", { value: 800 });
  doc.elementsFromPoint = () => over.map((s) => doc.querySelector(s));
  const shadow = questionButton.show(doc, [{ status: "question", d: { el, kind: "textarea", label: "Why us?" } }], { aiStatus: async () => ({}), cancel: async () => {} });
  await new Promise((r) => setTimeout(r, 0));
  const hidden = shadow.querySelector(".b").hidden;
  questionButton.remove();
  return hidden;
}

test("the AI button hides while the page's own fixed bar or a scrolled box covers its place", async () => {
  assert.equal(await buttonAt(["textarea", "main", "body", "html"]), false);
  assert.equal(await buttonAt(["footer button", "footer", "textarea", "main", "body", "html"]), true);
  assert.equal(await buttonAt(["main", "body", "html"]), true);
});

test("real radios with no name are one question for each set", () => {
  const old = (n, text) => `<div class="q"><p>${text}</p><div><div class="vdl-radio"><input id="y${n}" type="radio" value="Y"><label for="y${n}">Yes</label></div><div class="vdl-radio"><input id="n${n}" type="radio" value="N"><label for="n${n}">No</label></div></div></div>`;
  const { document: doc } = new JSDOM(`<form>${old(1, AUTHORIZED)}${old(2, OVERTIME)}</form>`).window;
  const found = scan(doc);
  assert.deepEqual(found.map((d) => [d.kind, d.label, d.options.map((o) => o.label).join()]), [["radio", AUTHORIZED, "Yes,No"], ["radio", OVERTIME, "Yes,No"]]);
});
