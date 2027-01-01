"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { load, sampleData } = require("./helpers.js");
const { buildFacts } = require("../src/content/profile.js");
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

function unmarked(doc, label) {
  const box = doc.getElementById("wd-terms");
  box.removeAttribute("aria-required");
  doc.querySelector("label[for='wd-terms']").textContent = label;
  return box;
}

const GUARDS = {
  "a CAPTCHA box": [(doc) => dialog(doc).insertAdjacentHTML("beforeend", '<div class="g-recaptcha"></div>'), /CAPTCHA/],
  "a bot check frame": [(doc) => doc.body.insertAdjacentHTML("beforeend", '<iframe src="https://challenges.cloudflare.com/x"></iframe>'), /CAPTCHA/],
  "a verification code box": [(doc) => dialog(doc).insertAdjacentHTML("afterbegin", '<label for="c">Verification code</label><input id="c" type="text">'), /code/],
  "an empty required box": [(doc) => dialog(doc).insertAdjacentHTML("afterbegin", '<label for="n">Name</label><input id="n" type="text" aria-required="true">'), /required/],
  "an unticked terms box": [(doc) => { doc.getElementById("wd-terms").checked = false; }, /terms|required/],
  "an unticked optional terms box": [(doc) => { const t = doc.getElementById("wd-terms"); t.checked = false; t.removeAttribute("aria-required"); }, /terms/],
  "an unticked box that only consents to the account": [(doc) => unmarked(doc, "I consent to creating an account.").checked = false, /terms/],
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

test("a consent box on the account form is ticked though the site does not mark it required, and the account is created", async () => {
  const { fillAll } = require("../src/content/fill.js");
  const run = async (label, edit = () => {}) => {
    const doc = load("workday-create-account.html").window.document;
    doc.querySelector(".captcha").remove();
    fill(find(scan(doc), doc), ACCOUNT, setText);
    const box = unmarked(doc, label);
    edit(box);
    const results = await fillAll(scan(doc).filter((d) => d.kind === "checkbox"), buildFacts(sampleData()), { wait: () => Promise.resolve() });
    return [box.checked, submit.pressCreateAccount(doc, find(scan(doc), doc), ACCOUNT, results)];
  };
  assert.deepEqual(await run("I consent to creating an account."), [true, true]);
  assert.deepEqual(await run("I consent to creating an account.", (box) => box.removeAttribute("data-automation-id")), [true, true]);
  assert.deepEqual(await run("I consent to this notice."), [true, true]);
  assert.equal((await run("I consent to creating an account and to marketing emails."))[0], false);
  assert.equal((await run("I do not consent to creating an account."))[0], false);
});

const fieldAt = (p, id) => p.doc.getElementById(id);

test("a terms box the person unticked blocks the press on a later Fill", async () => {
  const doc = load("workday-create-account.html").window.document;
  doc.querySelector(".captcha").remove();
  fill(find(scan(doc), doc), ACCOUNT, setText);
  const run = () => {
    delete require.cache[require.resolve("../src/content/fill.js")];
    const fresh = require("../src/content/fill.js");
    return fresh.fillAll(scan(doc).filter((d) => d.kind === "checkbox"), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  };
  await run();
  assert.equal(doc.getElementById("wd-terms").checked, true);
  doc.getElementById("wd-terms").checked = false;
  const results = await run();
  assert.equal(doc.getElementById("wd-terms").checked, false);
  assert.match(submit.createBlocked(doc, find(scan(doc), doc), ACCOUNT, results), /terms|required/);
});

test("an empty required custom dropdown blocks the press", () => {
  const p = page((doc) => dialog(doc).insertAdjacentHTML("afterbegin", '<button type="button" id="country" aria-haspopup="listbox">Select One</button>'));
  const d = { el: fieldAt(p, "country"), kind: "listbox", required: true };
  const why = () => submit.createBlocked(p.doc, p.found, ACCOUNT, [...p.results, { d, key: "country", status: "needs" }]);
  assert.match(why(), /required/);
  d.el.textContent = "United States";
  assert.equal(why(), null);
});

test("nothing is pressed while the person is in a box they typed in, but a page's own focus doesn't count", (t) => {
  let now = 1_000_000;
  t.mock.method(Date, "now", () => now);
  const p = page();
  submit.watchTyping(p.doc, () => true);
  fieldAt(p, "wd-email").focus();
  assert.equal(p.why(), null);
  fieldAt(p, "wd-email").dispatchEvent(new p.doc.defaultView.Event("input", { bubbles: true }));
  now += 60_000;
  assert.match(p.why(), /typing/);
  assert.equal(p.press(), false);
  fieldAt(p, "wd-email").blur();
  assert.equal(p.why(), null);
});

test("nothing is pressed just after the person typed in the form, and only a real person counts", (t) => {
  let now = 1_000_000;
  t.mock.method(Date, "now", () => now);
  const input = (p) => fieldAt(p, "wd-email").dispatchEvent(new p.doc.defaultView.Event("input", { bubbles: true }));
  const scripted = page();
  submit.watchTyping(scripted.doc);
  input(scripted);
  assert.equal(scripted.why(), null);
  const p = page();
  submit.watchTyping(p.doc, () => true);
  input(p);
  assert.match(p.why(), /typing/);
  now += 6000;
  assert.equal(p.why(), null);
});

function signInPage(change = () => {}) {
  const doc = load("workday-sign-in.html").window.document;
  const presses = [];
  doc.querySelectorAll("button, [role=button], a").forEach((b) => b.addEventListener("click", () => presses.push(b.getAttribute("data-automation-id"))));
  fill(find(scan(doc), doc), ACCOUNT, setText);
  change(doc);
  const found = find(scan(doc), doc);
  return { doc, presses, why: () => submit.signInBlocked(doc, found, ACCOUNT), press: () => submit.pressSignIn(doc, found, ACCOUNT) };
}
const scopeOf = (doc) => find(scan(doc), doc).scope;

test("a Sign In form holding the saved account is pressed once", () => {
  const p = signInPage();
  assert.equal(p.why(), null);
  assert.equal(p.press(), true);
  assert.deepEqual(p.presses, ["click_filter"]);
});

const SIGN_IN_GUARDS = {
  "an error on the page": [(doc) => doc.body.insertAdjacentHTML("afterbegin", '<div role="alert">Wrong email or password</div>'), /error/],
  "a CAPTCHA": [(doc) => scopeOf(doc).insertAdjacentHTML("beforeend", '<div class="g-recaptcha"></div>'), /CAPTCHA/],
  "a code box": [(doc) => scopeOf(doc).insertAdjacentHTML("afterbegin", '<label for="c">Verification code</label><input id="c" type="text">'), /code/],
  "another password": [(doc) => { doc.querySelector("input[type=password]").value = "nope"; }, /saved account/],
  "two Sign In buttons": [(doc) => scopeOf(doc).insertAdjacentHTML("beforeend", "<button type='button'>Sign In</button>"), /one Sign In button/],
};
for (const [name, [change, why]] of Object.entries(SIGN_IN_GUARDS)) {
  test(`Sign In is not pressed with ${name}`, () => {
    const p = signInPage(change);
    assert.match(p.why(), why);
    assert.equal(p.press(), false);
    assert.deepEqual(p.presses, []);
  });
}

test("Sign In is never pressed on a Create Account form", () => {
  const p = page();
  assert.ok(submit.signInBlocked(p.doc, p.found, ACCOUNT));
});
