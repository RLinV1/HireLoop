"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAll } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");

globalThis.CSS = globalThis.CSS || { escape: (s) => String(s) };

const Q = "Have you ever flown a kite? If No, please continue to the next page.";
const choices = (attrs = "", type = "radio") => `<div ${attrs}>
  <div><input type="${type}" id="yes" name="kite" value="true"><label for="yes">Yes</label></div>
  <div><input type="${type}" id="no" name="kite" value="false"><label for="no">No</label></div></div>`;
const STAR = '<abbr aria-hidden="true">*</abbr>';
const page = (html) => new JSDOM(`<form>${html}</form>`, { pretendToBeVisual: true }).window.document;
const group = (html) => scan(page(html)).find((d) => ["radio", "checkboxes"].includes(d.kind));

const REQUIRED = {
  "a hidden star in the legend": `<fieldset><legend><label><span>${Q}</span>${STAR}</label></legend>${choices()}</fieldset>`,
  "a hidden star after a rich text question": `<fieldset><legend><div><p>${Q}</p></div>${STAR}</legend>${choices()}</fieldset>`,
  "a hidden star in the label that names the group": `<div><label id="q"><span>${Q}</span>${STAR}</label>${choices('role="radiogroup" aria-labelledby="q"')}</div>`,
  "a hidden star beside the words that name the group": `<div><div><span id="q">${Q}</span>${STAR}</div>${choices('role="radiogroup" aria-labelledby="q"')}</div>`,
  "a star in the label over a named group": `<div><label>${Q}<abbr>*</abbr></label>${choices(`role="radiogroup" aria-label="${Q}"`)}</div>`,
  "a star of its own between the question and the group": `<div><span id="q">${Q}</span><span>*</span>${choices('role="radiogroup" aria-labelledby="q"')}</div>`,
  "aria-required on the fieldset": `<fieldset aria-required="true"><legend>${Q}</legend>${choices()}</fieldset>`,
  "aria-required on the group": `<div><span id="q">${Q}</span>${choices('role="radiogroup" aria-required="true" aria-labelledby="q"')}</div>`,
  "a hidden star over checkboxes": `<fieldset><legend><span>${Q}</span>${STAR}</legend>${choices("", "checkbox")}</fieldset>`,
};

for (const [name, html] of Object.entries(REQUIRED)) {
  test(`a choice question is required by ${name}`, () => assert.equal(group(html).required, true));
}

const OPTIONAL = {
  "no star": `<fieldset><legend>${Q}</legend>${choices()}</fieldset>`,
  "another question's star": `<div><div><label for="n">Name${STAR}</label><input id="n"></div><fieldset><legend>${Q}</legend>${choices()}</fieldset></div>`,
  "another question's aria-required": `<div role="group" aria-required="true"><input id="n" aria-label="Name"><fieldset><legend>${Q}</legend>${choices()}</fieldset></div>`,
  "a note that explains the star": `<div><p>Fields marked with * are required</p><fieldset><legend>${Q}</legend>${choices()}</fieldset></div>`,
  "a star in a note under it": `<fieldset><legend>${Q}</legend>${choices()}<p>* Kites with two lines count</p></fieldset>`,
};

for (const [name, html] of Object.entries(OPTIONAL)) {
  test(`a choice question stays optional with ${name}`, () => assert.equal(group(html).required, false));
}

test("a required choice question with no saved answer needs the user", async () => {
  const results = await fillAll(scan(page(REQUIRED["a hidden star in the legend"])), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  assert.deepEqual(results.map((r) => r.status), ["needs"]);
});
