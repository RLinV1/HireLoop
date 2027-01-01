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
  for (const label of ["Apply", "Apply now", "Apply Now »", "Apply for this job", "Apply for This Position", "Apply online"]) {
    assert.deepEqual(look(`<a href="/careers/1/apply">${label}</a>`), { link: "https://acme.bamboohr.com/careers/1/apply", press: true, botCheck: false }, label);
  }
});

test("the same destination twice is one link, two destinations are none", () => {
  assert.equal(look(`<a href="/apply/1">Apply</a><a href="/apply/1#top">Apply now</a>`).link, "https://acme.bamboohr.com/apply/1");
  assert.deepEqual(look(`<a href="/apply/1">Apply</a><a href="/apply/2">Apply</a>`), { link: null, press: true, botCheck: false });
});

test("a link that may send the application by itself is the applicant's to press", () => {
  for (const label of ["I'm interested", "I’m Interested", "Start your application"]) {
    assert.deepEqual(look(`<a href="/careers/1/apply">${label}</a>`), { link: null, press: true, botCheck: false }, label);
  }
  assert.equal(look(`<a href="/careers/1/apply" aria-label="Apply"><svg></svg></a>`).link, null);
  assert.equal(look(`<a href="/apply">Apply</a><a href="/apply">I'm interested</a>`).link, null);
});

test("SmartRecruiters' I'm interested link opens its form, which sends nothing", () => {
  const url = "https://jobs.smartrecruiters.com/Acme/3743990017675501";
  const form = "https://jobs.smartrecruiters.com/oneclick-ui/company/Acme/publication/98e7027b-c29b-44c6-9c14-831dac4b6bb1?dcr_ci=Acme";
  const interested = (href) => `<a href="${href}">I'm interested</a>`;
  const share = `<input type="text" aria-label="Copy the link and open WeChat to share.">`;
  assert.deepEqual(look(interested(form) + interested(form) + share, { url }), { link: form, press: true, botCheck: false });
  for (const other of ["https://jobs.smartrecruiters.com/Acme/3743990017675501/apply", form.replace("jobs.smartrecruiters.com", "evil.example"), form.replace("https:", "http:")]) {
    assert.equal(look(interested(other), { url }).link, null, other);
  }
  assert.equal(look(interested(form) + `<a href="${form}2">I'm interested</a>`, { url }).link, null);
  assert.equal(look(`<button>I'm interested</button>`, { url }).link, null);
  assert.equal(look(interested(form), { url: "https://careers.acme.com/jobs/1" }).link, null);
});

test("a link to a file is never followed", () => {
  for (const a of [`<a download href="/careers/1/apply">Apply</a>`, `<a href="/form.pdf">Apply</a>`, `<a href="/form.DOCX?v=2">Apply</a>`, `<a href="/form.doc">Apply</a>`]) {
    assert.deepEqual(look(a), { link: null, press: true, botCheck: false }, a);
  }
  assert.ok(look(`<a href="/docs.pdf/apply">Apply</a>`).link);
});

test("a link is followed only when every Apply control goes to its address", () => {
  assert.deepEqual(
    look(`<h1>Intern</h1><button>Apply for this job</button><div>Similar jobs: Sales Rep <a href="/jobs/2">Apply</a></div>`),
    { link: null, press: true, botCheck: false },
  );
  assert.equal(look(`<a href="/apply/1">Apply</a><a href="#top">Apply now</a>`).link, null);
});

test("Apply links in the site's own nav, header and footer are not the posting's", () => {
  for (const tag of ["nav", "header", "footer", 'div role="navigation"', 'div role="banner"', 'div role="contentinfo"']) {
    const end = tag.split(" ")[0];
    const body = `<${tag}><a href="https://www.acme.com/credit-card/apply">Apply now</a></${end}>`;
    assert.deepEqual(look(body), { link: null, press: false, botCheck: false }, tag);
    assert.deepEqual(look(`${body}<button>Apply for this job</button>`), { link: null, press: true, botCheck: false }, tag);
    assert.equal(look(`${body}<a href="/apply">Apply</a>`).link, "https://acme.bamboohr.com/apply", tag);
  }
});

test("an Apply control of a form with text boxes is that form's Submit, in any language", () => {
  for (const body of [
    `<form><label>Your name <input name="applicant"></label><label>Email <input type="email"></label><button type="submit">Apply now</button></form>`,
    `<form><label>Ihr Vorname <input name="x"></label><input type="submit" value="Apply"></form>`,
    `<form><label>Pourquoi nous ? <textarea></textarea></label><button>Apply</button></form>`,
    `<form><input><a href="/apply">Apply</a></form>`,
  ]) {
    assert.deepEqual(look(body), { link: null, press: false, botCheck: false }, body);
  }
  assert.ok(look(`<form><input type="hidden" name="t"><a href="/apply">Apply</a></form>`).link);
  assert.ok(look(`<form><input type="text" style="display:none"><a href="/apply">Apply</a></form>`).link);
});

test("a title that only sounds like a check doesn't hold back a page with an Apply control", () => {
  for (const title of ["Airport Security Checkpoint Officer - Acme", "Human Verification Engineer", "Security Check Specialist"]) {
    assert.deepEqual(look(`<a href="/apply">Apply now</a>`, { title }), { link: "https://acme.bamboohr.com/apply", press: true, botCheck: false }, title);
  }
  assert.equal(look(`<p>About the job</p>`, { title: "Airport Security Checkpoint Officer" }).botCheck, false);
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

test("watch ends by itself, and a style change alone does not wake it", async () => {
  const doc = page(`<div id="root"></div>`);
  let looks = 0;
  applyLink.watch(doc, () => (looks++, false), () => {}, { delay: 10, life: 80 });
  await new Promise((r) => setTimeout(r, 30));
  const first = looks;
  doc.getElementById("root").setAttribute("style", "color: red");
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(looks, first);
  await new Promise((r) => setTimeout(r, 60));
  doc.getElementById("root").appendChild(doc.createElement("p"));
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(looks, first);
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

test("a header or footer of the job itself is not the site's", () => {
  for (const wrap of ["main", "article", "section", "div role='main'"]) {
    const end = wrap.split(" ")[0];
    for (const part of ["header", "footer"]) {
      const real = `<${wrap}><${part}><a href="/jobs/1/apply">Apply now</a></${part}></${end}>`;
      assert.equal(look(real).link, "https://acme.bamboohr.com/jobs/1/apply", `${wrap} ${part}`);
      assert.equal(look(`${real}<div>Similar: <a href="/jobs/2">Apply</a></div>`).link, null, `${wrap} ${part}`);
      assert.equal(look(`<${wrap}><${part}><button>Apply now</button></${part}></${end}>`).press, true, `${wrap} ${part}`);
    }
  }
});

test("a button that submits typed boxes is never the way to the form, with or without a form around it", () => {
  const similar = `<p><a href="/jobs/2">Apply</a></p>`;
  for (const body of [
    `<form id="f"><label>Vorname<input></label></form><button form="f" type="submit">Apply now</button>`,
    `<form id="f"><label>Email<input type="email"></label></form><button form="f">Apply now</button>`,
    `<div><label>Email<input type="email"></label><label>Phone<input type="tel"></label><div><button>Apply now</button></div></div>`,
    `<div><label>Vorname<input></label><input type="button" value="Apply"></div>`,
    `<div><textarea></textarea><a href="#" role="button">Apply</a></div>`,
  ]) {
    assert.deepEqual(look(body), { link: null, press: false, botCheck: false }, body);
    assert.equal(look(body + similar).link, null, body);
  }
});

test("a link to copy, a search box or a box elsewhere doesn't hide the Apply button", () => {
  for (const body of [
    `<div><button>Apply for this job</button><label>Link to this job <input type="text" readonly value="x"></label></div>`,
    `<div><input type="search"><button>Apply</button></div>`,
    `<div><button>Apply</button></div><div><label>Newsletter <input type="email"></label></div>`,
    `<input type="text"><div><button>Apply</button></div>`,
  ]) {
    assert.equal(look(body).press, true, body);
  }
});

test("a one-click or easy apply is never asked for, and nothing is followed past it", () => {
  for (const label of ["1-Click Apply", "Easy Apply", "Quick Apply"]) {
    assert.deepEqual(look(`<button>${label}</button>`), { link: null, press: false, botCheck: false }, label);
    assert.equal(look(`<button>${label}</button><a href="/apply">Apply</a>`).link, null, label);
  }
});

test("a link that sends by another method is not followed", () => {
  assert.equal(look(`<a href="/jobs/1/apply" data-method="post">Apply</a>`).link, null);
});

test("nothing is followed while another Apply control on the page leads elsewhere", () => {
  const similar = `<div>Similar: <a href="/jobs/2">Apply</a></div>`;
  for (const body of [
    `<main><button>Apply for Software Intern</button></main>`,
    `<main><a href="/jobs/1/apply">Apply here</a></main>`,
    `<form><label>Vorname<input></label><label>Land<select><option>DE</option></select></label><button>Apply now</button></form>`,
    `<a href="mailto:jobs@acme.com">Apply by email</a>`,
  ]) {
    assert.equal(look(body + similar).link, null, body);
  }
  for (const body of [
    `<a href="/in">Apply with LinkedIn</a>`,
    `<button>Apply via Indeed</button>`,
    `<button>Apply filters</button>`,
    `<nav><a href="/students">Apply to our program</a></nav>`,
    `<a href="/jobs/1/apply">Apply here</a>`,
  ]) {
    assert.equal(look(`${body}<a href="/jobs/1/apply">Apply</a>`).link, "https://acme.bamboohr.com/jobs/1/apply", body);
  }
  assert.equal(look(`<form><label>Vorname<input></label><select></select><button>Apply now</button></form>${similar}`).press, false);
});

test("a link to a document or an archive is not followed", () => {
  for (const file of ["form.rtf", "form.odt", "pack.ZIP"]) assert.equal(look(`<a href="/${file}">Apply</a>`).link, null, file);
});

test("a box in another section doesn't hide the Apply button", () => {
  for (const wrap of ["section", "main", "dialog open"]) {
    const end = wrap.split(" ")[0];
    assert.equal(look(`<div id="root"><${wrap}><div><button>Apply now</button></div></${end}><div><label>Newsletter<input type="email"></label></div></div>`).press, true, wrap);
  }
});

test("only Apply with a named service is another way in", () => {
  const link = `<a href="/jobs/2">Apply</a>`;
  for (const label of ["Apply with resume", "Apply using your profile", "Apply via email"]) {
    assert.equal(look(`<main><button>${label}</button></main>${link}`).link, null, label);
  }
  for (const label of ["Apply with LinkedIn", "Apply via Indeed", "Apply using ZipRecruiter", "Apply with SEEK", "Apply filters"]) {
    assert.equal(look(`<button>${label}</button><a href="/jobs/1/apply">Apply</a>`).link, "https://acme.bamboohr.com/jobs/1/apply", label);
  }
});

test("a careers page's own small form is left alone when the application is embedded from a hiring system", () => {
  const contact = [{ kind: "text", label: "First Name" }, { kind: "radio", label: "Option One" }];
  const embedded = ["https://boards.greenhouse.io/embed/job_app?for=initech"];
  assert.equal(applyLink.ownForm(contact, embedded), false);
  assert.equal(applyLink.ownForm(contact, []), true);
  assert.equal(applyLink.ownForm([...contact, { kind: "file", label: "Resume" }], embedded), true);
});

test("a hiring system's hidden frame is not an embedded application", () => {
  const { embeddedForms } = require("../src/content/scan.js");
  const doc = new (require("jsdom").JSDOM)('<iframe src="https://boards.greenhouse.io/track" style="display:none"></iframe><iframe src="https://boards.greenhouse.io/embed/job_app?for=initech"></iframe>').window.document;
  assert.deepEqual(embeddedForms(doc, true), ["https://boards.greenhouse.io/embed/job_app?for=initech"]);
  assert.equal(embeddedForms(doc).length, 2);
});
