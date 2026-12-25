"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { find, fill } = require("../src/content/account.js");
const { setText, check } = require("../src/content/fill.js");
const submit = require("../src/content/submit.js");

const ACCOUNT = { login: "sam@example.com", password: "Xy7!kq9-Lm2@pR4zT8wa" };

function page(change = () => {}) {
  const doc = load("workday-create-account.html").window.document;
  doc.querySelector(".captcha").remove();
  const presses = [];
  doc.querySelectorAll("button, [role=button]").forEach((b) =>
    b.addEventListener("click", () => presses.push(b.getAttribute("data-automation-id"))));
  fill(find(scan(doc), doc), ACCOUNT, setText);
  check(doc.getElementById("wd-terms"));
  change(doc);
  const results = scan(doc).filter((d) => d.kind === "checkbox").map((d) => ({ d, key: "consent", status: "review" }));
  const found = find(scan(doc), doc);
  return { doc, found, results, presses, press: () => submit.pressCreateAccount(doc, found, ACCOUNT, results), why: () => submit.createBlocked(doc, found, ACCOUNT, results) };
}

const button = (doc) => doc.querySelector("[data-automation-id='createAccountSubmitButton']");
const dialog = (doc) => doc.querySelector("[data-automation-id='createAccountPage']");

test("a Create Account form HireLoop filled is pressed once, through Workday's click filter", () => {
  const p = page();
  assert.equal(p.why(), null);
  assert.equal(p.press(), true);
  assert.deepEqual(p.presses, ["click_filter"]);
});

test("a plain button with no filter over it is pressed itself", () => {
  const p = page((doc) => doc.querySelector("[data-automation-id='click_filter']").remove());
  assert.equal(p.press(), true);
  assert.deepEqual(p.presses, ["createAccountSubmitButton"]);
});

const GUARDS = {
  "a CAPTCHA box": [(doc) => dialog(doc).insertAdjacentHTML("beforeend", '<div class="g-recaptcha"></div>'), /CAPTCHA/],
  "a bot check frame": [(doc) => doc.body.insertAdjacentHTML("beforeend", '<iframe src="https://challenges.cloudflare.com/x"></iframe>'), /CAPTCHA/],
  "a verification code box": [(doc) => dialog(doc).insertAdjacentHTML("afterbegin", '<label for="c">Verification code</label><input id="c" type="text">'), /code/],
  "an empty required box": [(doc) => dialog(doc).insertAdjacentHTML("afterbegin", '<label for="n">Name</label><input id="n" type="text" aria-required="true">'), /required/],
  "an unticked terms box": [(doc) => { doc.getElementById("wd-terms").checked = false; }, /terms|required/],
  "an unticked optional terms box": [(doc) => { const t = doc.getElementById("wd-terms"); t.checked = false; t.removeAttribute("aria-required"); }, /terms/],
  "another email in the box": [(doc) => { doc.getElementById("wd-email").value = "other@example.com"; }, /saved account/],
  "another password in the box": [(doc) => { doc.getElementById("wd-pw2").value = "nope"; }, /saved account/],
  "two Create Account buttons": [(doc) => dialog(doc).insertAdjacentHTML("beforeend", "<button type='button'>Create Account</button>"), /one Create Account button/],
  "a disabled button": [(doc) => { button(doc).disabled = true; }, /one Create Account button/],
  "a hidden button": [(doc) => { button(doc).hidden = true; }, /one Create Account button/],
  "only a social sign-up": [(doc) => { button(doc).textContent = "Sign up with Google"; }, /one Create Account button/],
  "only Sign In": [(doc) => { button(doc).textContent = "Sign In"; }, /one Create Account button/],
  "only Submit": [(doc) => { button(doc).textContent = "Submit"; }, /one Create Account button/],
  "only Next": [(doc) => { button(doc).textContent = "Next"; }, /one Create Account button/],
  "a button outside the form": [(doc) => doc.body.append(button(doc)), /one Create Account button/],
};

for (const [name, [change, why]] of Object.entries(GUARDS)) {
  test(`Create Account is not pressed with ${name}`, () => {
    const p = page(change);
    assert.match(p.why(), why);
    assert.equal(p.press(), false);
    assert.deepEqual(p.presses, []);
  });
}

test("a sign-in form, or a page with no saved account, is never pressed", () => {
  const signIn = load("workday-sign-in.html").window.document;
  const found = find(scan(signIn), signIn);
  assert.ok(submit.createBlocked(signIn, found, ACCOUNT, []));
  const p = page();
  assert.ok(submit.createBlocked(p.doc, p.found, null, p.results));
  assert.equal(submit.pressCreateAccount(p.doc, null, ACCOUNT, []), false);
});

test("what the page says after the press is read from its alert", () => {
  const p = page();
  assert.equal(submit.pageSays(p.doc), "");
  dialog(p.doc).insertAdjacentHTML("afterbegin", '<div role="alert">  An account   already exists. </div>');
  assert.equal(submit.pageSays(p.doc), "An account already exists.");
});
