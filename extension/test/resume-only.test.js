"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAll } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");

const RESUME = { name: "Jordan_Rivera_Resume.pdf", type: "application/pdf", bytes: new Uint8Array([37, 80, 68, 70]) };

function page(body) {
  const dom = new JSDOM(`<!doctype html><body>${body}</body>`, { url: "https://example.myworkdayjobs.com/apply", pretendToBeVisual: true });
  globalThis.CSS = dom.window.CSS && dom.window.CSS.escape ? dom.window.CSS : { escape: (s) => String(s) };
  const attached = [];
  const proto = dom.window.HTMLInputElement.prototype;
  const files = Object.getOwnPropertyDescriptor(proto, "files");
  Object.defineProperty(proto, "files", {
    get() { return this.__files || files.get.call(this); },
    set(v) { this.__files = v; attached.push(this.id); },
    configurable: true,
  });
  dom.window.DataTransfer = class { constructor() { this.items = { add: () => {} }; this.files = { length: 1 }; } };
  dom.window.File = class {};
  return { doc: dom.window.document, attached };
}

async function run(doc) {
  return fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve(), getResume: async () => RESUME });
}

const dropZone = (id, question, label = "Select files") => `
  <div data-automation-id="formField-${id}">
    <div data-automation-id="fieldLabel"><p>${question}</p></div>
    <div data-automation-id="file-upload-drop-zone">
      <div>Drop files here</div>
      <input type="file" id="${id}" aria-label="${label}" data-automation-id="file-upload-input-ref" style="display:none">
      <button type="button" data-automation-id="select-files">Select files</button>
    </div>
  </div>`;

test("a Workday transcript upload stays empty and is reported", async () => {
  const { doc, attached } = page(`<h2>Documents</h2>${dropZone("u1", "Please upload a copy of your most recent transcript")}`);
  const results = await run(doc);
  assert.deepEqual(attached, []);
  const r = results.find((x) => x.d.el.id === "u1");
  assert.equal(r.status, "needs");
  assert.match(r.reason, /transcript/i);
});

test("an upload's note leaves out the box's own button words", async () => {
  const { doc } = page(`<h2>Documents</h2>${dropZone("u1", "Additional AttachmentsCover Letter, Portfolio, etcUpload Fileor drag and drop here")}`);
  const results = await run(doc);
  const reason = results.find((x) => x.d.el.id === "u1").reason;
  assert.match(reason, /Additional Attachments Cover Letter, Portfolio, etc\)$/);
});

test("the Resume/CV upload still gets the resume", async () => {
  const { doc, attached } = page(`<h2>My Experience</h2>${dropZone("resumeAttachments", "Resume/CV")}`);
  const results = await run(doc);
  assert.deepEqual(attached, ["resumeAttachments"]);
  assert.equal(results.find((x) => x.d.el.id === "resumeAttachments").status, "filled");
});

test("a Workday upload whose box says resume in a heading gets the resume", async () => {
  const { doc, attached } = page(`<h2>Upload your resume or CV</h2>${dropZone("doc1", "Attach a file")}`);
  await run(doc);
  assert.deepEqual(attached, ["doc1"]);
});

test("a form with Resume and Transcript uploads puts the resume only in the first", async () => {
  const { doc, attached } = page(`<form>${dropZone("r1", "Resume")}${dropZone("t1", "Please upload a copy of your most recent transcript")}${dropZone("s1", "Upload any supporting document")}</form>`);
  const results = await run(doc);
  assert.deepEqual(attached, ["r1"]);
  assert.notEqual(results.find((x) => x.d.el.id === "t1").status, "filled");
  assert.notEqual(results.find((x) => x.d.el.id === "s1").status, "filled");
});
