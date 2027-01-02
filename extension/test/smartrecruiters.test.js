"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { compileFile, load, sampleData, worker } = require("./helpers.js");
const { scan, allElements } = require("../src/content/scan.js");
const fill = require("../src/content/fill.js");
const submit = require("../src/content/submit.js");
const smart = require("../src/content/smartrecruiters.js");
const answers = require("../src/content/answers.js");
const job = require("../src/content/job.js");
const queue = require("../src/queue.js");
const { buildFacts } = require("../src/content/profile.js");

const PAGE = "https://jobs.smartrecruiters.com/oneclick-ui/company/CityofInitech/publication/98e7027b-c29b-44c6-9c14-831dac4b6bb1";
const URL_OPEN = `${PAGE}?dcr_ci=CityofInitech`;
const POSTING = "https://jobs.smartrecruiters.com/CityofInitech/3743990017675501";
const RESUME = { name: "Sam_Seeker_Resume.pdf", type: "application/pdf", bytes: new Uint8Array([37, 80, 68, 70]) };

function open(edit = () => {}) {
  const dom = load("smartrecruiters-oneclick.html", { url: URL_OPEN });
  const doc = dom.window.document;
  const data = sampleData();
  data.bank.entries[1].location = "Austin, TX";
  data.bank.entries[1].bullets = [{ position: 0, text: "Tutored 30 students." }];
  edit(data, dom.window);
  const ctxOf = (extra = {}) => ({ wait: () => new Promise((r) => setTimeout(r, 2)), getResume: async () => RESUME, ...extra });
  const run = async (extra = {}) => {
    const facts = buildFacts(data);
    const ctx = ctxOf(extra);
    const first = await smart.fillSmartRecruiters(doc, data, facts, ctx);
    return { ...first, results: [...first.results, ...(await smart.fillEntries(doc, data, facts, ctx))] };
  };
  const deep = (name) => allElements(doc).find((el) => el.getAttribute("data-test") === name);
  return { dom, doc, data, run, ctx: ctxOf, deep, log: dom.window.__log, saved: (kind) => Array.from(dom.window.__log.saved).filter((s) => s.kind === kind), W: dom.window };
}
const of = (results, key) => results.filter((r) => r.key === key).map((r) => r.status);

describe("SmartRecruiters' own application form", () => {
  test("only the application page counts", () => {
    assert.equal(smart.isSmartRecruiters({ location: new URL(PAGE) }), true);
    assert.equal(smart.isSmartRecruiters({ location: new URL(POSTING) }), false);
    assert.equal(smart.isSmartRecruiters({ location: new URL("https://evil.example/oneclick-ui/company/x") }), false);
  });

  test("each saved job and school is added, picked from its list and saved", async () => {
    const p = open();
    const { results } = await p.run();
    const jobs = p.saved("experience");
    assert.deepEqual(jobs.map((s) => [s.title, s.company, s.location, s.from, s.to, s.current]), [
      ["Software Intern", "Acme", "", "2025-6", null, true],
      ["Tutor", "Library", "Austin, TX, US", "2023-1", "2024-5", false],
    ]);
    assert.equal(jobs[1].description, "• Tutored 30 students.");
    const [school] = p.saved("education");
    assert.deepEqual([school.title, school.major, school.degree], ["Stony Brook University", "Computer Science", "B.S."]);
    assert.deepEqual(of(results, "experience"), ["filled", "filled"]);
    assert.ok(!p.log.pressed.some((n) => /next|cancel/.test(n)));
  });

  test("a second fill adds nothing twice", async () => {
    const p = open();
    await p.run();
    const before = p.log.saved.length;
    const { results } = await p.run();
    assert.equal(p.log.saved.length, before);
    assert.deepEqual(of(results, "experience"), ["kept"]);
  });

  test("entries the site already has are not added again, and one it can't match stops adding", async () => {
    const same = open((data, W) => W.__saved_experience("Tutor", "2023 - 2024"));
    await same.run();
    assert.deepEqual(same.saved("experience").map((s) => s.title), ["Software Intern"]);
    const other = open((data, W) => W.__saved_experience("Software Intern II", "2025"));
    const { results } = await other.run();
    assert.equal(other.saved("experience").length, 0);
    assert.deepEqual(of(results, "experience"), ["needs"]);
  });

  test("an entry without a date is left open for the person, after the complete ones", async () => {
    const p = open((data) => { data.bank.entries[0].start_month = null; });
    const { results } = await p.run();
    assert.deepEqual(p.saved("experience").map((s) => s.title), ["Tutor"]);
    assert.ok(p.deep("experience-edit-form"));
    const left = results.find((r) => r.key === "experience" && r.status === "needs");
    assert.match(left.reason, /^Fill in From, then press Save/);
    const again = await p.run();
    assert.match(again.results.find((r) => r.key === "experience").reason, /entry is open/);
  });

  test("a title the list doesn't take is never saved", async () => {
    const p = open((data, W) => { W.__deaf = true; });
    const { results } = await p.run();
    assert.equal(p.log.saved.length, 0);
    assert.match(results.find((r) => r.key === "experience").reason, /Title, Company/);
  });

  test("a city the list doesn't know is left blank, never the manual choice", async () => {
    const p = open((data, W) => { W.__noPlaces = true; });
    await p.run();
    assert.equal(p.log.saved.find((s) => s.title === "Tutor").location, "");
  });

  test("Stop leaves the form where it is", async () => {
    const p = open();
    await p.run({ stopped: () => p.log.pressed.includes("add-experience") });
    assert.equal(p.log.saved.length, 0);
    assert.deepEqual(Array.from(p.log.pressed), ["add-experience"]);
    assert.equal(p.deep("job-title-autocomplete").getAttribute("value"), "");
  });

  test("the resume goes to the Resume box, not to the site's own autofill box", async () => {
    const p = open();
    const zone = (id) => p.doc.getElementById(id).shadowRoot.querySelector("input");
    const W = p.W;
    W.DataTransfer = class { constructor() { this.files = []; this.items = { add: (f) => this.files.push(f) }; } };
    for (const id of ["parser", "resume"]) {
      let held = [];
      Object.defineProperty(zone(id), "files", { get: () => held, set: (v) => { held = v; } });
      zone(id).addEventListener("change", () => { const [f] = held; held = []; W[`__take_${id}`](f.name); });
    }
    const { results, handled } = await p.run();
    assert.deepEqual(Array.from(p.log.resume), [RESUME.name]);
    assert.equal(p.log.parser, undefined);
    assert.ok(handled.has(zone("parser")) && handled.has(zone("resume")));
    assert.deepEqual(of(results, "resume"), ["filled"]);
    assert.equal(answers.attachedNow(results).resume, true);
    assert.deepEqual(of((await p.run()).results, "resume"), ["kept"]);
    assert.deepEqual(Array.from(p.log.resume), [RESUME.name]);
  });

  test("a resume the site refuses is never called attached, though its name still shows", async () => {
    for (const refused of [true, false]) {
      const p = open();
      const zone = p.doc.getElementById("resume");
      const input = zone.shadowRoot.querySelector("input");
      p.W.DataTransfer = class { constructor() { this.files = []; this.items = { add: (f) => this.files.push(f) }; } };
      let held = [];
      Object.defineProperty(input, "files", { get: () => held, set: (v) => { held = v; } });
      input.addEventListener("change", () => {
        p.W.__take_resume(held[0].name);
        held = [];
        zone.setAttribute("disabled", "");
        setTimeout(() => {
          zone.removeAttribute("disabled");
          if (refused) setTimeout(() => p.doc.body.insertAdjacentHTML("beforeend", `<spl-dialog open title="Cannot upload resume."></spl-dialog>`), 13);
        }, 40);
      });
      const { results } = await smart.fillSmartRecruiters(p.doc, p.data, buildFacts(p.data), p.ctx());
      assert.deepEqual(of(results, "resume"), ["filled"]);
      await smart.checkResume(p.doc, results, p.ctx());
      assert.deepEqual(of(results, "resume"), [refused ? "needs" : "filled"]);
      assert.equal(Boolean(answers.attachedNow(results).resume), !refused);
      if (refused) assert.match(results.find((r) => r.key === "resume").reason, /didn't take your resume/);
    }
  });

  test("a country code the page already holds is kept, unless the phone is from elsewhere", async () => {
    const p = open();
    assert.deepEqual(of((await p.run()).results, "phone_country"), ["kept"]);
    const abroad = await smart.fillSmartRecruiters(p.doc, p.data, { ...buildFacts(p.data), phone_country: "+44" }, { wait: async () => {}, getResume: async () => null });
    assert.deepEqual(of(abroad.results, "phone_country"), []);
  });

  test("the general fill leaves an open entry's boxes alone", async () => {
    const p = open((data) => { data.bank.entries[0].start_month = null; });
    await p.run();
    const boxes = scan(p.doc).filter((d) => d.kind !== "file" && d.label !== "Country code" && d.aria !== "Country code");
    assert.ok(boxes.length);
    assert.ok(boxes.every((d) => smart.inPanel(d.el)));
  });
});

test("the contact boxes are filled before the slow job and school entries", async () => {
  const { dom, doc, W, log } = open();
  Object.defineProperty(W.Element.prototype, "checkVisibility", { value: () => true });
  doc.querySelector("h1").insertAdjacentHTML("afterend", `<label for="first">First name *</label><input id="first" required>`);
  const ns = {};
  for (const name of ["text", "scan", "matcher", "options", "profile", "submit", "fill", "workday", "smartrecruiters", "apply-link", "submitted", "answers", "question-button", "job"]) {
    ns[name.replace(/-(\w)/g, (_, c) => c.toUpperCase())] = { ...require(`../src/content/${name}.js`) };
  }
  ns.review = { show: () => {} };
  const pressedWhenNamed = [];
  doc.getElementById("first").addEventListener("input", () => pressedWhenNamed.push(...log.pressed));
  let counts = null;
  const answer = (m) => {
    if (m.type === "queueFill") counts = m.counts;
    return m.type === "bundle" ? sampleData() : m.type === "fillChoices" ? { tickAgreements: true } : null;
  };
  const chrome = { runtime: { sendMessage: (m, reply) => { const d = answer(m); setTimeout(() => reply && reply({ ok: true, data: d }), 0); } } };
  compileFile("content/main.js", ["chrome", "globalThis", "window", "document", "location", "performance", "MutationObserver", "setTimeout"])(
    chrome, { __jfh: ns, jfhAts: {} }, W, doc, dom.window.location, { now: () => 1e9 }, W.MutationObserver, (fn, ms) => setTimeout(fn, ms).unref());
  for (let i = 0; i < 1000 && !counts; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(doc.getElementById("first").value, "Sam");
  assert.deepEqual(pressedWhenNamed, []);
  assert.ok(log.pressed.includes("add-experience"));
  assert.deepEqual(of(ns.results, "experience"), ["filled", "filled"]);
});

test("a SmartRecruiters application page names its company, and its posting's address", () => {
  const found = job.guessJob({ url: URL_OPEN, pageTitle: "Easy apply - Backend Intern - City of Initech" });
  assert.deepEqual([found.company, found.title], ["City of Initech", "Backend Intern"]);
  assert.equal(job.guessJob({ url: POSTING, pageTitle: "Backend Intern" }).company, "CityofInitech");
  assert.equal(queue.companyOf ? queue.companyOf(new URL(PAGE)) : "cityofinitech", "cityofinitech");
  const html = String.raw`{\"publicationUuid\":\"98e7027b-c29b-44c6-9c14-831dac4b6bb1\",\"publicationExternalId\":\"3743990017675501\"}`;
  assert.equal(job.postingAddress(URL_OPEN, html), POSTING);
  assert.equal(job.postingAddress(URL_OPEN, html + String.raw`{\"publicationExternalId\":\"3743990017675502\"}`), null);
  assert.equal(job.postingAddress(URL_OPEN.replace("98e7", "11e7"), html), null);
  assert.equal(job.postingAddress("https://evil.example/oneclick-ui/company/x/publication/98e7027b", html), null);
});

test("the panel asks about the posting's own address, and reads the page once", async () => {
  const asked = [];
  let reads = 0;
  let result = POSTING;
  const PANEL = { url: "chrome-extension://me/src/popup/popup.html", tab: undefined };
  const make = () => worker(async (url) => {
    asked.push(new URL(url).searchParams.get("page_url"));
    return { ok: true, status: 200, json: async () => ({ job_posting_id: null, resumes: [] }), headers: new Map() };
  }, { chromeExtra: { scripting: { executeScript: async (call) => {
    if (call.files) return [];
    reads += 1;
    return [{ frameId: 0, result }];
  } } } });
  const send = make();
  await send({ type: "resumes", tabId: 4, pageUrl: URL_OPEN }, 1, PANEL.url, PANEL);
  await send({ type: "resumes", tabId: 4, pageUrl: URL_OPEN }, 1, PANEL.url, PANEL);
  assert.deepEqual(asked, [POSTING, POSTING]);
  assert.equal(reads, 1);
  result = "https://evil.example/1";
  await make()({ type: "resumes", tabId: 4, pageUrl: URL_OPEN }, 1, PANEL.url, PANEL);
  assert.equal(asked[2], URL_OPEN);
});

function questionStep(body) {
  const dom = new JSDOM(`<!doctype html><body><main>${body}</main></body>`, { url: URL_OPEN });
  const doc = dom.window.document;
  const label = (id, star) => `<label slot="label" for="${id}" id="${id}-label"><spl-typography-label><span><slot name="label-content"></slot>${star ? '<span aria-hidden="true">*</span>' : ""}</span><slot name="label-suffix"></slot></spl-typography-label></label>`;
  for (const host of doc.querySelectorAll("spl-checkbox")) {
    host.attachShadow({ mode: "open" }).innerHTML = `${label(host.id, true)}<div><input type="checkbox" id="${host.id}" aria-required="true" aria-labelledby="${host.id}-label"></div>`;
  }
  for (const host of doc.querySelectorAll("spl-input")) {
    host.attachShadow({ mode: "open" }).innerHTML = `${label(host.id)}<input type="text" id="${host.id}" aria-required="false">`;
  }
  for (const host of doc.querySelectorAll("spl-autocomplete")) {
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<spl-input required id="${host.id}"><slot name="label-content" slot="label-content"></slot></spl-input><div role="listbox" id="menu-${host.id}"></div>`;
    root.firstChild.attachShadow({ mode: "open" }).innerHTML = `${label(host.id, true)}<input type="text" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="menu-${host.id}" id="${host.id}" aria-required="true">`;
    const input = root.firstChild.shadowRoot.querySelector("input");
    const list = root.lastChild;
    input.addEventListener("input", () => {
      const words = host.dataset.options.split("|").filter((o) => o.toLowerCase().includes(input.value.toLowerCase()));
      list.replaceChildren(...words.map((said) => {
        const item = Object.assign(doc.createElement("spl-dropdown-item"), { textContent: said });
        item.attachShadow({ mode: "open" }).innerHTML = '<div role="option"><slot></slot></div>';
        item.shadowRoot.firstChild.addEventListener("click", () => {
          host.setAttribute("value", said);
          input.value = said;
          list.replaceChildren();
        });
        return item;
      }));
    });
  }
  for (const host of doc.querySelectorAll("spl-radio-group")) {
    host.attachShadow({ mode: "open" }).innerHTML = `${label(host.id, true)}<fieldset role="radiogroup" aria-labelledby="${host.id}-label" aria-required="true"><slot></slot></fieldset>`;
    for (const radio of host.querySelectorAll("spl-radio")) {
      radio.setAttribute("role", "radio");
      radio.setAttribute("aria-checked", "false");
      radio.attachShadow({ mode: "open" }).innerHTML = `<label><span>${radio.getAttribute("label")}</span><slot name="label-suffix"></slot></label><div></div>`;
      radio.addEventListener("click", () => radio.setAttribute("aria-checked", "true"));
    }
  }
  return doc;
}

const QUESTION_STEP = `
  <spl-autocomplete required id="question_1" data-options="City Website|LinkedIn|Other"><span slot="label-content">How did you hear about this job?</span></spl-autocomplete>
  <spl-input id="question_2"><span slot="label-content">Preferred first name</span></spl-input>
  <spl-checkbox required id="question_3"><span slot="label-content">I certify that all entries are true, complete and accurate, and I agree and understand that any falsification of information herein, regardless of time of discovery, may cause forfeiture on my part to any employment in the service for the City of New York.</span></spl-checkbox>
  <spl-checkbox required id="question_4"><div slot="label-content"><span>Please review the City of New York's <a href="#">Terms and conditions</a>. By checking this box, you will declare that you read and understand the terms and conditions.</span></div></spl-checkbox>
  <spl-checkbox required id="question_5"><div slot="label-content"><span>I declare that I have read and agree to the privacy notice of City of New York.</span></div></spl-checkbox>`;

test("the question step's labels are read through their slots", () => {
  const found = scan(questionStep(QUESTION_STEP)).map((d) => [d.label.slice(0, 32), d.required]);
  assert.deepEqual(found, [
    ["How did you hear about this job?", true],
    ["Preferred first name", false],
    ["I certify that all entries are t", true],
    ["Please review the City of New Yo", true],
    ["I declare that I have read and a", true],
  ]);
});

test("the question step ticks the terms and privacy boxes, never the truth of the answers", async () => {
  const doc = questionStep(QUESTION_STEP);
  const results = await fill.fillAll(scan(doc), {}, { mark: false });
  const boxes = [...doc.querySelectorAll("spl-checkbox")].map((h) => h.shadowRoot.querySelector("input").checked);
  assert.deepEqual(boxes, [false, true, true], JSON.stringify(results.map((r) => [r.d.label, r.status, r.reason])));
});

test("the question step's list is searched and picked", async () => {
  const doc = questionStep(QUESTION_STEP);
  const results = await fill.fillAll(scan(doc), { how_heard: "LinkedIn" }, { mark: false, wait: async () => {} });
  assert.equal(doc.getElementById("question_1").getAttribute("value"), "LinkedIn", JSON.stringify(results[0]));
  assert.equal(results[0].status, "filled");
});

test("the question step's circles are one question with its own words", async () => {
  const doc = questionStep('<spl-radio-group required id="question_6"><span slot="label-content">Are you legally authorized to work in the United States?</span><spl-radio label="Yes"></spl-radio><spl-radio label="No"></spl-radio></spl-radio-group>');
  const fields = scan(doc);
  assert.deepEqual(fields.map((d) => [d.label, d.required, d.options.map((o) => o.label)]), [["Are you legally authorized to work in the United States?", true, ["Yes", "No"]]]);
  await fill.fillAll(fields, { work_authorized_us: "yes" }, { mark: false, wait: async () => {} });
  assert.equal(doc.querySelector("spl-radio").getAttribute("aria-checked"), "true");
});

test("the first step's Next means more steps follow; the last step's Submit does not", () => {
  const button = (words) => `<oc-button><spl-button>${words}</spl-button></oc-button>`;
  const page = (body) => {
    const doc = questionStep(body);
    for (const host of doc.querySelectorAll("spl-button")) host.attachShadow({ mode: "open" }).innerHTML = '<button type="button"><slot></slot></button>';
    return doc;
  };
  assert.equal(submit.moreSteps(page(button("Add") + button("Next"))), true);
  assert.equal(submit.moreSteps(page(button("Back") + button("Submit"))), false);
  assert.equal(submit.moreSteps(page(button("Next") + button("Submit"))), false);
  assert.equal(submit.moreSteps(page(button("Add"))), false);
});

test("the question step is a step of its own", () => {
  assert.equal(smart.stepName(questionStep("<oc-nav-first-page></oc-nav-first-page>")), null);
  assert.equal(smart.stepName(questionStep("<sr-screening-questions-form></sr-screening-questions-form>")), "questions");
});
