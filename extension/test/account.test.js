"use strict";

// The account step (src/content/account.js): which form a page shows
// (Create Account, Sign In, change password) and what it types where.

const test = require("node:test");
const assert = require("node:assert/strict");
const { load, sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { find, fill, maxLength, watch } = require("../src/content/account.js");
const { setText, fillAll, isSubmitControl } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");

const ACCOUNT = { login: "sam@example.com", password: "Xy7!kq9-Lm2@pR4zT8wa" };

function page(name) {
  const dom = load(name);
  const doc = dom.window.document;
  const clicks = [];
  doc.addEventListener("submit", (e) => { clicks.push("submit"); e.preventDefault(); }, true);
  doc.querySelectorAll("button, [role=button], input[type=checkbox], a").forEach((b) =>
    b.addEventListener("click", () => clicks.push(b.textContent || b.getAttribute("aria-label") || b.id)));
  return { dom, doc, clicks, found: find(scan(doc), doc) };
}

test("workday create account: signup, email box, both passwords; nothing pressed or ticked", () => {
  const { doc, clicks, found } = page("workday-create-account.html");
  assert.equal(found.mode, "signup");
  assert.equal(found.login.el.id, "wd-email");
  assert.equal(found.confirmLogin, null);
  assert.deepEqual(found.passwords.map((d) => d.el.id), ["wd-pw", "wd-pw2"]);
  const results = fill(found, ACCOUNT, setText);
  assert.equal(doc.getElementById("wd-email").value, "sam@example.com");
  assert.equal(doc.getElementById("wd-pw").value, ACCOUNT.password);
  assert.equal(doc.getElementById("wd-pw2").value, ACCOUNT.password);
  assert.equal(doc.getElementById("wd-terms").checked, false, "terms are the applicant's to tick");
  assert.equal(doc.getElementById("wd-captcha").value, "", "never a CAPTCHA");
  assert.deepEqual(clicks, [], "nothing pressed");
  assert.ok(results.every((r) => r.status === "filled"));
  assert.ok(!JSON.stringify(results.map((r) => [r.value, r.reason])).includes(ACCOUNT.password), "the password never reaches the panel's text");
});

test("workday sign in: one password box beside a Create Account link is a sign-in", () => {
  const { doc, clicks, found } = page("workday-sign-in.html");
  assert.equal(found.mode, "signin");
  assert.equal(found.login.el.id, "si-email");
  fill(found, ACCOUNT, setText);
  assert.equal(doc.getElementById("si-pw").value, ACCOUNT.password);
  assert.deepEqual(clicks, []);
});

test("icims register: email twice, both passwords, the cap read from maxlength, opt-in not the login", () => {
  const { doc, found } = page("icims-register.html");
  assert.equal(found.mode, "signup");
  assert.equal(found.login.el.id, "rf-email");
  assert.equal(found.confirmLogin.el.id, "rf-email2");
  assert.equal(maxLength(found), 16);
  fill(found, { ...ACCOUNT, password: "Ab3!Ab3!Ab3!Ab3!" }, setText);
  assert.equal(doc.getElementById("rf-email2").value, "sam@example.com");
  assert.equal(doc.getElementById("rf-pw2").value, "Ab3!Ab3!Ab3!Ab3!");
  assert.equal(doc.querySelector("[name=optin]").checked, false);
});

test("plain login: user name box and current-password, the search form ignored", () => {
  const { doc, found } = page("sign-in-plain.html");
  assert.equal(found.mode, "signin");
  assert.equal(found.login.el.id, "li-user");
  fill(found, ACCOUNT, setText);
  assert.equal(doc.getElementById("li-user").value, "sam@example.com");
  assert.equal(doc.getElementById("q").value, "");
});

test("change password form is left alone", () => {
  const { found } = page("change-password.html");
  assert.equal(found.mode, "change");
});

test("a page with no password box has no account form", () => {
  const { found } = page("greenhouse-like.html");
  assert.equal(found, null);
});

test("an email already typed is kept or flagged, never overwritten", () => {
  const { doc, found } = page("workday-create-account.html");
  doc.getElementById("wd-email").value = "other@example.com";
  const results = fill(found, ACCOUNT, setText);
  assert.equal(doc.getElementById("wd-email").value, "other@example.com");
  assert.equal(results[0].status, "review");
});

test("the general filler still never types into a password box", async () => {
  const { doc } = page("workday-create-account.html");
  await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  assert.equal(doc.getElementById("wd-pw").value, "");
  assert.equal(doc.getElementById("wd-captcha").value, "");
});

test("a saved password longer than the box's maxlength is never cut, it is flagged", () => {
  const { doc, found } = page("icims-register.html");
  const results = fill(found, ACCOUNT, setText); // 20 characters into maxlength=16
  assert.equal(doc.getElementById("rf-pw").value, "");
  assert.ok(results.filter((r) => r.key === "account_password").every((r) => r.status === "needs"));
});

function watched(name = "workday-create-account.html", reply = () => ({ ok: true })) {
  const p = page(name);
  fill(p.found, ACCOUNT, setText);
  const saved = [];
  const stop = watch(p.doc, ACCOUNT, {
    read: () => find(scan(p.doc), p.doc), isSubmitControl, trusted: () => true,
    onTyped: (a) => { saved.push(a); return reply(); },
  });
  const button = Array.from(p.doc.querySelectorAll("button, [role=button]")).find((b) => /create account|register/i.test(b.textContent + b.getAttribute("aria-label")));
  return { ...p, saved, stop, button, type: (id, v) => setText(p.doc.getElementById(id), v) };
}

test("an email and password changed by hand are given to save when Create Account is pressed", () => {
  const w = watched();
  w.type("wd-email", "other@example.com");
  w.type("wd-pw", "My-own-1!");
  w.type("wd-pw2", "My-own-1!");
  w.button.click();
  assert.deepEqual(w.saved, [], "unchecked required terms block the save");
  w.doc.getElementById("wd-terms").checked = true;
  assert.deepEqual(w.saved, [], "nothing before the press");
  w.button.click();
  w.button.click();
  assert.deepEqual(w.saved, [{ login: "other@example.com", password: "My-own-1!" }], "once for the same sign-in");
  w.stop();
});

test("only a validated submit of the native registration form saves credentials", () => {
  const w = watched("icims-register.html");
  const { scope, login, confirmLogin, passwords } = w.found;
  const accept = w.doc.createElement("input");
  accept.type = "checkbox";
  accept.required = true;
  scope.append(accept);
  const other = w.doc.createElement("form");
  other.innerHTML = '<button type="submit">Save preferences</button>';
  w.doc.body.append(other);
  for (const d of [login, confirmLogin]) w.type(d.el.id, "other@example.com");
  for (const d of passwords) w.type(d.el.id, "My-own-1!");
  w.type("rf-first", "Sam");
  w.type("rf-last", "Seeker");
  other.querySelector("button").click();
  w.button.click();
  assert.deepEqual(w.saved, []);
  accept.checked = true;
  w.button.click();
  assert.equal(w.saved.length, 1);
  w.stop();
});

test("the same edited credentials can be retried after the server refuses the save", async () => {
  let accepted = false;
  const w = watched("workday-create-account.html", () => ({ ok: accepted }));
  w.type("wd-pw", "My-own-1!");
  w.type("wd-pw2", "My-own-1!");
  w.doc.getElementById("wd-terms").checked = true;
  w.button.click();
  await Promise.resolve();
  accepted = true;
  w.button.click();
  assert.equal(w.saved.length, 2);
  w.stop();
});

test("an unchanged sign-in, or two passwords that differ, is not given to save", () => {
  const w = watched();
  w.button.click();
  w.type("wd-pw", "My-own-1!");
  w.button.click();
  assert.deepEqual(w.saved, []);
  w.stop();
});

for (const words of ["Yes, I have read and consent to the terms and conditions*", "I have received the Boeing Applicant Privacy Notice."]) {
  test(`create account: the terms box is ticked, nothing is pressed: ${words}`, async () => {
    const { doc, clicks, found } = page("workday-create-account.html");
    doc.querySelector("label[for='wd-terms']").textContent = words;
    const filled = fill(found, ACCOUNT, setText);
    const taken = new Set(filled.map((r) => r.d.el));
    const results = await fillAll(scan(doc).filter((d) => !taken.has(d.el)), buildFacts(sampleData()), { wait: () => Promise.resolve() });
    assert.equal(doc.getElementById("wd-terms").checked, true);
    assert.equal(doc.getElementById("wd-captcha").value, "", "never a CAPTCHA");
    assert.deepEqual(clicks.filter((c) => c !== "wd-terms"), [], "nothing else pressed");
    assert.deepEqual(results.filter((r) => r.ticked).map((r) => r.ticked), [words.replace(/\*$/, "")]);
  });
}

test("an emailed code box is never taken for the login, so a code is never saved as one", () => {
  const { JSDOM } = require("jsdom");
  const { document: doc } = new JSDOM(`<form>
    <label for="e">Email</label><input id="e" type="email" value="sam@example.com" readonly>
    <label for="c">Email code</label><input id="c" value="482913">
    <label for="p">New password</label><input id="p" type="password" autocomplete="new-password" value="My-own-1!">
    <button>Create Account</button></form>`, { url: "https://jobs.example.test/register", pretendToBeVisual: true }).window;
  const found = find(scan(doc), doc);
  assert.equal(found.login, null);
});
