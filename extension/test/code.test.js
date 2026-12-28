"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { find, fill } = require("../src/content/code.js");
const { setText } = require("../src/content/fill.js");
const submit = require("../src/content/submit.js");

const page = (html) => new JSDOM(`<!doctype html><body>${html}</body>`, { url: "https://jobs.example.test/verify", pretendToBeVisual: true }).window.document;
const LABELLED = '<label for="c">Verification code</label><input id="c" type="text">';
const ones = (n, attrs = "") => `<input maxlength="1"${attrs}>`.repeat(n);
const split = (n = 6) => page(`<form><p>Enter the verification code we emailed you</p><div>${ones(n)}</div></form>`);
const values = (box) => box.els.map((el) => el.value);

const SINGLE = {
  "a Verification code label": LABELLED,
  "autocomplete one-time-code": '<input autocomplete="one-time-code">',
  "a camelCase name": '<input name="verificationCode" type="tel">',
  "an underscored id": '<input id="otp_input" type="number">',
  "an aria-label": '<input aria-label="Security code">',
  "a placeholder": '<input placeholder="Enter the code">',
  "aria-labelledby": '<span id="l">Confirmation code</span><input aria-labelledby="l">',
  "a label naming the job": '<label for="c">Verification code for your job application</label><input id="c">',
};
for (const [name, html] of Object.entries(SINGLE)) {
  test(`a code box is found and filled by ${name}`, () => {
    const box = find(page(`<form>${html}</form>`));
    assert.equal(box.els.length, 1);
    assert.equal(fill(box, "482913", setText), true);
    assert.deepEqual(values(box), ["482913"]);
  });
}

const NOT_CODE = {
  "text already in it": '<input aria-label="Verification code" value="1">',
  "a hidden box": `<div hidden>${LABELLED}</div>`,
  "a disabled box": '<input aria-label="Verification code" disabled>',
  "a read-only box": '<input aria-label="Verification code" readonly>',
  "a password box": '<input type="password" aria-label="Verification code">',
  "two separate code boxes": '<input aria-label="Verification code"><input aria-label="Security code">',
  "a single box and a split group": `${LABELLED}<fieldset><legend>Security code</legend>${ones(6)}</fieldset>`,
  "two split groups": `<div aria-label="Verification code">${ones(6)}</div><div aria-label="Security code">${ones(6)}</div>`,
  "date boxes": `<fieldset><legend>Date of birth</legend>${ones(8)}</fieldset>`,
  "phone boxes": `<fieldset><legend>Phone number</legend>${ones(8, ' type="tel"')}</fieldset>`,
  "Social Security boxes": `<fieldset><legend>Last 4 of your Social Security number</legend>${ones(4)}</fieldset>`,
  "three split boxes": `<div aria-label="Verification code">${ones(3)}</div>`,
  "nine split boxes": `<div aria-label="Verification code">${ones(9)}</div>`,
  "a split group already started": `<div aria-label="Verification code"><input maxlength="1" value="4">${ones(5)}</div>`,
  "split referral code boxes": `<fieldset><legend>Enter your code</legend><p>Referral code</p>${ones(6)}</fieldset>`,
};
for (const label of ["Postal code", "Zip code", "Country code", "Area code", "Dialing code", "Referral code", "Promo code", "Coupon code",
  "Discount code", "Invite code", "Job code", "Requisition code", "Employee code"]) {
  NOT_CODE[label] = `<label for="c">${label}</label><input id="c" name="code">`;
}
for (const [name, html] of Object.entries(NOT_CODE)) {
  test(`no code box is found with ${name}`, () => {
    assert.equal(find(page(`<form>${html}</form>`)), null);
  });
}

test("six split boxes take one character each, however they are wrapped", () => {
  const wrapped = page(`<div role="dialog"><h2>Enter the 6-digit code</h2><div><span>${ones(3)}</span><span>${ones(3)}</span></div></div>`);
  for (const doc of [split(), wrapped]) {
    const box = find(doc);
    assert.equal(fill(box, "482913", setText), true);
    assert.deepEqual(values(box), [..."482913"]);
  }
});

test("a code of the wrong length is not typed", () => {
  const five = find(split(5));
  assert.equal(fill(five, "482913", setText), false);
  assert.deepEqual(values(five), ["", "", "", "", ""]);
  const short = find(page('<input aria-label="Verification code" maxlength="4">'));
  assert.equal(fill(short, "482913", setText), false);
  assert.deepEqual(values(short), [""]);
});

test("a box typed in since it was found is left alone", () => {
  const box = find(split());
  box.els[2].value = "9";
  assert.equal(fill(box, "482913", setText), false);
  assert.deepEqual(values(box), ["", "", "9", "", "", ""]);
});

test("a page script that writes into other split boxes or moves the focus doesn't change the result", () => {
  const box = find(split());
  box.els.forEach((el, i) => el.addEventListener("input", () => {
    const next = box.els[i + 1];
    if (!next) return;
    next.value = i % 2 ? el.value : "482913"[i + 1];
    next.focus();
  }));
  assert.equal(fill(box, "482913", setText), true);
  assert.deepEqual(values(box), [..."482913"]);
});

test("a box that drops what is typed answers false", () => {
  const box = find(split());
  box.els[5].addEventListener("input", () => { box.els[5].value = ""; });
  assert.equal(fill(box, "482913", setText), false);
});

function verifyPage({ button = "<button type='button'>Verify</button>", extra = "", filled = true } = {}) {
  const doc = page(`<form onsubmit="return false">${LABELLED}${extra}${button}</form>`);
  const box = find(doc);
  if (filled) fill(box, "482913", setText);
  const presses = [];
  doc.querySelectorAll("button, input[type=submit], [role=button]").forEach((b) => b.addEventListener("click", () => presses.push(b)));
  return { doc, box, presses, why: () => submit.verifyBlocked(doc, box), press: () => submit.pressVerify(doc, box) };
}

for (const words of ["Verify", "Confirm", "Continue", "Submit code", "Submit Code", "Verify code", "Verify email", "Verify my email address",
  "Confirm account", "Verify and continue"]) {
  test(`a "${words}" button is pressed once`, () => {
    const p = verifyPage({ button: `<button type="button">${words}</button>` });
    assert.equal(p.why(), null);
    assert.equal(p.press(), true);
    assert.equal(p.presses.length, 1);
  });
}

const BLOCKED = {
  "a CAPTCHA": [{ extra: '<div class="g-recaptcha"></div>' }, /CAPTCHA/],
  "two buttons": [{ button: "<button type='button'>Verify</button><button type='button'>Continue</button>" }, /one Verify button/],
  "an empty box": [{ filled: false }, /empty/],
  "a password box": [{ extra: '<input type="password">' }, /password/],
  "a disabled button": [{ button: "<button type='button' disabled>Verify</button>" }, /one Verify button/],
  "a hidden button": [{ button: "<button type='button' hidden>Verify</button>" }, /one Verify button/],
};
for (const words of ["Submit", "Submit application", "Apply", "Resend code", "Send code", "Continue with Google", "Continue application"]) {
  BLOCKED[`only "${words}"`] = [{ button: `<button type="button">${words}</button>` }, /one Verify button/];
}
for (const [name, [options, why]] of Object.entries(BLOCKED)) {
  test(`Verify is not pressed with ${name}`, () => {
    const p = verifyPage(options);
    assert.match(p.why(), why);
    assert.equal(p.press(), false);
    assert.deepEqual(p.presses, []);
  });
}

test("Verify is not pressed outside a form or dialog, or with no box", () => {
  const doc = page(`${LABELLED}<button type="button">Verify</button>`);
  const box = find(doc);
  fill(box, "482913", setText);
  assert.match(submit.verifyBlocked(doc, box), /form/);
  assert.equal(submit.pressVerify(doc, box), false);
  assert.match(submit.verifyBlocked(doc, null), /code box/);
});

test("Verify is not pressed while the person is typing, and HireLoop's own typing doesn't count", () => {
  const p = verifyPage();
  submit.watchTyping(p.doc);
  fill({ els: [p.doc.getElementById("c")] }, "482913", setText);
  assert.equal(p.why(), null);
  submit.watchTyping(p.doc, () => true);
  p.doc.getElementById("c").dispatchEvent(new p.doc.defaultView.Event("input", { bubbles: true }));
  assert.match(p.why(), /typing/);
  assert.equal(p.press(), false);
});

test("Workday's click filter over Verify is what gets pressed", () => {
  const p = verifyPage({ button: '<div><button type="button">Verify</button><div role="button" data-automation-id="click_filter" aria-label="Verify"></div></div>' });
  assert.equal(p.press(), true);
  assert.deepEqual(p.presses.map((b) => b.getAttribute("data-automation-id")), ["click_filter"]);
});

test("a named or placeholder code box counts for the other presses' guards", () => {
  for (const html of ['<input name="verificationCode">', '<input id="otp_input">', '<input placeholder="Enter your code">']) {
    assert.equal(submit.asksCode([page(html).querySelector("input")]), true, html);
  }
  assert.equal(submit.asksCode([page('<input name="postalCode">').querySelector("input")]), false);
});
