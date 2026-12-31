"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { compileFile, load, sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const fill = require("../src/content/fill.js");
const submit = require("../src/content/submit.js");
const panel = require("../src/content/panel.js");
const { buildFacts } = require("../src/content/profile.js");

const wait = () => Promise.resolve();

function form(html) {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  doc.body.innerHTML = `<form>${html}</form>`;
  let human = false;
  submit.watchTyping(doc, () => human);
  const type = (id, value) => {
    const el = doc.getElementById(id);
    el.value = value;
    human = true;
    el.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    human = false;
  };
  return { dom, doc, type, el: (id) => doc.getElementById(id), run: (ctx = {}) => fill.fillAll(scan(doc), buildFacts(sampleData()), { wait, ...ctx }) };
}

const by = (results, key) => results.find((r) => r.key === key);

test("Clear blanks what the fill typed and leaves what was there before or changed since", async () => {
  const f = form(`<label for="first">First Name *</label><input id="first" required>
    <label for="last">Last Name</label><input id="last">
    <label for="mail">Email</label><input id="mail" type="email" value="other@example.com">
    <label for="git">GitHub</label><input id="git">`);
  const results = await f.run({ overwrite: false });
  assert.equal(f.el("first").value, "Sam");
  assert.ok(f.el("git").value);
  f.type("last", "Seeker-Jones");
  const { cleared, left } = fill.clearFilled(results);
  assert.equal(f.el("first").value, "");
  assert.equal(f.el("git").value, "");
  assert.equal(f.el("last").value, "Seeker-Jones");
  assert.equal(f.el("mail").value, "other@example.com");
  assert.equal(cleared, 2);
  assert.deepEqual(left, []);
  assert.equal(by(results, "first_name").status, "needs");
  assert.equal(by(results, "github_url").status, "unmatched");
  assert.equal(f.el("first").getAttribute("data-jfh"), "needs");
  assert.equal(f.el("git").hasAttribute("data-jfh"), false);
});

test("Clear tells the page, so its own scripts see the box go blank", async () => {
  const f = form('<label for="first">First Name</label><input id="first">');
  const results = await f.run();
  const seen = [];
  for (const type of ["input", "change"]) f.el("first").addEventListener(type, () => seen.push(type));
  fill.clearFilled(results);
  assert.deepEqual(seen, ["input", "change"]);
});

test("a number the site wrote its own way is still HireLoop's, and one the person typed is not", async () => {
  const f = form('<label for="tel">Phone</label><input id="tel" type="tel">');
  const results = await f.run();
  const digits = f.el("tel").value.replace(/\D/g, "");
  f.el("tel").value = `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  assert.equal(fill.clearFilled(results).cleared, 1);
  assert.equal(f.el("tel").value, "");
  const again = await f.run();
  f.type("tel", "212-555-0199");
  assert.equal(fill.clearFilled(again).cleared, 0);
  assert.equal(f.el("tel").value, "212-555-0199");
});

test("Clear unticks the terms box it ticked, and the next Fill may tick it again", async () => {
  const f = form('<label><input id="terms" type="checkbox" required> I agree to the Terms of Service and Privacy Policy</label>');
  const results = await f.run();
  assert.equal(f.el("terms").checked, true);
  assert.equal(fill.clearFilled(results).cleared, 1);
  assert.equal(f.el("terms").checked, false);
  await f.run();
  assert.equal(f.el("terms").checked, true);
});

test("a box the person ticked is never unticked", async () => {
  const f = form('<label><input id="terms" type="checkbox" checked> I agree to the Terms of Service and Privacy Policy</label>');
  const results = await f.run();
  assert.equal(fill.clearFilled(results).cleared, 0);
  assert.equal(f.el("terms").checked, true);
});

const GENDER = (empty) => `<label for="g">Gender</label><select id="g">${empty}<option value="1">Male</option><option value="2">Female</option><option value="3">Decline to self-identify</option></select>`;

test("a list goes back to its empty choice, unless the person picked another", async () => {
  const f = form(GENDER('<option value="">Select...</option>'));
  const results = await f.run();
  assert.equal(f.el("g").value, "3");
  assert.equal(fill.clearFilled(results).cleared, 1);
  assert.equal(f.el("g").value, "");
  const again = await f.run();
  f.el("g").value = "2";
  const { cleared, left } = fill.clearFilled(again);
  assert.equal(cleared, 0);
  assert.deepEqual(left, []);
  assert.equal(f.el("g").value, "2");
});

test("a choice the page can't blank is named for the person to change", async () => {
  const f = form(`<fieldset><legend>Are you legally authorized to work in the United States?</legend>
    <label><input type="radio" name="w" value="y"> Yes</label><label><input type="radio" name="w" value="n"> No</label></fieldset>`);
  const results = await f.run();
  assert.equal(f.doc.querySelector("[value=y]").checked, true);
  const { cleared, left } = fill.clearFilled(results);
  assert.equal(cleared, 0);
  assert.deepEqual(left.map((r) => r.key), ["work_authorized_us"]);
  assert.equal(f.doc.querySelector("[value=y]").checked, true);
});

test("an answer HireLoop AI wrote is cleared, unless the person edited it", async () => {
  for (const edited of [false, true]) {
    const f = form('<label for="why">Why do you want to work here?</label><textarea id="why" required></textarea>');
    const results = await f.run();
    const [r] = results;
    assert.equal(r.status, "question");
    fill.fillAnswer(r.d, "Because I like it.");
    const written = new WeakSet([r.d.el]);
    if (edited) f.type("why", "Because I like it a lot.");
    assert.equal(fill.clearFilled(results, written).cleared, edited ? 0 : 1);
    assert.equal(f.el("why").value, edited ? "Because I like it a lot." : "");
    assert.equal(r.status, "question");
  }
});

test("Clear never presses anything that sends or moves the form on", async () => {
  const f = form(`<label for="first">First Name</label><input id="first">
    <label><input id="terms" type="checkbox" required> I agree to the Terms of Service and Privacy Policy</label>
    <button id="send">Submit</button>`);
  const results = await f.run();
  let sent = 0;
  f.doc.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); sent += 1; });
  f.el("send").addEventListener("click", () => { sent += 1; });
  fill.clearFilled(results);
  assert.equal(sent, 0);
});

test("the panel offers Clear under what was filled, and only then", () => {
  const doc = load("greenhouse-like.html").window.document;
  let pressed = 0;
  const row = (status) => ({ status, value: "Sam", d: { label: "First Name", kind: "text", index: 0 } });
  const clear = (results) => Array.from(panel.render(doc, { results, onClear: () => { pressed += 1; } }).querySelectorAll("button"))
    .find((b) => b.textContent === "Clear What HireLoop Filled");
  clear([row("filled")]).click();
  assert.equal(pressed, 1);
  assert.equal(clear([row("needs")]), undefined);
  panel.remove(doc);
});

test("after Clear, Auto Apply neither submits the form nor calls it done", async () => {
  const dom = load("greenhouse-like.html").window;
  Object.defineProperty(dom.Element.prototype, "checkVisibility", { value: () => true });
  dom.document.body.innerHTML = `<h1>Engineer</h1><form><label for="first">First Name *</label><input id="first" required>
    <label for="last">Last Name *</label><input id="last" required>
    <label for="git">GitHub</label><input id="git"><button type="submit">Submit Application</button></form>`;
  const presses = [];
  dom.document.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); presses.push("submit"); });
  const ns = {};
  for (const name of ["text", "scan", "matcher", "options", "profile", "submit", "fill", "workday", "apply-link", "submitted", "answers", "question-button", "job"]) {
    ns[name.replace(/-(\w)/g, (_, c) => c.toUpperCase())] = { ...require(`../src/content/${name}.js`) };
  }
  let view;
  ns.review = { show: (v) => { view = v; } };
  const counts = [];
  const data = { ...sampleData(), auto_apply: { submit_for_me: true, submit_without_review: true, create_account_for_me: false } };
  const answer = (m) => {
    if (m.type === "bundle") return data;
    if (m.type === "queueFill") { counts.push(m.counts); return "ready"; }
    return m.type === "fillChoices" ? { tickAgreements: true } : null;
  };
  const chrome = { runtime: { sendMessage: (m, reply) => { const d = answer(m); setTimeout(() => reply && reply({ ok: true, data: d }), 0); } } };
  compileFile("content/main.js", ["chrome", "globalThis", "window", "document", "location", "performance", "MutationObserver", "setTimeout"])(
    chrome, { __jfh: ns, jfhAts: {} }, dom, dom.document, dom.location, { now: () => 1e9 }, dom.MutationObserver, (fn, ms) => setTimeout(fn, ms).unref());
  for (let i = 0; i < 400 && !counts.length; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(counts.at(-1).submit, true, "the form was ready to send");
  await view.onClear();
  assert.equal(dom.document.getElementById("first").value, "");
  assert.match(view.notice, /^Cleared 3 fields\./);
  assert.equal(counts.at(-1).submit, false);
  assert.ok(counts.at(-1).needs >= 1);
  assert.equal(ns.autoSubmit(), false);
  assert.deepEqual(presses, []);
});
