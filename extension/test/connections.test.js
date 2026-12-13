"use strict";

// Possible connections in the side panel (docs/connections.md): the people
// the posting names and people searches, loaded when the section opens.
// Links open only LinkedIn and Google searches over https, and a drafted
// note goes into a box the applicant copies; nothing is ever sent.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { load } = require("./helpers.js");
const panel = require("../src/content/panel.js");

const DATA = {
  company: "Initech",
  title: "Backend Intern",
  schools: ["Stony Brook University"],
  job_posting_id: "0b7c2f1e-1c1e-4c8a-9a3f-2d5d2f1e9a10",
  contacts: [
    { role: "Recruiter", name: "Jane Doe", email: null },
    { role: "Recruiting inbox", name: null, email: "jobs@initech.com" },
  ],
  searches: [
    { kind: "recruiter", label: "Recruiters at Initech", why: "A recruiter can help.", url: "https://www.linkedin.com/search/results/people/?keywords=Initech+recruiter" },
    { kind: "alumni", label: "Stony Brook University alumni at Initech", why: "Same school.", url: "https://www.linkedin.com/search/results/people/?keywords=Initech+Stony+Brook+University" },
    { kind: "peers", label: "Evil", why: "", url: "https://evil.example/people" },
    { kind: "peers", label: "Script", why: "", url: "javascript:alert(1)" },
    { kind: "company", label: "Team pages on initech.com", why: "Own site.", url: "https://www.google.com/search?q=site%3Ainitech.com" },
  ],
};

const tick = () => new Promise((r) => setTimeout(r, 0));

async function opened(view) {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  const shadow = panel.render(doc, { results: [], job: { company: "Initech", title: "Backend Intern" }, ...view });
  const box = shadow.querySelector("details.people");
  assert.ok(box, "the section is drawn");
  box.open = true; // the browser fires "toggle"
  await tick();
  await tick();
  return { dom, shadow, box };
}

test("connections load only when the section opens", async () => {
  let calls = 0;
  const dom = load("greenhouse-like.html");
  const shadow = panel.render(dom.window.document, { results: [], onConnections: async () => { calls += 1; return DATA; } });
  await tick();
  assert.equal(calls, 0);
  assert.match(shadow.textContent, /Possible connections/);
});

test("the posting's people and safe searches are listed; other links are dropped", async () => {
  const { shadow } = await opened({ onConnections: async () => DATA, onConnectionNote: async () => ({ note: "" }) });
  const text = shadow.textContent;
  assert.match(text, /Jane Doe/);
  assert.match(text, /Recruiter, named in the posting/);
  const links = [...shadow.querySelectorAll("details.people a")].map((a) => a.getAttribute("href"));
  assert.deepEqual(links, [
    "mailto:jobs@initech.com",
    DATA.searches[0].url,
    DATA.searches[1].url,
    DATA.searches[4].url,
  ]);
  for (const a of shadow.querySelectorAll("details.people a.search")) {
    assert.equal(a.getAttribute("target"), "_blank");
    assert.equal(a.getAttribute("rel"), "noopener noreferrer");
  }
  assert.doesNotMatch(text, /Evil|Script/);
  assert.match(text, /HireLoop never messages anyone/);
});

test("a drafted note names its connection and lands in a box to copy, never sent", async () => {
  const asked = [];
  const { shadow } = await opened({
    onConnections: async () => DATA,
    onConnectionNote: async (request) => { asked.push(request); return { note: "Hi [name], I'm applying for Backend Intern." }; },
  });
  const buttons = [...shadow.querySelectorAll("details.people button")].filter((b) => b.textContent === "Draft a note");
  // Jane, the inbox, recruiters and alumni; the company's own site has none.
  assert.equal(buttons.length, 4);
  buttons[3].click();
  await tick();
  assert.deepEqual(asked, [{ kind: "alumni", name: null, school: "Stony Brook University", jobPostingId: DATA.job_posting_id }]);
  const area = shadow.querySelector("details.people textarea");
  assert.equal(area.value, "Hi [name], I'm applying for Backend Intern.");
  assert.ok([...shadow.querySelectorAll("details.people button")].some((b) => b.textContent === "Copy"));
});

test("a failed load says why and tries again on the next open", async () => {
  let calls = 0;
  const { shadow, box } = await opened({ onConnections: async () => { calls += 1; throw new Error("Couldn't look for connections."); } });
  assert.match(shadow.textContent, /Couldn't look for connections\./);
  box.open = false;
  await tick();
  box.open = true;
  await tick();
  await tick();
  assert.equal(calls, 2);
});

test("a page with no company says what to do", async () => {
  const { shadow } = await opened({ onConnections: async () => ({ contacts: [], searches: [] }) });
  assert.match(shadow.textContent, /couldn't tell the company/);
});

test("the side panel and the page pass connections through, and the worker calls only the API", () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, "..", "src", f), "utf8");
  assert.match(read("popup/sidebar.js"), /onConnections: \(\) => call\("connections"\)/);
  assert.match(read("popup/sidebar.js"), /onConnectionNote: \(request\) => call\("note", request\)/);
  assert.match(read("content/review.js"), /case "connections": return view\.onConnections\(\);/);
  const bg = read("background.js");
  assert.match(bg, /api\("\/autofill\/connections"/);
  assert.match(bg, /api\("\/connections\/note"/);
  assert.doesNotMatch(bg, /linkedin\.com/, "the worker never reaches LinkedIn");
});

test("web search is offered only when the API has a search model set", async () => {
  const { shadow } = await opened({ onConnections: async () => DATA, onConnectionSearch: async () => ({ people: [] }) });
  assert.doesNotMatch(shadow.textContent, /Search the web for people/);
});

test("people a web search found link only to their https source, in a new tab", async () => {
  const asked = [];
  const people = [
    { name: "Dana Park", title: "Technical Recruiter", kind: "recruiter", why: "Hires engineers.", source_url: "https://acme.com/team" },
    { name: "Bad Link", title: "Engineer", kind: "peers", why: "", source_url: "javascript:alert(1)" },
  ];
  const { shadow } = await opened({
    onConnections: async () => ({ ...DATA, web_search: true }),
    onConnectionSearch: async (request) => { asked.push(request); return { people }; },
    onConnectionNote: async () => ({ note: "" }),
  });
  const button = [...shadow.querySelectorAll("details.people button")].find((b) => b.textContent === "Search the web for people");
  assert.ok(button, "the search button is drawn");
  button.click();
  await tick();
  await tick();
  assert.deepEqual(asked, [{ jobPostingId: DATA.job_posting_id }]);
  const text = shadow.textContent;
  assert.match(text, /Dana Park/);
  assert.match(text, /Open each source to check/);
  assert.doesNotMatch(text, /Bad Link/);
  const source = shadow.querySelector("details.people a.source");
  assert.equal(source.getAttribute("href"), "https://acme.com/team");
  assert.equal(source.getAttribute("target"), "_blank");
  assert.equal(source.getAttribute("rel"), "noopener noreferrer nofollow");
});
