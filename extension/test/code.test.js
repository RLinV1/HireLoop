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
  "a one-time pass code": '<label for="c">One-time pass code</label><input id="c">',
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

const OTHER_FIELDS = {
  "a Postal code box with one-time-code autocomplete": '<label for="c">Postal code</label><input id="c" autocomplete="one-time-code">',
  "a mobile number box that mentions a code": '<label for="c">Mobile number (we will text you a verification code)</label><input id="c" type="tel">',
  "a code sample address": '<label for="c">Code sample URL</label><input id="c">',
  "a code repository name": '<input name="code_repository">',
  "code of conduct initials": '<input name="codeOfConductInitials">',
  "a one-time signing bonus": '<label for="c">Desired one-time signing bonus</label><input id="c" type="number">',
  "an email address box": '<input aria-label="Email address for your verification code">',
  "a date of birth box": '<input aria-label="Date of birth, needed for your security code">',
  "a Social Security box": '<input aria-label="Social Security code">',
  "eight phone boxes": `<fieldset><legend>Phone number</legend><p>We will send a verification code</p><div>${ones(8, ' type="tel"')}</div></fieldset>`,
  "split boxes with a phone autocomplete": `<p>We will send a verification code</p><div>${ones(8, ' autocomplete="tel-national"')}</div>`,
};
for (const token of ["tel", "shipping tel-national", "email", "cc-csc", "bday-year", "postal-code"]) {
  OTHER_FIELDS[`autocomplete ${token}`] = `<input aria-label="Verification code" autocomplete="${token}">`;
}
for (const [name, html] of Object.entries(OTHER_FIELDS)) {
  test(`no code box is found with ${name}`, () => {
    assert.equal(find(page(`<form>${html}</form>`)), null);
  });
}

const PHRASES = ["Code", "Code *", "Code (required)", "6-digit code", "Passcode", "OTP", "One-time password", "One-time PIN", "One-time code",
  "Activation code", "Enter your code", "Enter the code sent to your phone number", "Verification code sent to your email address"];
for (const words of PHRASES) {
  test(`a box labelled "${words}" is a code box`, () => {
    assert.ok(find(page(`<form><label for="c">${words}</label><input id="c"></form>`)));
  });
}

test("a box or button the page only hides by visibility is left alone", () => {
  const chrome = (el, hidden) => {
    el.checkVisibility = (options = {}) => !hidden.some((key) => options[key]);
  };
  const boxes = page(`<form>${LABELLED}</form>`);
  chrome(boxes.getElementById("c"), ["visibilityProperty"]);
  assert.equal(find(boxes), null);
  const clear = page(`<form>${LABELLED}</form>`);
  chrome(clear.getElementById("c"), ["opacityProperty"]);
  assert.ok(find(clear), "a transparent input over drawn boxes still counts");
  for (const key of ["visibilityProperty", "opacityProperty"]) {
    const p = verifyPage();
    chrome(p.doc.querySelector("button"), [key]);
    assert.match(p.why(), /one Verify button/, key);
    assert.equal(p.press(), false);
  }
});

test("split boxes the page replaces while they are filled answer false", () => {
  const doc = split();
  const box = find(doc);
  box.els[0].addEventListener("input", () => { doc.querySelector("div").innerHTML = ones(6); });
  assert.equal(fill(box, "482913", setText), false);
});

test("a single box the page replaces while it is filled answers false", () => {
  const doc = page(`<form><div>${LABELLED}</div></form>`);
  const box = find(doc);
  box.els[0].addEventListener("input", () => { doc.querySelector("div").innerHTML = LABELLED; });
  assert.equal(fill(box, "482913", setText), false);
});

const MORE_THAN_A_CODE = {
  "a name box": '<input name="name">',
  "a filled name box": '<input name="name" value="Sam">',
  "a textarea": "<textarea></textarea>",
  "a select": "<select><option>One</option></select>",
  "a radio": '<input type="radio" name="r">',
  "a file input": '<input type="file">',
  "an empty email box": '<input type="email">',
};
for (const [name, extra] of Object.entries(MORE_THAN_A_CODE)) {
  test(`Verify is not pressed on a form that also has ${name}`, () => {
    const p = verifyPage({ extra, button: "<button type='button'>Confirm</button>" });
    assert.match(p.why(), /more than a code/);
    assert.equal(p.press(), false);
    assert.deepEqual(p.presses, []);
  });
}

test("Verify is pressed beside boxes the person has nothing to put in", () => {
  const p = verifyPage({ extra: '<input type="email" value="sam@example.com"><input value="x" readonly><input disabled><input type="checkbox">'
    + '<input type="hidden" name="t"><div hidden><input name="name"></div>' });
  assert.equal(p.why(), null);
});

test("a code of conduct box doesn't stop Submit Without Review", () => {
  const doc = page('<form><input type="checkbox" name="code_of_conduct" checked><button>Submit application</button></form>');
  assert.equal(submit.canSubmit(doc, true), true);
});

test("a long page around the boxes neither makes nor breaks a split group", () => {
  const filler = "<p>Read about our benefits and our offices. </p>".repeat(20);
  assert.ok(find(page(`<section><p>Referral code programme</p>${filler}<div><p>Enter the verification code</p><div>${ones(6)}</div></div></section>`)));
  assert.equal(find(page(`<section><p>Verification code help</p>${filler}<div><div>${ones(8)}</div></div></section>`)), null);
});

const CONTACT_FIELDS = {
  "a phone box that mentions a code": '<label for="c">Phone (we will text a verification code)</label><input id="c" type="tel">',
  "a mobile box that mentions a code": '<label for="c">Mobile * - a verification code will be sent</label><input id="c" type="tel">',
  "an email box that mentions a code": '<label for="c">Email (we will send you a verification code)</label><input id="c">',
  "a box named email with a code placeholder": '<input name="email" placeholder="We send a verification code here">',
  "a box named phone with a code placeholder": '<input name="phone" type="tel" placeholder="For your verification code">',
  "a work email box": '<input aria-label="Your work email, for the security code">',
  "a box of type email": '<input type="email" aria-label="Verification code">',
  "split boxes under a Phone legend": `<fieldset><legend>Phone</legend><p>We will send a verification code</p><div>${ones(8)}</div></fieldset>`,
};
for (const [name, html] of Object.entries(CONTACT_FIELDS)) {
  test(`no code box is found with ${name}`, () => {
    assert.equal(find(page(`<form>${html}</form>`)), null);
  });
}

const CHANNEL_CODES = {
  ...Object.fromEntries(["Email verification code", "Phone verification code", "Email code", "SMS code", "Code from your email",
    "Enter the code sent to your phone"].map((words) => [words, `<label for="c">${words}</label><input id="c">`])),
  "name emailVerificationCode": '<input name="emailVerificationCode">',
  "split boxes under an Email Verification heading": `<h2>Email Verification</h2><p>Enter the code</p><div>${ones(6)}</div>`,
};
for (const [name, html] of Object.entries(CHANNEL_CODES)) {
  test(`a code box is found with ${name}`, () => {
    assert.ok(find(page(`<form>${html}</form>`)));
  });
}

const CUSTOM_FIELDS = {
  "a custom dropdown": '<div role="combobox">Select One</div>',
  "a custom list": '<ul role="listbox"><li role="option">One</li></ul>',
  "a rich text box": '<div contenteditable="true"></div>',
  "a bare editable box": "<div contenteditable></div>",
  "a hidden file input": '<div hidden><input type="file"></div>',
};
for (const [name, extra] of Object.entries(CUSTOM_FIELDS)) {
  test(`Verify is not pressed on a form that also has ${name}`, () => {
    const p = verifyPage({ extra });
    assert.match(p.why(), /more than a code/);
    assert.equal(p.press(), false);
    assert.deepEqual(p.presses, []);
  });
}

test("Verify is pressed beside custom fields the person can't use", () => {
  const p = verifyPage({ extra: '<div hidden><div role="combobox"></div><div contenteditable="true"></div></div>'
    + '<input type="file" disabled><div contenteditable="false"></div>' });
  assert.equal(p.why(), null);
});

const PROMISED = {
  "an email box asking to receive one": '<label for="c">Enter your email to receive a verification code</label><input id="c">',
  "a username box that says we send one": '<label for="c">Username or email (we send a security code)</label><input id="c">',
  "a contact number box": '<label for="c">Contact number (we text a verification code)</label><input id="c" type="tel">',
  "a box asking to get one": '<input aria-label="Sign in to get your one-time code">',
  "a placeholder saying we'll email one": '<input placeholder="We\'ll email a verification code">',
  "a placeholder with a curly we’ll": '<input placeholder="We’ll text a verification code">',
  "a box saying we will send one": '<input aria-label="We will send a verification code">',
  "split boxes whose label promises one": `<fieldset><legend>We will email a verification code</legend>${ones(6)}</fieldset>`,
  "a box labelled only Email verification": '<label for="c">Email verification</label><input id="c">',
  "split boxes under a Phone number legend": `<fieldset><legend>Phone number</legend><p>Enter the code</p>${ones(8)}</fieldset>`,
};
for (const [name, html] of Object.entries(PROMISED)) {
  test(`no code box is found with ${name}`, () => {
    assert.equal(find(page(`<form>${html}</form>`)), null);
  });
}

const SENT = {
  "a code we sent": '<label for="c">Enter the verification code we sent to your email</label><input id="c">',
  "a code we emailed": '<label for="c">Enter the code we emailed you</label><input id="c">',
  "a code named before the promise": '<label for="c">Enter the verification code we will send to your phone</label><input id="c">',
  "split boxes near a promise": `<p>We will send you a code. Enter the code below.</p><div>${ones(6)}</div>`,
  "split boxes under an Email verification legend": `<fieldset><legend>Email verification</legend><p>Enter the code</p>${ones(6)}</fieldset>`,
  "split boxes in an Email verification dialog": `<div role="dialog" aria-label="Email verification"><p>Enter the code</p><div>${ones(6)}</div></div>`,
};
for (const [name, html] of Object.entries(SENT)) {
  test(`a code box is found with ${name}`, () => {
    assert.ok(find(page(`<form>${html}</form>`)));
  });
}

test("a split group whose first box takes the whole code is left alone", () => {
  for (const first of ['maxlength="6"', ""]) {
    assert.equal(find(page(`<form><div aria-label="Verification code"><input ${first}>${ones(5)}</div></form>`)), null);
  }
});
