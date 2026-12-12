"use strict";

// The React Greenhouse copy (ats-greenhouse.jsx, react-select lists) run in
// jsdom with the real fill code, so `npm test` covers it without a browser.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const { sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAll } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");

const fixtures = path.join(__dirname, "fixtures");

async function page() {
  const esbuild = require("esbuild");
  const out = await esbuild.build({
    entryPoints: [path.join(fixtures, "ats-greenhouse.jsx")], bundle: true, write: false, format: "iife",
    jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, logLevel: "silent",
  });
  const html = fs.readFileSync(path.join(fixtures, "ats-greenhouse.html"), "utf8").replace(/<script src="\/bundle\/[^"]+"><\/script>/, "");
  const dom = new JSDOM(html, { url: "https://job-boards.greenhouse.io/initrode/jobs/1", runScripts: "dangerously", pretendToBeVisual: true });
  const w = dom.window;
  if (!w.CSS || !w.CSS.escape) w.CSS = { escape: (s) => String(s).replace(/["\\]/g, "\\$&") };
  globalThis.CSS = w.CSS;
  const script = w.document.createElement("script");
  script.textContent = out.outputFiles[0].text;
  w.document.body.appendChild(script);
  for (let i = 0; i < 100 && !w.document.getElementById("state"); i++) await new Promise((r) => setTimeout(r, 20));
  return w;
}

test("greenhouse (React copy): the fill code fills the form, education end date included", async () => {
  const w = await page();
  const quick = { wait: (ms) => new Promise((r) => setTimeout(r, ms || 0)), getResume: async () => null };
  const results = await fillAll(scan(w.document), buildFacts(sampleData()), quick);
  const state = JSON.parse(w.document.getElementById("state").textContent);
  assert.deepEqual(
    { first: state.first_name, last: state.last_name, email: state.email, phone: state.phone, degree: state["degree--0"], field: state["discipline--0"],
      month: state["end-month--0"], year: state["end-year--0"], auth: state.q_auth, sponsor: state.q_sponsor, race: state.race },
    { first: "Sam", last: "Seeker", email: "sam@example.com", phone: "631-555-0100", degree: "Bachelor's Degree", field: "Computer Science",
      month: "May", year: "2027", auth: "Yes", sponsor: "No", race: "Asian" });
  // Stony Brook isn't on this copy's short lists: left for the applicant, never guessed.
  assert.equal(state["candidate-location"], undefined);
  assert.equal(state["school--0"], undefined);
  assert.equal(results.find((r) => r.key === "school").status, "needs");
});
