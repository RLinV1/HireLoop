"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const view = require("../src/popup/resume-view.js");

function env() {
  const made = [];
  const log = { tabs: [], saved: [], revoked: [], timers: [] };
  return {
    made, log,
    atob: (b) => Buffer.from(b, "base64").toString("binary"),
    Blob: class { constructor(parts, opts) { this.parts = parts; this.type = opts.type; } },
    URL: { createObjectURL: (blob) => { made.push(blob); return `blob:ext/${made.length}`; }, revokeObjectURL: (u) => log.revoked.push(u) },
    openTab: (url) => log.tabs.push(url),
    save: (url, name) => log.saved.push([url, name]),
    later: (fn, ms) => log.timers.push([fn, ms]),
  };
}

const b64 = (s) => Buffer.from(s).toString("base64");

test("a PDF opens in a tab as a Blob typed exactly application/pdf, then the URL is revoked", () => {
  const e = env();
  view.open({ type: "application/pdf", base64: b64("%PDF-1") }, "r.pdf", e);
  assert.deepEqual(e.log.tabs, ["blob:ext/1"]);
  assert.equal(e.made[0].type, "application/pdf");
  assert.deepEqual(Array.from(e.made[0].parts[0]), [37, 80, 68, 70, 45, 49]);
  assert.deepEqual(e.log.saved, []);
  assert.deepEqual(e.log.revoked, []);
  e.log.timers[0][0]();
  assert.deepEqual(e.log.revoked, ["blob:ext/1"]);
});

test("anything else is saved as an octet-stream download with its own name, never opened", () => {
  for (const type of ["text/html", "image/svg+xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/pdf; x=1"]) {
    const e = env();
    view.open({ type, base64: b64("<script>1</script>") }, "cv.docx", e);
    assert.deepEqual(e.log.tabs, [], type);
    assert.deepEqual(e.log.saved, [["blob:ext/1", "cv.docx"]], type);
    assert.equal(e.made[0].type, "application/octet-stream", type);
    e.log.timers[0][0]();
    assert.deepEqual(e.log.revoked, ["blob:ext/1"], type);
  }
});
