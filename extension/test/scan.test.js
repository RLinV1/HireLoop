"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { scan } = require("../src/content/scan.js");

const page = (body) => new JSDOM(`<body>${body}</body>`).window.document;

test("a list named only Select or Search is named by the question above it", () => {
  const doc = page(`<div><div><p>I can start in June. <b></b></p></div><div><div><div><div><div>
      <div role="combobox" aria-label="Select" aria-required="true" tabindex="0"><p>Select</p></div></div></div></div></div></div></div>
    <div><span>Pronouns</span><div data-testid="select-search-input"><input role="combobox" aria-label="Search"></div></div>
    <div><input aria-label="Search jobs"></div>`);
  const fields = scan(doc);
  assert.deepEqual(fields.map((d) => d.label), ["I can start in June.", "Pronouns", "Search jobs"]);
});

test("checkboxes in one named group are one question, each option its own name or not", () => {
  const doc = page(`
    <div role="group" aria-labelledby="q"><span id="q">Employment Type Desired</span>
      <label><input type="checkbox" name="1" required>Full-Time</label><label><input type="checkbox" name="2" required>Part-time</label></div>
    <fieldset><label for="none">Which communities do you belong to?</label>
      <div><input type="checkbox" id="x" name="x"><label for="x">Veteran</label></div><div><input type="checkbox" id="y" name="other"><label for="y">Other</label></div></fieldset>
    <fieldset><label for="none2">Race</label>
      <div><input type="checkbox" id="z" name="z"><label for="z">Asian</label></div><div><input type="checkbox" id="w" name="other"><label for="w">Other</label></div></fieldset>
    <label><input type="checkbox" name="terms">I agree to the terms</label>`);
  assert.deepEqual(scan(doc).map((d) => [d.kind, d.label, d.required, d.options.map((o) => o.label)]), [
    ["checkboxes", "Employment Type Desired", true, ["Full-Time", "Part-time"]],
    ["checkboxes", "Which communities do you belong to?", false, ["Veteran", "Other"]],
    ["checkboxes", "Race", false, ["Asian", "Other"]],
    ["checkbox", "I agree to the terms", false, []],
  ]);
});

test("a drop-down drawn as a plain box is a list to pick from", () => {
  const doc = page(`<span id="g">Gender</span>
    <div role="combobox" aria-haspopup="listbox" aria-labelledby="g" aria-required="true" tabindex="0"><p>Select...</p></div>
    <span id="r">Race</span><div role="combobox" aria-haspopup="listbox" aria-labelledby="r" tabindex="0"><p>Asian</p></div>
    <div role="combobox"><input aria-label="City"></div>`);
  assert.deepEqual(scan(doc).map((d) => [d.kind, d.label, d.required, d.filled]), [["listbox", "Gender", true, false], ["listbox", "Race", false, true], ["text", "City", false, false]]);
});

test("a date's month, day and year boxes carry the question above them", () => {
  const boxes = ["month", "day", "year"].map((p) => `<div><input aria-label="${p}" role="spinbutton"></div><p>/</p>`).join("");
  const doc = page(`<div><p>What is your earliest start date?</p>${"<div>".repeat(7)}${boxes}${"</div>".repeat(7)}</div>`);
  assert.deepEqual(scan(doc).map((d) => d.asks), Array(3).fill("What is your earliest start date?"));
});

test("a long question keeps its start, and text above it goes first (Lever, AnaVation)", () => {
  const question = `EMPLOYMENT RECORD: List all employment experience, starting with the most recent. ${"Include every employer and date. ".repeat(14)}`.trim();
  const intro = "About our company and what we do here. ".repeat(12);
  const huge = `PLEASE READ CAREFULLY. ${"I understand the terms of this form. ".repeat(60)}I certify it.`;
  const doc = new JSDOM(`<form>
    <div><div>${question} ✱</div><textarea name="a"></textarea></div>
    <div><p>${intro}</p><div>Why do you want to work <b>here</b>?</div><textarea name="b"></textarea></div>
    <div><div>${huge}</div><textarea name="c"></textarea></div>
  </form>`).window.document;
  const [a, b, c] = scan(doc).map((d) => d.label);
  assert.equal(a, `${question} ✱`);
  assert.equal(b, "Why do you want to work here ?");
  assert.ok(c.startsWith("PLEASE READ CAREFULLY."));
  assert.ok(c.endsWith("I certify it."));
  assert.ok(c.length <= 1500);
});

test("a job alert box is not part of an application (SuccessFactors, 2026-12-22)", () => {
  const doc = page(`
    <div class="savesearch"><span><label for="f">Select how often (in days) to receive an alert:</label><input id="f" type="number" required></span>
      <div><a href="#">Email jobs to me</a></div></div>
    <form><h2>Get job alerts</h2><input id="e" type="email" aria-label="Email address"><button>Subscribe</button></form>
    <form><input id="a" type="email" aria-label="Email"><label><input id="c" type="checkbox">Sign up for job alerts</label></form>`);
  assert.deepEqual(scan(doc).map((d) => d.id), ["a", "c"]);
});

test("a short application form and a text message question are not job alert boxes", () => {
  const ids = (html) => scan(page(html)).map((d) => d.id);
  assert.deepEqual(ids('<form><h2>Apply</h2><label for="n">Full name*</label><input id="n"><label for="e">Email*</label><input id="e" type="email"><label for="p">Phone</label><input id="p" type="tel"><p>Not ready? Sign up for job alerts</p></form>'), ["n", "e", "p"]);
  assert.deepEqual(ids('<form><div><label for="a">Would you like to receive alerts about your application by text?*</label><select id="a"><option>Yes</option></select></div></form>'), ["a"]);
  assert.deepEqual(ids('<form><div><label for="e">Email</label><input id="e" type="email"><p>Create a job alert</p></div><input id="f" type="file"></form>'), ["e", "f"]);
});

test("help text after a question never takes its place (a block with '?' or a required mark stays)", () => {
  const help = "Please answer in your own words. ".repeat(12).trim();
  for (const question of ["Will you now or later require visa sponsorship?*", "Describe your visa status (required)"]) {
    const [d] = scan(page(`<form><div><div>${question}</div><p>${help}</p><textarea></textarea></div></form>`));
    assert.equal(d.label, `${question} ${help}`);
    assert.equal(d.required, true);
  }
});

test("an upload that fills the form is skipped only when another upload is the resume's", () => {
  const doc = page('<form><div><label for="r">Resume</label><input id="r" type="file"><p>We will automatically populate your details from it.</p></div><div><label for="c">Cover letter</label><input id="c" type="file"></div></form>');
  assert.deepEqual(scan(doc).map((d) => d.siteAutofill), [false, false]);
});

test("reading a form costs about the same for each field, however long the form is", () => {
  const cost = (n) => {
    const { window } = new JSDOM(`<body><h2>About you</h2><form>${Array.from({ length: n }, (_, i) => `<div><label for="q${i}">Question ${i}</label><div><input id="q${i}"></div></div>`).join("")}</form></body>`);
    let calls = 0;
    for (const proto of [window.Element.prototype, window.Document.prototype]) {
      const { querySelector } = proto;
      proto.querySelector = function (...args) {
        calls++;
        return querySelector.apply(this, args);
      };
    }
    const fields = scan(window.document);
    assert.equal(fields.length, n);
    assert.ok(fields.every((d) => d.section === "About you"));
    return calls / n;
  };
  assert.ok(cost(60) < cost(15) * 1.5, `${cost(15)} then ${cost(60)} searches for each field`);
});

test("a field's labels are looked up once in each reading, and again in the next", () => {
  const { window } = new JSDOM('<body><form><label id="l" for="q">First</label><input id="q"><textarea></textarea></form></body>');
  const own = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "labels");
  let reads = 0;
  Object.defineProperty(window.HTMLInputElement.prototype, "labels", { get() { reads++; return own.get.call(this); } });
  assert.equal(scan(window.document)[0].label, "First");
  assert.equal(reads, 1);
  window.document.getElementById("l").textContent = "Second";
  assert.equal(scan(window.document)[0].label, "Second");
  assert.equal(reads, 2);
});
