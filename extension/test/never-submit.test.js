"use strict";

// A real person presses Create Account, Next and the like, and Submit
// unless Auto Apply's Submit for me presses it for a queued job. Every other
// click goes through safeClick, which refuses a control that sends or moves
// a form on, and cancels any submission its click starts anyway. Submit for
// me's one press is pressSubmit in src/content/submit.js, which checks the
// page first (one final Submit, no bot check, account form or steps).
// Nothing in src/ submits a form any other way.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const { isSubmitControl, safeClick, fillAll } = require("../src/content/fill.js");
const { scan } = require("../src/content/scan.js");
const { buildFacts } = require("../src/content/profile.js");
const { sampleData } = require("./helpers.js");

const root = path.resolve(__dirname, "..");
function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}
const sources = files(path.join(root, "src")).filter((f) => f.endsWith(".js"));

test("src/ never submits a form, and clicks only in safeClick and the checked presses", () => {
  let clicks = 0;
  let saves = 0;
  let presses = 0;
  for (const file of sources) {
    let code = fs.readFileSync(file, "utf8");
    const rel = path.relative(root, file);
    if (rel === path.join("src", "content", "workday.js")) {
      // The one Enter key: into a Workday prompt's search box (which runs its
      // search), refused for any box inside a form or that isn't a prompt.
      const start = code.indexOf("function searchEnter");
      const body = code.slice(start, code.indexOf("function closePrompt"));
      assert.match(body, /if \(!input \|\| input\.tagName !== "INPUT" \|\| input\.form \|\| input\.closest\("form"\) \|\| !isPrompt\(input\)\) return false;/);
      code = code.slice(0, start) + code.slice(start + body.length);
    }
    if (rel === path.join("src", "content", "smartrecruiters.js")) {
      const start = code.indexOf("function dateEnter");
      const body = code.slice(start, code.indexOf("async function setDate"));
      assert.match(body, /input\.tagName !== "INPUT" \|\| input\.form \|\| !above\(input, \(n\) => n\.tagName === "SPL-DATE-FIELD"\) \|\| !inPanel\(input\)\) return false;/);
      code = code.slice(0, start) + code.slice(start + body.length);
      assert.deepEqual([...code.matchAll(/\bpress\(one\(doc, ([\w.]+)\)\)/g)].map((m) => m[1]), ["section.add", "section.save"], "only an entry's own Add and Save");
      assert.equal((code.match(/\bpress\(/g) || []).length, 2);
      assert.deepEqual([...code.matchAll(/save: "([^"]+)"/g)].map((m) => m[1]), ["experience-save", "education-save"]);
    }
    assert.doesNotMatch(code, /\.submit\s*\(|requestSubmit|new\s+\w*Event\(\s*["']submit|KeyboardEvent[^\n]*Enter/, rel);
    const found = (code.match(/\.click\s*\(/g) || []).length;
    if (rel === path.join("src", "popup", "sidebar.js")) saves += found;
    else if (rel === path.join("src", "content", "submit.js")) presses += found;
    else clicks += found;
  }
  assert.equal(clicks, 1);
  assert.equal(presses, 5, "one press each in pressSubmit, pressNext, pressSignIn, pressCreateAccount and pressVerify");
  const own = fs.readFileSync(path.join(root, "src/content/submit.js"), "utf8");
  const press = own.slice(own.indexOf("function pressSubmit"), own.indexOf("return { termsBox"));
  assert.match(press, /if \(!canSubmit\(doc, handsOff\)\) return false;\s*const el = finalSubmit\(doc\);[\s\S]*el\.click\(\)/);
  const onward = own.slice(own.indexOf("function pressNext"), own.indexOf("const CREATE ="));
  assert.match(onward, /if \(!canContinue\(doc\)\) return false;[\s\S]*nextButton\(doc\)\.click\(\)/);
  const create = own.slice(own.indexOf("function pressCreateAccount"), own.indexOf("return { termsBox"));
  assert.match(create, /if \(createBlocked\(doc, found, saved, results\)\) return false;\s*const el = createButton\(found\.scope\);[\s\S]*\.click\(\)/);
  assert.equal((create.match(/\.click\s*\(/g) || []).length, 1);
  const signIn = own.slice(own.indexOf("function pressSignIn"), own.indexOf("function pressCreateAccount"));
  assert.match(signIn, /if \(signInBlocked\(doc, found, saved\)\) return false;\s*const el = signInButton\(found\.scope\);[\s\S]*\.click\(\)/);
  assert.equal((signIn.match(/\.click\s*\(/g) || []).length, 1);
  const verify = own.slice(own.indexOf("function pressVerify"), own.indexOf("function pressSignIn"));
  assert.match(verify, /pressVerify\(doc, box\) \{\s*if \(verifyBlocked\(doc, box\)\) return false;[\s\S]*\.click\(\)/);
  assert.equal((verify.match(/\.click\s*\(/g) || []).length, 1);
  const main = fs.readFileSync(path.join(root, "src/content/main.js"), "utf8");
  assert.equal((main.match(/pressSignIn\(/g) || []).length, 1);
  assert.equal((main.match(/pressCreateAccount\(/g) || []).length, 1);
  const watch = fs.readFileSync(path.join(root, "src/content/code-watch.js"), "utf8");
  assert.equal(sources.reduce((n, f) => n + (fs.readFileSync(f, "utf8").match(/submit\.pressVerify\(/g) || []).length, 0), 1, "Verify is pressed only from the code watch");
  assert.match(watch, /if \(submit\.verifyBlocked\(document, box\)\) return false;\s*const reply = await ask\(\{ type: "codePress", pins: code\.isPins\(box\) \}\);\s*if \(!live\(\) \|\| !reply\.ok \|\| reply\.data !== ""[^;]*\) return false;\s*return submit\.pressVerify\(document, box\);/);
  assert.equal((watch.match(/codePress/g) || []).length, 1, "every Verify press asks the background first");
  assert.match(main, /data\.auto_apply && data\.auto_apply\.create_account_for_me && !ctl\.stopped/);
  assert.match(main, /const fresh = [^;]*ask\(\{ type: "bundle", fresh: true \}\)[^;]*;/, "the settings are read from the server for each form");
  assert.match(main, /const choice = \(fresh && fresh\.ok && fresh\.data && fresh\.data\.auto_apply\) \|\| \{\};/);
  assert.match(main, /const maySubmit = choice\.submit_for_me === true && !account && !ctl\.stopped;/);
  assert.match(main, /handsOff = maySubmit && choice\.submit_for_me === true && choice\.submit_without_review === true;/, "off unless the server says the person turned it on");
  assert.match(main, /submitFor = maySubmit && \(handsOff \|\| !workday\);/);
  assert.equal((main.match(/pressNext\(/g) || []).length, 1);
  assert.match(main, /const email = !workday && ns\.submit\.emailStep\(document\);\s*if \(!handsOff \|\| !\(workday \|\| email\) \|\| state !== "ready"[^;]*!complete\(counts\)[^;]*\) return false;[\s\S]{0,250}pressNext\(document\)/, "only in a Ready queue tab, with nothing left on the step");
  assert.match(main, /counts\.submit = submitFor && [^;]*!unread\(results\) && [^;]*canSubmit\(document, handsOff\);/);
  assert.match(main, /if \(!submitFor [^;]*unread\(ns\.results\)\) return false;/, "an answer HireLoop AI wrote is submitted only with Submit Without Review");
  assert.match(main, /const unread = \(results\) => \(handsOff \? ns\.questionButton\.holdsGaps\(results\) \|\| odd\(results\) : ns\.questionButton\.holdsWritten\(results\)\);/);
  assert.match(main, /const submits = counts\.submit && \(await queued\) === "ready";\s*if \([^)]*&& !submits\) ns\.questionButton\.answerAll\(\);/, "a form about to be submitted gets no new answers");
  assert.match(main, /pressSubmit\(/);
  assert.equal((main.match(/pressSubmit\(/g) || []).length, 1, "pressed only from the queue's ask");
  assert.equal(saves, 1, "the side panel's resume download link is the one other click, and it never touches a page");
  const fill = fs.readFileSync(path.join(root, "src/content/fill.js"), "utf8");
  const body = fill.slice(fill.indexOf("function safeClick"), fill.indexOf("function pointerClick"));
  assert.match(body, /if \(isSubmitControl\(el\)\) return false;[\s\S]*el\.click\(\)/);
});

function page(html) {
  return new JSDOM(`<!doctype html><body>${html}</body>`, { url: "https://jobs.example.test/apply" }).window.document;
}

test("isSubmitControl knows the buttons that send or move a form on", () => {
  const doc = page(`<form>
    <input id="s" type="submit" value="Go"><input id="img" type="image" alt="Go">
    <button id="plain">Pick one</button>
    <button id="typed" type="button">Submit application</button>
    <button id="create" type="button" data-automation-id="createAccountSubmitButton">OK</button>
    <div id="next" role="button">Save and Continue</div>
    <a id="apply" href="#">Apply now</a>
    <button id="yes" type="button">Yes</button>
    <button id="list" type="button" aria-haspopup="listbox">Select One</button>
    <label id="lab" for="s">Go</label><input id="box" type="checkbox"><label id="boxlab" for="box">I agree</label>
  </form><button id="outside">Pick</button>`);
  const is = (id) => isSubmitControl(doc.getElementById(id));
  for (const id of ["s", "img", "plain", "typed", "create", "next", "apply", "lab"]) assert.equal(is(id), true, id);
  for (const id of ["yes", "list", "box", "boxlab", "outside"]) assert.equal(is(id), false, id);
});

test("safeClick refuses a submit control and cancels a submit the page starts", () => {
  const doc = page(`<form id="f"><input id="box" type="checkbox"><button id="go">Submit</button></form>`);
  const sent = [];
  doc.getElementById("f").addEventListener("submit", () => sent.push("submit"));
  // The page's own script tries to send the form when the box is ticked.
  doc.getElementById("box").addEventListener("click", () => doc.getElementById("f").requestSubmit());
  assert.equal(safeClick(doc.getElementById("go")), false);
  assert.equal(safeClick(doc.getElementById("box")), true);
  assert.equal(doc.getElementById("box").checked, true);
  assert.deepEqual(sent, []);
});

test("a dropdown opened by a typeless button inside a form is left for the person", async () => {
  const doc = page(`<form id="f">
    <label id="deg-label">Degree</label>
    <button id="deg" aria-haspopup="listbox" aria-labelledby="deg-label">Select One</button>
  </form>`);
  let sent = 0;
  doc.getElementById("f").addEventListener("submit", (e) => { sent++; e.preventDefault(); });
  const results = await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  const deg = results.find((r) => r.d.el.id === "deg");
  assert.ok(deg, "the dropdown is found");
  assert.equal(deg.status, "needs");
  assert.equal(sent, 0);
});

test("the question buttons are scanned by the never-submit check and only ever press as buttons", () => {
  const rel = path.join("src", "content", "question-button.js");
  assert.ok(sources.some((f) => path.relative(root, f) === rel));
  const code = fs.readFileSync(path.join(root, rel), "utf8");
  assert.match(code, /q\.btn\.type = "button"/);
  assert.match(code, /hooks\.trusted \|\| \(\(ev\) => ev\.isTrusted\)/);
  assert.doesNotMatch(code, /\.click\s*\(|\.submit\s*\(|requestSubmit|innerHTML|insertAdjacent|\.before\(|\.after\(/);
  const bg = fs.readFileSync(path.join(root, "src", "background.js"), "utf8");
  assert.match(bg, /"src\/content\/question-button\.js"/);
});
