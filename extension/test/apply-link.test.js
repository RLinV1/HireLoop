"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const scan = require("../src/content/scan.js");
const applyLink = require("../src/content/apply-link.js");

const URL_HERE = "https://acme.bamboohr.com/careers/1";

function page(body, { title = "Backend Intern at Acme", url = URL_HERE } = {}) {
  const dom = new JSDOM(`<title>${title}</title><body>${body}</body>`, { url, pretendToBeVisual: true });
  globalThis.CSS = dom.window.CSS || { escape: (s) => s };
  return dom.window.document;
}

const look = (body, options) => {
  const doc = page(body, options);
  return applyLink.look(doc, scan.scan(doc), scan.visible);
};

test("one Apply link is the way to the form, its address resolved against the page", () => {
  for (const label of ["Apply", "Apply now", "Apply Now »", "Apply for this job", "Apply for This Position", "I'm interested", "I’m Interested", "Apply online"]) {
    assert.deepEqual(look(`<a href="/careers/1/apply">${label}</a>`), { link: "https://acme.bamboohr.com/careers/1/apply", press: true, botCheck: false }, label);
  }
});

test("the same destination twice is one link, two destinations are none", () => {
  assert.equal(look(`<a href="/apply/1">Apply</a><a href="/apply/1#top">Apply now</a>`).link, "https://acme.bamboohr.com/apply/1");
  assert.deepEqual(look(`<a href="/apply/1">Apply</a><a href="/apply/2">Apply</a>`), { link: null, press: true, botCheck: false });
});

test("only a plain https link is followed: a button, a script link or an in-page anchor is the applicant's to press", () => {
  for (const body of [
    `<button>Apply for this job</button>`,
    `<a href="#">Apply</a>`,
    `<a href="#application">Apply</a>`,
    `<a href="javascript:openApply()">Apply</a>`,
    `<a href="http://acme.bamboohr.com/apply">Apply</a>`,
    `<a role="button">Apply now</a>`,
  ]) {
    assert.deepEqual(look(body), { link: null, press: true, botCheck: false }, body);
  }
});

test("Apply with another site, a filter's Apply, a sign-in link, mail and hidden controls don't count", () => {
  for (const body of [
    `<a href="/a">Apply with LinkedIn</a><a href="/b">Apply with Indeed</a><a href="/c">Apply with Google</a>`,
    `<form><select></select><button>Apply</button></form>`,
    `<div class="search-filters"><a href="/jobs?x=1">Apply</a></div>`,
    `<a href="/login">Sign in to apply</a>`,
    `<a href="mailto:jobs@acme.test">Apply</a>`,
    `<a href="/apply" style="display:none">Apply</a>`,
    `<a href="/jobs">Apply filters</a>`,
  ]) {
    assert.equal(look(body).press, false, body);
    assert.equal(look(body).link, null, body);
  }
});

test("a page with an application form says nothing about links", () => {
  for (const field of [
    `<label>First Name <input></label>`,
    `<label>Name <input></label>`,
    `<input type="file">`,
    `<input autocomplete="given-name">`,
    `<input type="password">`,
  ]) {
    assert.equal(look(`${field}<a href="/apply">Apply</a>`), null, field);
  }
});

test("a job alert's email box is not an application form", () => {
  assert.ok(look(`<label>Email <input type="email"></label><a href="/apply">Apply now</a>`).link);
});

test("a check that the applicant is a person is told apart, and its page is never followed", () => {
  assert.equal(look(`<p>Verify you are human by completing the action below.</p>`).botCheck, true);
  assert.equal(look(``, { title: "Just a moment..." }).botCheck, true);
  assert.equal(look(`<iframe src="https://challenges.cloudflare.com/x"></iframe>`).botCheck, true);
  assert.equal(look(`<p>We build tools to verify you are human.</p><a href="/apply">Apply</a>`).botCheck, false);
});

test("watch calls once when a form appears after a redraw, and not before", async () => {
  const doc = page(`<div id="root"><button>Apply</button></div>`);
  let calls = 0;
  const stop = applyLink.watch(doc, () => applyLink.isForm(scan.scan(doc)), () => calls++, { delay: 10 });
  const root = doc.getElementById("root");
  root.appendChild(doc.createElement("p"));
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(calls, 0);
  root.innerHTML = `<label>First Name <input></label>`;
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(calls, 1);
  root.appendChild(doc.createElement("p"));
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(calls, 1);
  stop();
});

test("watch waits while a fill is still running", async () => {
  const doc = page(``);
  let busy = true;
  let calls = 0;
  const stop = applyLink.watch(doc, () => applyLink.isForm(scan.scan(doc)), () => calls++, { delay: 10, busy: () => busy });
  doc.body.innerHTML = `<input type="file">`;
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(calls, 0);
  busy = false;
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(calls, 1);
  stop();
});
