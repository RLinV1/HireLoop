"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { collect, read, restore, attachedNow, autosave, clean, merge, starts, sensitiveText } = require("../src/content/answers.js");
const { fillAnswer } = require("../src/content/fill.js");
const { botCheck } = require("../src/content/question-button.js");
const { scan } = require("../src/content/scan.js");
const { load } = require("./helpers.js");

function page(html) {
  const dom = new JSDOM(`<!doctype html><body>${html}</body>`, { url: "https://jobs.example.test/apply" });
  globalThis.CSS = dom.window.CSS && dom.window.CSS.escape ? dom.window.CSS : { escape: (s) => String(s) };
  return dom.window.document;
}

const byQuestion = (list) => Object.fromEntries(list.map((a) => [a.question, a.answer]));

test("the applicant's final answers are read, edits included, blanks left out", () => {
  const doc = page(`<form>
    <label for="n">Full name</label><input id="n" value="Sam Seeker">
    <label for="e">Email</label><input id="e" type="email" value="sam@example.com">
    <label for="blank">Nickname</label><input id="blank">
    <label for="why">Why do you want to work here?</label><textarea id="why">I like it.</textarea>
    <label for="s">How did you hear about us?</label><select id="s"><option value="">Select</option><option value="1">A friend</option></select>
    <label for="s2">Work setup</label><select id="s2"><option value="">Select</option><option value="1" selected>Remote</option></select>
    <fieldset><legend>Authorized to work?</legend><label><input type="radio" name="auth" value="y" checked> Yes</label><label><input type="radio" name="auth" value="n"> No</label></fieldset>
    <fieldset><legend>Languages</legend><label><input type="checkbox" name="l" value="a" checked> English</label><label><input type="checkbox" name="l" value="b" checked> Spanish</label><label><input type="checkbox" name="l" value="c"> French</label></fieldset>
  </form>`);
  doc.getElementById("n").value = "Samuel Seeker";
  const got = byQuestion(collect(doc));
  assert.equal(got["Full name"], "Samuel Seeker");
  assert.equal(got.Email, "sam@example.com");
  assert.equal(got["Why do you want to work here?"], "I like it.");
  assert.equal(got["Work setup"], "Remote");
  assert.equal(got["Authorized to work?"], "Yes");
  assert.deepEqual(got.Languages, ["English", "Spanish"]);
  assert.equal("Nickname" in got, false);
  assert.equal("How did you hear about us?" in got, false);
});

test("a file field gives its file name, never its contents", () => {
  const doc = page(`<label for="r">Resume</label><input id="r" type="file"><label for="n">Name</label><input id="n" value="Sam">`);
  const file = { name: "Sam_Resume.pdf", size: 4 };
  Object.defineProperty(doc.getElementById("r"), "files", { value: [file] });
  const got = collect(doc);
  assert.deepEqual(got.find((a) => a.question === "Resume"), { question: "Resume", answer: "Sam_Resume.pdf", ai: false });
});

test("answers HireLoop AI wrote are marked ai, even edited afterwards", () => {
  const doc = page(`<label for="a">Why us?</label><textarea id="a"></textarea><label for="b">Anything else?</label><textarea id="b"></textarea>`);
  const written = new WeakSet([doc.getElementById("a")]);
  doc.getElementById("a").value = "AI draft, then I changed it.";
  doc.getElementById("b").value = "My own words.";
  const got = collect(doc, written);
  assert.equal(got.find((a) => a.question === "Why us?").ai, true);
  assert.equal(got.find((a) => a.question === "Anything else?").ai, false);
});

test("sensitive, hidden, captcha, search and self-identification fields are never read", () => {
  const doc = page(`<form>
    <label for="ok">Favourite language</label><input id="ok" value="Python">
    <label for="pw">Password</label><input id="pw" type="password" value="hunter2">
    <label for="pin">PIN</label><input id="pin" value="1234">
    <label for="otp">One-time code</label><input id="otp" value="998877">
    <label for="ssn">Social Security Number</label><input id="ssn" value="123-45-6789">
    <label for="nid">National ID</label><input id="nid" value="X1">
    <label for="pp">Passport number</label><input id="pp" value="P1">
    <label for="dl">Driver's license number</label><input id="dl" value="D1">
    <label for="dob">Date of birth</label><input id="dob" value="2000-01-01">
    <label for="bank">Bank account</label><input id="bank" value="111">
    <label for="cc">Card number</label><input id="cc" value="4242424242424242" autocomplete="cc-number">
    <input type="hidden" name="secret" value="tok">
    <label for="cap">Type the CAPTCHA text</label><input id="cap" value="abc">
    <label for="find">Find a job</label><input id="find" type="search" value="x">
    <label for="sb">Search</label><input id="sb" value="x">
    <label for="age">Your age</label><input id="age" value="30">
    <label for="g">Gender</label><input id="g" value="F">
    <label for="gs">Gender identity</label><select id="gs"><option value="">Select</option><option selected>Woman</option></select>
    <label for="r">Race/Ethnicity</label><select id="r"><option value="">Select</option><option selected>Asian</option></select>
    <label for="h">Are you Hispanic/Latino?</label><select id="h"><option value="">Select</option><option selected>No</option></select>
    <label for="so">Sexual orientation</label><select id="so"><option value="">Select</option><option selected>Straight</option></select>
    <label for="tr">Transgender</label><select id="tr"><option value="">Select</option><option selected>No</option></select>
    <label for="pr">Pronouns</label><input id="pr" value="she/her">
    <label for="dis">Disability status</label><select id="dis"><option value="">Select</option><option selected>No</option></select>
    <label for="vet">Veteran status</label><select id="vet"><option value="">Select</option><option selected>No</option></select>
    <input id="auto" value="x" autocomplete="bday" aria-label="When">
  </form>`);
  assert.deepEqual(collect(doc).map((a) => a.question), ["Favourite language"]);
});

test("the heading of a self-identification section hides its plain fields", () => {
  const doc = page(`<form>
    <div><label for="ok">Email</label><input id="ok" value="sam@example.com"></div>
    <h3>Voluntary Self-Identification of Disability</h3>
    <div><label for="nm">Name</label><input id="nm" value="Sam Seeker"></div>
    <div><label for="dt">Date</label><input id="dt" value="12/15/2026"></div>
  </form>`);
  assert.deepEqual(collect(doc).map((a) => a.question), ["Email"]);
});

test("the lever fixture's self-identification selects are left out", () => {
  const dom = load("lever-like.html");
  const doc = dom.window.document;
  for (const sel of doc.querySelectorAll("select[name^='eeo']")) sel.selectedIndex = 1;
  doc.querySelector("input[name='name']").value = "Sam Seeker";
  const asked = collect(doc).map((a) => a.question.toLowerCase());
  assert.ok(asked.length > 0);
  for (const q of asked) assert.doesNotMatch(q, /gender|race|veteran/);
  assert.ok(scan(doc).some((d) => /gender/i.test(d.label)), "the fixture does ask it");
});

test("clean keeps only well-formed answers within the limits and drops sensitive questions", () => {
  const out = clean([
    { question: " Name ", answer: "Sam", ai: true },
    { question: "Languages", answer: ["English", "", "Spanish"], ai: 1 },
    { question: "", answer: "x" },
    { question: "Blank", answer: "  " },
    { question: "Social Security Number", answer: "123" },
    { question: "Veteran status", answer: "No" },
    { question: "Long", answer: "x".repeat(30000) },
    { question: 5, answer: "x" },
    null,
  ]);
  assert.deepEqual(out.map((a) => a.question), ["Name", "Languages", "Long"]);
  assert.equal(out[0].ai, true);
  assert.equal(out[1].ai, false);
  assert.deepEqual(out[1].answer, ["English", "Spanish"]);
  assert.equal(out[2].answer.length, 20000);
  assert.equal(clean(Array.from({ length: 400 }, (_, i) => ({ question: `Q${i}`, answer: "a" }))).length, 300);
});

test("merge keeps each step's answers and the latest value of a question", () => {
  const step1 = [{ question: "Name", answer: "Sam", ai: false }, { question: "Job title", answer: "Tutor", ai: false }, { question: "Job title", answer: "Intern", ai: false }];
  const step2 = [{ question: "Name", answer: "Samuel", ai: false }, { question: "Why us?", answer: "Because", ai: true }, { question: "Job title", answer: "Tutor II", ai: false }];
  const out = merge(step1, step2);
  assert.deepEqual(out.map((a) => [a.question, a.answer]), [["Name", "Samuel"], ["Job title", "Tutor II"], ["Job title", "Intern"], ["Why us?", "Because"]]);
});

test("a fill starts an application only on a form with fields, not an account or resume-only page", () => {
  const field = (kind) => ({ d: { kind }, status: "filled" });
  assert.equal(starts([field("text"), field("email")], null), true);
  assert.equal(starts([field("text"), field("email")], { mode: "signup" }), false);
  assert.equal(starts([field("file")], null), false);
  assert.equal(starts([field("file"), field("file")], null), false);
  assert.equal(starts([field("text")], null), false);
  assert.equal(starts([field("password"), field("text")], null), false);
  assert.equal(starts([], null), false);
});

test("sensitiveText knows the words, not look-alikes", () => {
  for (const t of ["Date of Birth", "SSN", "Driver's License", "Veteran Status", "Pronouns", "Are you over the age of 18?", "Sex", "Voluntary Self-Identification"]) {
    assert.equal(sensitiveText(t), true, t);
  }
  for (const t of ["Language", "Message", "Why do you want this job?", "Current company", "Website", "Years of Swift experience", "Image"]) {
    assert.equal(sensitiveText(t), false, t);
  }
});

test("read lists every question asked, blank ones too, and never a sensitive one", () => {
  const doc = page(`<label for="a">Why us?</label><textarea id="a"></textarea><label for="b">Name</label><input id="b" value="Sam"><label for="c">Date of birth</label><input id="c">`);
  const { answers, asked } = read(doc);
  assert.deepEqual(answers.map((a) => a.question), ["Name"]);
  assert.deepEqual([...asked].sort(), ["Name", "Why us?"]);
});

test("restore puts a saved draft back into empty written and text boxes only", () => {
  const doc = page(`<form>
    <label for="why">Why us?</label><textarea id="why"></textarea>
    <label for="kept">Anything else?</label><textarea id="kept">mine</textarea>
    <label for="nm">Preferred name</label><input id="nm">
    <label for="bot">Are you a robot? Say no if you are a human.</label><input id="bot">
    <label for="sel">Work setup</label><select id="sel"><option value="">Select</option><option value="1">Remote</option></select>
    <label for="dob">Date of birth</label><input id="dob">
  </form>`);
  const written = new WeakSet();
  const n = restore(doc, [
    { question: "Why us?", answer: "Saved essay", ai: true },
    { question: "Anything else?", answer: "Saved", ai: false },
    { question: "Preferred name", answer: "Sammy", ai: false },
    { question: "Are you a robot? Say no if you are a human.", answer: "no", ai: false },
    { question: "Work setup", answer: "Remote", ai: false },
    { question: "Date of birth", answer: "2000", ai: false },
    { question: "Gone", answer: "x", ai: false },
    { question: "Languages", answer: ["English"], ai: false },
  ], { fillAnswer, written, isBot: botCheck });
  assert.equal(n, 2);
  assert.equal(doc.getElementById("why").value, "Saved essay");
  assert.equal(doc.getElementById("kept").value, "mine");
  assert.equal(doc.getElementById("nm").value, "Sammy");
  for (const id of ["bot", "sel", "dob"]) assert.equal(doc.getElementById(id).value, "", id);
  assert.equal(written.has(doc.getElementById("why")), true, "the ai flag is kept");
  assert.equal(written.has(doc.getElementById("nm")), false);
  assert.equal(doc.getElementById("why").getAttribute("data-jfh"), "review");
});

test("attachedNow tells a file HireLoop attached from one the applicant replaced or removed", () => {
  const doc = page(`<input id="r" type="file"><input id="c" type="file"><textarea id="t"></textarea><input id="gone" type="file">`);
  const file = (name) => ({ name });
  const set = (id, files) => Object.defineProperty(doc.getElementById(id), "files", { value: files, configurable: true });
  set("r", [file("Resume.pdf")]);
  set("c", [file("Letter.pdf")]);
  doc.getElementById("t").value = "Dear team";
  const results = (over = {}) => [
    { d: { el: doc.getElementById("r") }, key: "resume", status: "filled", value: "Resume.pdf" },
    { d: { el: doc.getElementById("c") }, key: "cover_letter_file", status: "filled", value: "Letter.pdf", letter: { id: "L1" }, ...over },
  ];
  assert.deepEqual(attachedNow(results()), { resume: true, letter: "L1" });
  set("r", [file("Mine.pdf")]);
  set("c", []);
  assert.deepEqual(attachedNow(results()), { resume: false, letter: false });
  const text = [{ d: { el: doc.getElementById("t") }, key: "cover_letter", status: "review", value: "label", letter: { id: "L2" } }];
  assert.equal(attachedNow(text).letter, "L2");
  doc.getElementById("t").value = "";
  assert.equal(attachedNow(text).letter, false);
  assert.deepEqual(attachedNow([{ d: { el: doc.getElementById("gone") }, key: "resume", status: "filled", value: "x" }, { d: { el: { isConnected: false } }, key: "resume", status: "filled", value: "x" }]), { resume: false, letter: null });
  assert.deepEqual(attachedNow([]), { resume: null, letter: null });
});

test("autosave sends the answers a moment after typing, once while nothing changes, and names emptied boxes", async () => {
  const dom = new JSDOM(`<!doctype html><body><label for="a">Name</label><input id="a"><label for="b">Why us?</label><textarea id="b"></textarea></body>`, { url: "https://jobs.example.test/apply", pretendToBeVisual: true });
  globalThis.CSS = dom.window.CSS && dom.window.CSS.escape ? dom.window.CSS : { escape: (x) => String(x) };
  const doc = dom.window.document;
  const sent = [];
  const stop = autosave(doc, { delay: 20, trusted: () => true, send: async (d) => (sent.push(d), true) });
  const type = (id, value) => {
    doc.getElementById(id).value = value;
    doc.getElementById(id).dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  };
  const idle = () => new Promise((r) => setTimeout(r, 80));
  await idle();
  assert.equal(sent.length, 0, "an empty form has nothing to save");
  type("a", "Sam");
  type("b", "Because");
  await idle();
  assert.deepEqual(sent.at(-1), { answers: [{ question: "Name", answer: "Sam", ai: false }, { question: "Why us?", answer: "Because", ai: false }], emptied: [] });
  doc.getElementById("a").dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  await idle();
  assert.equal(sent.length, 1, "nothing changed");
  type("b", "");
  await idle();
  assert.deepEqual(sent.at(-1), { answers: [{ question: "Name", answer: "Sam", ai: false }], emptied: ["Why us?"] });
  type("a", "Samuel");
  dom.window.dispatchEvent(new dom.window.Event("pagehide"));
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(sent.at(-1).answers[0].answer, "Samuel", "leaving the page saves at once");
  stop();
  const count = sent.length;
  type("a", "Later");
  await idle();
  assert.equal(sent.length, count, "stopped");
});

test("autosave ignores typing a page makes up, and retries a send that failed", async () => {
  const dom = new JSDOM(`<!doctype html><body><label for="a">Name</label><input id="a" value="Sam"></body>`, { url: "https://jobs.example.test/apply", pretendToBeVisual: true });
  globalThis.CSS = dom.window.CSS && dom.window.CSS.escape ? dom.window.CSS : { escape: (x) => String(x) };
  const doc = dom.window.document;
  let ok = false;
  const sent = [];
  const stop = autosave(doc, { delay: 20, send: async (d) => (sent.push(d), ok) });
  await new Promise((r) => setTimeout(r, 80));
  const first = sent.length;
  doc.getElementById("a").dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(sent.length, first, "an untrusted event saves nothing");
  ok = true;
  const again = autosave(doc, { delay: 20, trusted: () => true, send: async (d) => (sent.push(d), ok) });
  await new Promise((r) => setTimeout(r, 80));
  assert.ok(sent.length > first, "tried again after a failure");
  stop();
  again();
});

test("autosave saves what was typed while an earlier save was still on its way", async () => {
  const dom = new JSDOM(`<!doctype html><body><label for="a">Name</label><input id="a"></body>`, { url: "https://jobs.example.test/apply", pretendToBeVisual: true });
  globalThis.CSS = dom.window.CSS && dom.window.CSS.escape ? dom.window.CSS : { escape: (x) => String(x) };
  const doc = dom.window.document;
  const sent = [];
  let arrive;
  const stop = autosave(doc, {
    delay: 20, trusted: () => true,
    send: (d) => {
      sent.push(d.answers[0].answer);
      return sent.length === 1 ? new Promise((r) => { arrive = () => r(true); }) : Promise.resolve(true);
    },
  });
  const type = (value) => {
    doc.getElementById("a").value = value;
    doc.getElementById("a").dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  };
  const idle = () => new Promise((r) => setTimeout(r, 80));
  type("Sam");
  await idle();
  type("Samuel");
  await idle();
  assert.deepEqual(sent, ["Sam"]);
  arrive();
  await idle();
  assert.deepEqual(sent, ["Sam", "Samuel"]);
  stop();
});

const ones = (values) => values.map((v) => `<input maxlength="1" value="${v}">`).join("");
const DIGITS = [..."482913"];
const CODE_BOXES = {
  ...Object.fromEntries(["Verification code", "Confirmation code", "Access code", "Activation code", "Security code", "6-digit code",
    "Enter the code", "Code", "Code *", "Email code", "Passcode", "One-time PIN"]
    .map((label) => [label, `<label for="c">${label}</label><input id="c" value="482913">`])),
  "a box only its name says is one": '<label for="c">From your inbox</label><input id="c" name="confirmationCode" value="482913">',
  "split boxes": `<div><p>Enter the code we emailed you</p><div>${ones(DIGITS)}</div></div>`,
  "split boxes, half typed": `<div><p>Enter the code we emailed you</p><div>${ones(["4", "8", "", "", "", ""])}</div></div>`,
  "split boxes with their own labels": `<fieldset><legend>Confirmation code</legend>${DIGITS.map((v, i) => `<input maxlength="1" aria-label="Digit ${i + 1}" value="${v}">`).join("")}</fieldset>`,
};
for (const [name, html] of Object.entries(CODE_BOXES)) {
  test(`an emailed code is never read: ${name}`, () => {
    const doc = page(`<form><fieldset><label for="n">Full name</label><input id="n" value="Sam"></fieldset><section>${html}</section></form>`);
    const { answers, asked } = read(doc);
    assert.deepEqual(answers, [{ question: "Full name", answer: "Sam", ai: false }]);
    assert.deepEqual([...asked], ["Full name"]);
  });
}

test("ordinary answers that mention a code are still read", () => {
  const labels = ["Code sample URL", "Code of conduct", "Referral code", "Postal code", "Source code link", "Which coding languages do you know?", "Middle initial"];
  const doc = page(`<form>${labels.map((l, i) => `<label for="i${i}">${l}</label><input id="i${i}" value="a">`).join("")}
    <label for="t">Tell us about your code</label><textarea id="t">a</textarea></form>`);
  assert.deepEqual(collect(doc).map((a) => a.question), [...labels, "Tell us about your code"]);
});

test("a code typed by the person is never saved as a draft or put back", async () => {
  const doc = page('<label for="n">Full name</label><input id="n" value="Sam"><label for="c">Confirmation code</label><input id="c">');
  const sent = [];
  const stop = autosave(doc, { delay: 10, trusted: () => true, send: async (d) => (sent.push(d), true) });
  doc.getElementById("c").value = "482913";
  doc.getElementById("c").dispatchEvent(new doc.defaultView.Event("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 60));
  stop();
  assert.equal(sent.length, 1);
  assert.doesNotMatch(JSON.stringify(sent), /482913|code/i);
  doc.getElementById("c").value = "";
  assert.equal(restore(doc, [{ question: "Confirmation code", answer: "482913" }], { fillAnswer, isBot: botCheck }), 0);
  assert.equal(doc.getElementById("c").value, "");
});

test("a box HireLoop put a code in is never read, renamed or not, even after code.js is injected again", () => {
  const { find, fill } = require("../src/content/code.js");
  const doc = page('<form><label for="c">Confirmation code</label><input id="c"></form>');
  const box = find(doc);
  assert.equal(fill(box, "482913", (el, v) => { el.value = v; }), true);
  doc.querySelector("label").textContent = "Thanks, checking";
  assert.deepEqual(collect(doc), []);
  const file = require.resolve("../src/content/code.js");
  const before = require.cache[file];
  delete require.cache[file];
  try {
    assert.deepEqual(collect(doc), []);
  } finally {
    require.cache[file] = before;
  }
});
