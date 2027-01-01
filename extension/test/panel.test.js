"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { load, sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAll } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");
const panel = require("../src/content/panel.js");

test("the action row sits right under the counts, above everything else, and there is no footer", () => {
  const doc = load("greenhouse-like.html").window.document;
  const shadow = panel.render(doc, { results: [], preview: true, job: {} });
  const order = Array.from(shadow.querySelector(".panel").children).map((e) => e.className.split(" ")[0]);
  assert.deepEqual(order.slice(0, 4), ["job", "stats", "act", "body"]);
  assert.equal(shadow.querySelector(".foot"), null);
  assert.equal(shadow.querySelectorAll(".act button.primary").length, 1);
  panel.remove(doc);
});

test("the one big button reads Filling… and is disabled while a fill runs, and there is no End review", () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  let set;
  const shadow = panel.render(doc, { results: [], onBusy: (fn) => { set = fn; } });
  const button = shadow.querySelector(".act button.primary");
  assert.equal(button.textContent, "Fill again");
  assert.equal(shadow.querySelector(".act").children[1].textContent, "Review every field. HireLoop submits only in Auto Apply, with Submit for Me on.");
  assert.doesNotMatch(shadow.textContent, /End review/);
  set(true);
  assert.equal(button.disabled, true);
  assert.equal(button.textContent, "Filling…");
  assert.equal(shadow.querySelector(".act [role=status]").textContent, "Filling…");
  set(false);
  assert.equal(button.disabled, false);
  assert.equal(button.textContent, "Fill again");
  panel.remove(doc);
});

test("the panel lists filled, needs-you and questions, and shows page text as text", async () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  doc.querySelector("label[for=phone]").innerHTML = '<img src=x onerror="window.pwned=1">Phone';
  const results = await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  const shadow = panel.render(doc, {
    results,
    job: { company: "Initech", title: "Backend Intern" },
    webUrl: "http://localhost:3000/profile",
  });
  const text = shadow.textContent;
  assert.match(text, /Filled \d+ · needs you \d+ · questions 1/);
  assert.match(text, /Why do you want to work at Initech\?/);
  assert.match(text, /HireLoop submits only in Auto Apply, with Submit for Me on/);
  assert.equal(shadow.querySelector("img"), null, "a label's markup is never rendered");
  assert.equal(dom.window.pwned, undefined);

  assert.equal(shadow.querySelector("textarea"), null);

  panel.remove(doc);
  assert.equal(doc.getElementById(panel.HOST_ID), null);
});

test("each answer to a question links to where it is changed in HireLoop", () => {
  const { EDIT_AT } = require("../src/content/profile.js");
  const doc = load("greenhouse-like.html").window.document;
  const row = (key, status) => ({ key, status, value: "No", d: { label: key, index: 0 } });
  const rows = [row("worked_here", "review"), row("gender", "needs"), row("workday_fill_skills", "unmatched"), row("first_name", "filled")];
  const links = (webUrl) => [...panel.render(doc, { results: rows, webUrl }).querySelectorAll("a.edit")].map((a) => a.href);
  assert.deepEqual(links("http://localhost:3000/profile").sort(), [
    "http://localhost:3000/profile#section-answers-every-site",
    "http://localhost:3000/profile#section-answers-workday",
    "http://localhost:3000/profile#section-self-identification",
  ]);
  assert.deepEqual(links(null), []);
  const { readFileSync } = require("node:fs");
  const { join } = require("node:path");
  const web = join(__dirname, "../../frontend/src");
  const page = readFileSync(join(web, "app/(seeker)/profile/application-answers.tsx"), "utf8");
  const sites = readFileSync(join(web, "lib/autofill-answers.ts"), "utf8");
  const slugs = [...page.matchAll(/<Group title="([^"]+)"/g), ...page.matchAll(/id="section-answers-([^"]+)"/g), ...sites.matchAll(/site: "([^"]+)"/g)].map((m) => m[1].toLowerCase().replaceAll(" ", "-"));
  for (const place of new Set(Object.values(EDIT_AT))) {
    const group = place.split("#section-answers-")[1];
    if (group) assert.ok(slugs.includes(group), place);
  }
  panel.remove(doc);
});

test("a second injection (the shortcut pressed again) redraws the panel it finds", async () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  const results = await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  const view = { results, job: { company: "Initech", title: "Backend Intern" }, onDraft: async () => ({}), onInsert: () => {} };
  panel.render(doc, view);
  // Each injection runs panel.js again: a fresh module that never drew this host.
  const path = require.resolve("../src/content/panel.js");
  delete require.cache[path];
  const again = require("../src/content/panel.js");
  const shadow = again.render(doc, { ...view, results: [] });
  assert.match(shadow.textContent, /No form fields found on this page/);
  assert.equal(doc.querySelectorAll(`#${panel.HOST_ID}`).length, 1);
  again.remove(doc);
  assert.equal(doc.getElementById(panel.HOST_ID), null);
});

test("a new review keeps the other form and routes field jumps by index", () => {
  const doc = load("greenhouse-like.html").window.document;
  const first = doc.createElement("div");
  const second = doc.createElement("div");
  doc.body.append(first, second);
  let shown;
  const shadow = panel.render(doc, {
    results: [{ d: { label: "Why here?", kind: "textarea", index: 3 }, status: "question" }],
    onShow: (index) => { shown = index; },
  }, first);
  panel.render(doc, { results: [] }, second);
  assert.equal(shadow.host.isConnected, true);
  shadow.querySelector(".label").click();
  assert.equal(shown, 3);
});

test("embedded form links are only real http(s) job-system addresses", () => {
  const { JSDOM } = require("jsdom");
  const dom = new JSDOM(`<body>
    <iframe src="https://job-boards.greenhouse.io/embed/job_app?for=initech"></iframe>
    <iframe src="javascript:alert(1)//greenhouse.io"></iframe>
    <iframe src="https://evil.example/?u=greenhouse.io"></iframe>
    <iframe src="https://greenhouse.io.evil.example/apply"></iframe>
    <iframe src="https://jobs.lever.co/acme/123/apply"></iframe>
  </body>`, { url: "https://careers.initech.example/" });
  const { embeddedForms } = require("../src/content/scan.js");
  assert.deepEqual(embeddedForms(dom.window.document), [
    "https://job-boards.greenhouse.io/embed/job_app?for=initech",
    "https://jobs.lever.co/acme/123/apply",
  ]);
});

test("an optional blank field with no name at all is not listed", () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  const results = [
    { d: { label: "", aria: "", placeholder: "", name: "", el: null }, key: null, status: "unmatched" },
    { d: { label: "Website", el: null }, key: null, status: "unmatched" },
  ];
  const shadow = panel.render(doc, { results });
  const text = shadow.textContent;
  assert.match(text, /Optional fields left blank \(1\)/);
  assert.match(text, /Website/);
  assert.doesNotMatch(text, /Unlabelled field/);
  panel.remove(doc);
});

test("an optional field that holds an answer is listed as answered, not as blank", () => {
  const doc = load("greenhouse-like.html").window.document;
  const text = panel.render(doc, { results: [{ d: { label: "Referred by", el: null, filled: true }, key: null, status: "unmatched" }] }).textContent;
  assert.match(text, /Already had a value \(left as is\) \(1\)Referred by/);
  assert.doesNotMatch(text, /left blank/);
  panel.remove(doc);
});

test("the panel shows no track box and no connections box, even when old hooks are passed", async () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  const results = await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  const shadow = panel.render(doc, {
    results,
    job: { company: "Initech", title: "Backend Intern" },
    onDraft: async () => ({}),
    onInsert: () => {},
    onTrack: async () => "",
    onConnections: async () => ({}),
    onConnectionNote: async () => ({}),
    onConnectionSearch: async () => ({}),
  });
  assert.doesNotMatch(shadow.textContent, /Track this application|Possible connections/);
  assert.equal(shadow.querySelector(".people, .track"), null);
  panel.remove(doc);
});

test("an embedded form that loads after the page is noticed, other frames are not", async () => {
  const { JSDOM } = require("jsdom");
  const { watchEmbedded } = require("../src/content/scan.js");
  const dom = new JSDOM("<body></body>");
  const doc = dom.window.document;
  let seen = 0;
  const stop = watchEmbedded(doc, () => (seen += 1));
  const add = (src) => {
    const frame = doc.createElement("iframe");
    frame.setAttribute("src", src);
    doc.body.append(frame);
    return frame;
  };
  const late = add("https://job-boards.greenhouse.io/embed/job_app?for=acme&token=1");
  const ad = add("https://ads.example.test/");
  await new Promise((r) => setTimeout(r, 0));
  ad.dispatchEvent(new dom.window.Event("load"));
  assert.equal(seen, 0);
  late.dispatchEvent(new dom.window.Event("load"));
  assert.equal(seen, 1);
  stop();
  late.dispatchEvent(new dom.window.Event("load"));
  assert.equal(seen, 1);
});

test("a filled password shows dots until Show is pressed, and Hide puts them back", async () => {
  const doc = new JSDOM("<!doctype html><body></body>").window.document;
  const asked = [];
  const shadow = panel.render(doc, {
    results: [], job: {},
    account: { mode: "signup", created: true, login: "sam@example.com", site: "acme.example", results: [
      { d: { label: "Password", index: 4 }, key: "account_password", status: "filled", value: "••••••••" },
    ] },
    onPassword: async (index) => { asked.push(index); return "made-Up-9"; },
  });
  const value = shadow.querySelector(".password");
  const toggle = shadow.querySelector(".reveal");
  assert.equal(value.textContent, "••••••••");
  assert.deepEqual(asked, []);
  toggle.click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(value.textContent, "made-Up-9");
  assert.deepEqual(asked, [4]);
  toggle.click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(value.textContent, "••••••••");
  assert.deepEqual(asked, [4]);
});

test("an account form says whether HireLoop ticked the terms box", () => {
  for (const [ticked, mode] of [[true, "signup"], [false, "signup"], [true, "signin"]]) {
    const { window } = new JSDOM("<!doctype html><body></body>");
    const text = panel.render(window.document, {
      results: [], job: {},
      account: { mode, ticked, created: true, count: 1, login: "sam@example.com", site: "acme.example", results: [] },
    }).textContent;
    assert.equal(/HireLoop ticked the terms box: untick it if you don't agree/.test(text), ticked, `${mode} ${ticked}`);
    assert.equal(/Tick the terms box yourself/.test(text), !ticked && mode === "signup", `${mode} ${ticked}`);
  }
});

test("the panel says whether HireLoop pressed Create Account, why not, and what the site said", () => {
  const text = (account) => {
    const { window } = new JSDOM("<!doctype html><body></body>");
    return panel.render(window.document, { results: [], job: {}, account: { mode: "signup", created: true, login: "sam@example.com", site: "acme.example", results: [], ...account } }).textContent;
  };
  const pressed = text({ pressed: true, ticked: true });
  assert.match(pressed, /HireLoop pressed Create Account for you/);
  assert.match(pressed, /emails you a link, open it yourself\. If it emails you a code, enter it yourself unless HireLoop fills it from Gmail/);
  assert.match(pressed, /HireLoop ticked the terms box/);
  assert.doesNotMatch(pressed, /press the site's Create Account button/);
  const left = text({ notPressed: "this page has a CAPTCHA or bot check" });
  assert.match(left, /didn't press Create Account: this page has a CAPTCHA/);
  assert.match(left, /press the site's Create Account button/);
  assert.match(left, /emails you a code, enter it yourself unless HireLoop fills it from Gmail/);
  assert.match(text({ pressed: true, said: "An account already exists." }), /The site says: An account already exists\./);
});
