"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const text = require("../src/content/text.js");
const panel = require("../src/content/panel.js");

const shown = (label) => {
  const doc = new JSDOM("<body></body>").window.document;
  const shadow = panel.render(doc, { results: [{ status: "needs", reason: "Not in your saved data", d: { label, required: true, kind: "buttons" } }], job: {} });
  const words = shadow.textContent;
  panel.remove(doc);
  return words;
};

test("a long label shows its question, not its opening words", () => {
  const office = "In office attendance is an essential function for this role and necessary to enable effective teamwork and collaboration. Do you currently reside within commuting distance or are you open to relocation?";
  assert.match(shown(office), /Do you currently reside within commuting distance or are you open to relocation\?/);
  assert.doesNotMatch(shown(office), /essential function/);
});

test("a cut label ends on a whole word", () => {
  const long = "Have you ever been directly employed by any government or military entity, state-owned enterprise, or publicly-funded institution, or by a government contractor in a role that recommended our product?";
  const brief = text.brief(long, 160);
  assert.ok(brief.length <= 161 && brief.endsWith("…"));
  assert.ok(long.startsWith(`${brief.slice(0, -1)} `) || long.startsWith(`${brief.slice(0, -1)},`));
  assert.equal(text.brief("Short label", 160), "Short label");
  assert.equal(text.brief("x".repeat(300), 160).length, 161);
  assert.equal(text.brief("Really? Please describe every project that you have ever worked on in detail", 40), "Really? Please describe every project…");
});
