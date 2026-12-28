"use strict";

// A box's character limit said in the panel (#283), the phone box without the
// code a separate country code box holds (#303), a searchable country code
// list searched by the country's name (#304), and a phone country saved on
// the profile (#305) (2026-12-25).
const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { load, sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAll, fillPage } = require("../src/content/fill.js");
const { buildFacts, dialCountry, nationalNumber, savedDial } = require("../src/content/profile.js");
const { limitFor } = require("../src/content/options.js");

globalThis.CSS = globalThis.CSS || { escape: (s) => String(s) };

const quick = { wait: () => Promise.resolve() };

async function fill(html, edit = () => {}) {
  const { document } = new JSDOM(html, { pretendToBeVisual: true }).window;
  const data = sampleData();
  edit(data);
  const results = await fillAll(scan(document), buildFacts(data), quick);
  const by = (id) => results.find((r) => r.d.el.id === id);
  return { document, by, value: (id) => document.getElementById(id).value };
}

const UK = (data) => { data.profile.phone_number = "+44 20 7946 0958"; };
const CODE_SELECT = `<label for="cc">Country code</label>
  <select id="cc"><option value="">Select...</option><option value="US">United States (+1)</option><option value="GB">United Kingdom (+44)</option></select>`;

test("a saved answer too long for its box says the box's limit", async () => {
  const { by, value } = await fill(`<form><label for="c">City</label><input id="c" maxlength="4">
    <label for="i">Middle initial</label><input id="i" maxlength="1"></form>`, (data) => { data.profile.middle_name = "123"; });
  assert.equal(value("c"), "");
  assert.equal(by("c").status, "needs");
  assert.equal(by("c").reason, "This box takes at most 4 characters, and your saved answer is longer; type a shorter one yourself");
  assert.match(by("i").reason, /at most 1 character,/, "one character, not 'characters'");
});

test("the limit is said only when the box's maxlength is what stopped the fill", () => {
  const box = (maxLength) => ({ el: { maxLength }, label: "City" });
  assert.equal(limitFor("city", { city: "Stony Brook" }, box(4)), 4);
  assert.equal(limitFor("city", { city: "Stony Brook" }, box(-1)), 0, "no maxlength");
  assert.equal(limitFor("city", { city: "Rome" }, box(4)), 0, "it fits");
  assert.equal(limitFor("phone", { phone: "+1 (631) 555-0100" }, box(10)), 0, "a shorter form fits");
  assert.equal(limitFor("city", {}, box(4)), 0, "nothing saved");
});

test("the phone without its code, as it is written", () => {
  assert.equal(nationalNumber("+44 20 7946 0958", "+44"), "20 7946 0958");
  assert.equal(nationalNumber("+1 (631) 555-0100", "+1"), "(631) 555-0100");
  assert.equal(nationalNumber("+1-631-555-0100", "+1"), "631-555-0100");
  assert.equal(nationalNumber("+442079460958", "+44"), "2079460958");
  assert.equal(nationalNumber("0044 20 7946 0958", "+44"), "20 7946 0958");
  assert.equal(nationalNumber("+44 (0) 20 7946 0958", "+44"), "20 7946 0958", "the (0) goes with the code");
  assert.equal(nationalNumber("631-555-0100", "+1"), null, "written without a code: nothing to take off");
  assert.equal(nationalNumber("+44 20 7946 0958", "+1"), null, "another code");
  assert.equal(nationalNumber("+14 555 1234", "+1"), null, "+14 is not +1");
  assert.equal(nationalNumber("+12", "+1"), null);
});

test("a separate country code box takes the code, the phone box the rest", async () => {
  const { by, value } = await fill(`<form>${CODE_SELECT}<label for="ph">Phone</label><input id="ph" type="tel"></form>`, UK);
  assert.equal(value("cc"), "GB");
  assert.equal(value("ph"), "20 7946 0958");
  assert.equal(by("ph").value, "20 7946 0958", "the panel shows what went in");
});

test("the code comes off even when the code box comes after the phone box", async () => {
  const { value } = await fill(`<form><label for="ph">Phone</label><input id="ph" type="tel">${CODE_SELECT}</form>`, UK);
  assert.equal(value("ph"), "20 7946 0958");
});

test("a phone box keeps its code when no code box was filled on its form", async () => {
  const alone = await fill(`<form><label for="ph">Phone</label><input id="ph" type="tel"></form>`, UK);
  assert.equal(alone.value("ph"), "+44 20 7946 0958");
  const elsewhere = await fill(`<form>${CODE_SELECT}</form><form><label for="ph">Phone</label><input id="ph" type="tel"></form>`, UK);
  assert.equal(elsewhere.value("ph"), "+44 20 7946 0958", "the code box is on another form");
  const none = await fill(`<form><label for="cc">Country code</label><select id="cc"><option value="">Select...</option><option>France (+33)</option></select>
    <label for="ph">Phone</label><input id="ph" type="tel"></form>`, UK);
  assert.equal(none.value("cc"), "");
  assert.equal(none.value("ph"), "+44 20 7946 0958", "the code box has no +44, so the phone keeps it");
});

test("a saved phone country picks its own row when countries share the code", async () => {
  const list = `<form><label for="cc">Country code</label><select id="cc"><option value="">Select...</option>
    <option value="US">United States (+1)</option><option value="CA">Canada (+1)</option></select></form>`;
  const saved = (country) => (data) => { data.profile.phone_country = country; };
  assert.equal((await fill(list, saved("Canada (+1)"))).value("cc"), "CA", "home is in the US");
  assert.equal((await fill(list, saved("United States (+1)"))).value("cc"), "US");
  assert.equal((await fill(list, saved("+1"))).value("cc"), "US", "a code alone goes by the home country");
  const island = list.replace("</select>", `<option value="JM">Jamaica (+1876)</option></select>`);
  assert.equal((await fill(island, saved("Jamaica (+1)"))).value("cc"), "JM", "its own row, whatever code it shows");
});

const preset = (options) => `<label for="cc">Country code</label><select id="cc"><option value="">Select...</option>${options}</select>`;
const PHONE = '<label for="ph">Phone</label><input id="ph" type="tel">';

test("a code box the page already set to the saved code takes the code off the phone box too", async () => {
  const set = await fill(`<form>${preset('<option value="US">United States (+1)</option><option value="GB" selected>United Kingdom (+44)</option>')}${PHONE}</form>`, UK);
  assert.equal(set.by("cc").status, "kept");
  assert.equal(set.value("ph"), "20 7946 0958");
  const typed = await fill(`<form><input id="cc" autocomplete="tel-country-code" value="+44">${PHONE}</form>`, UK);
  assert.equal(typed.value("ph"), "20 7946 0958");
  const named = await fill(`<form>${preset('<option value="GB" selected>United Kingdom</option>')}${PHONE}</form>`, UK);
  assert.equal(named.value("ph"), "20 7946 0958", "the country's name with no code");
  const drawn = await fill(`<form><div class="select__container"><label for="cc">Country code</label><div class="select__control"><div class="select__single-value">+44</div>
    <input id="cc" role="combobox" aria-expanded="false"></div></div>${PHONE}</form>`, UK);
  assert.equal(drawn.by("cc").status, "kept");
  assert.equal(drawn.value("ph"), "20 7946 0958", "a drawn list");
});

test("a code box the page set to another code leaves the phone box its own code", async () => {
  for (const other of ["United States (+1)", "Guernsey (+44 1481)", "Somewhere (+441)", "Other"]) {
    const { value } = await fill(`<form>${preset(`<option value="x" selected>${other}</option>`)}${PHONE}</form>`, UK);
    assert.equal(value("ph"), "+44 20 7946 0958", other);
  }
});

test("a box marked tel-national gets the number without its code, a tel-country-code box the code", async () => {
  const { by, value } = await fill(`<form><input id="cc" autocomplete="tel-country-code"><input id="ph" autocomplete="tel-national">
    <input id="whole" autocomplete="tel"></form>`, UK);
  assert.equal(by("cc").key, "phone_country");
  assert.equal(value("cc"), "+44");
  assert.equal(value("ph"), "20 7946 0958");
  assert.equal(value("whole"), "20 7946 0958", "on the same form as the code box");
  const alone = await fill(`<form><input id="ph" autocomplete="section-a tel-national"></form>`, UK);
  assert.equal(alone.value("ph"), "20 7946 0958", "with no code box too");
  const usual = await fill(`<form><input id="ph" autocomplete="tel"></form>`, UK);
  assert.equal(usual.value("ph"), "+44 20 7946 0958");
});

test("a number saved without a code goes in as saved beside a code box", async () => {
  const { value } = await fill(`<form>${CODE_SELECT}<label for="ph">Phone</label><input id="ph" type="tel"></form>`);
  assert.equal(value("cc"), "US", "from the saved country");
  assert.equal(value("ph"), "631-555-0100");
});

test("a phone box the page writes the picked code into keeps the whole number", async () => {
  const { document } = new JSDOM(`<form>${CODE_SELECT}<label for="ph">Phone</label><input id="ph" type="tel"></form>`, { pretendToBeVisual: true }).window;
  const phone = document.getElementById("ph");
  document.getElementById("cc").addEventListener("change", (e) => { if (e.target.value === "GB") phone.value = "+44"; });
  const data = sampleData();
  UK(data);
  await fillAll(scan(document), buildFacts(data), quick);
  assert.equal(phone.value, "+44 20 7946 0958", "the page wants the code in the phone box");
});

test("the number without its code still fits the box's limit", async () => {
  const { value } = await fill(`<form>${CODE_SELECT}<label for="ph">Phone</label><input id="ph" type="tel" maxlength="10"></form>`, (data) => {
    data.profile.phone_number = "+1 (631) 555-0100";
  });
  assert.equal(value("cc"), "US");
  assert.equal(value("ph"), "6315550100");
});

test("a page that empties the phone box after the fill gets the number without its code back", async () => {
  const { document } = new JSDOM(`<form>${CODE_SELECT}<label for="ph">Phone</label><input id="ph" type="tel"></form>`, { pretendToBeVisual: true }).window;
  const data = sampleData();
  UK(data);
  let waits = 0;
  const ctx = { wait: () => { if (++waits === 1) document.getElementById("ph").value = ""; return Promise.resolve(); } };
  await fillPage(() => scan(document), buildFacts(data), ctx, 1);
  assert.equal(document.getElementById("ph").value, "20 7946 0958");
});

test("a searchable country code list is searched by the country's name first", async () => {
  const doc = load("greenhouse-like.html").window.document;
  doc.body.innerHTML = '<form><label for="cc">Country code</label><input id="cc" type="text" role="combobox" aria-autocomplete="list" aria-controls="list"><ul id="list" role="listbox"></ul></form>';
  const box = doc.getElementById("cc");
  const list = doc.getElementById("list");
  const countries = ["United States (+1)", "Canada (+1)", "United Kingdom (+44)"];
  const typed = [];
  box.addEventListener("input", () => {
    typed.push(box.value);
    // Matches on the name only, as many such lists do.
    const q = box.value.toLowerCase();
    list.innerHTML = q && /^[a-z]/.test(q) ? countries.filter((c) => c.toLowerCase().startsWith(q)).map((c) => `<li role="option">${c}</li>`).join("") : "";
    for (const o of list.children) o.addEventListener("click", () => { box.value = o.textContent; list.innerHTML = ""; });
  });
  const data = sampleData();
  data.profile.location = "Toronto, ON, Canada";
  const [result] = await fillAll(scan(doc), buildFacts(data), quick);
  assert.equal(typed.filter(Boolean)[0], "Canada", "+1 in Canada is Canada, not the United States");
  assert.equal(box.value, "Canada (+1)");
  assert.equal(result.status, "review", "a worked-out code is still marked to check");
});

test("the country a code is searched as", () => {
  assert.equal(dialCountry("+1", "Canada"), "Canada");
  assert.equal(dialCountry("+1", null), "United States");
  assert.equal(dialCountry("+1", "USA"), "United States", "a short name is spelled out");
  assert.equal(dialCountry("+44", "England"), "United Kingdom");
  assert.equal(dialCountry("+44", "Canada"), "United Kingdom", "the code's country when the saved one has another");
  assert.equal(dialCountry("+421", null), null, "a code not in the list");
  assert.equal(dialCountry("", "Canada"), null);
});

test("a phone country saved on the profile is used as is, with nothing to check", () => {
  assert.deepEqual(savedDial("+44"), { code: "+44", from: "saved", country: null });
  assert.deepEqual(savedDial("44"), { code: "+44", from: "saved", country: null });
  assert.deepEqual(savedDial("United Kingdom (+44)"), { code: "+44", from: "saved", country: "United Kingdom" });
  assert.deepEqual(savedDial("Canada"), { code: "+1", from: "saved", country: "Canada" });
  assert.deepEqual(savedDial("Croatia (+385)"), { code: "+385", from: "saved", country: "Croatia" });
  assert.equal(savedDial(""), null);
  assert.equal(savedDial(undefined), null);
  assert.equal(savedDial("Atlantis"), null);

  const data = sampleData();
  data.profile.phone_number = "20 7946 0958";
  data.profile.phone_country = "United Kingdom";
  const f = buildFacts(data);
  assert.equal(f.phone_country, "+44", "the saved one, not the United States from the location");
  assert.equal(f.phone_country_name, "United Kingdom");
  assert.equal(f.to_check.phone_country, undefined, "saved by the applicant, so no check");

  const old = buildFacts(sampleData());
  assert.equal(old.phone_country, "+1", "a server without the field still works it out");
  assert.match(old.to_check.phone_country, /check it/);
});

test("a drafted answer is cut to the box's limit at a whole sentence, else a whole word", async () => {
  const { cutTo, fillAnswer } = require("../src/content/fill.js");
  const answer = "I build data tools. I like this team's work on search. It fits my plans.";
  assert.equal(cutTo(answer, 60), "I build data tools. I like this team's work on search.");
  assert.equal(cutTo(answer, 200), answer, "it fits");
  assert.equal(cutTo(answer, -1), answer, "no limit");
  assert.equal(cutTo("We moved to 3.5 and later to 4", 18), "We moved to 3.5", "3.5 is not a sentence end");
  assert.equal(cutTo("abcdefghij", 4), "abcd", "one long word is cut at the limit");

  const { document } = new JSDOM(`<form><label for="q">Why us?</label><textarea id="q" maxlength="60"></textarea>
    <label for="o">Anything else?</label><textarea id="o"></textarea></form>`, { pretendToBeVisual: true }).window;
  const [q, o] = scan(document);
  assert.equal(fillAnswer(q, answer), true);
  assert.equal(document.getElementById("q").value, "I build data tools. I like this team's work on search.");
  assert.equal(fillAnswer(o, answer), true);
  assert.equal(document.getElementById("o").value, answer, "a box without a limit gets the whole answer");
});
