"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { load, sampleData, worker } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAll, fillAnswer, isSubmitControl } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");
const submitted = require("../src/content/submitted.js");
const qb = require("../src/content/question-button.js");
const panel = require("../src/content/panel.js");

const tick = (ms = 10) => new Promise((r) => setTimeout(r, ms));
const READY = { writer: "local", local: true, claude: false, drafts_left: 20 };
const ANSWER = { answer: "At Acme I built a billing service.", missing: [], placeholders: [], uses_left: 19 };

async function form() {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  const results = await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  Object.defineProperty(doc.documentElement, "clientWidth", { value: 1000 });
  const box = doc.getElementById("q_why");
  box.getBoundingClientRect = () => ({ top: 200, bottom: 300, left: 100, right: 500, width: 400, height: 100 });
  return { dom, doc, box, results };
}

function hooks(extra = {}) {
  const calls = { draft: 0, ask: [], cancel: [] };
  return {
    calls,
    hooks: {
      aiStatus: async () => READY,
      draft: async () => { calls.draft += 1; return ANSWER; },
      askClaude: async (req) => { calls.ask.push(req); return { id: "req-1" }; },
      answers: async () => ({ answers: {}, done: false }),
      cancel: async (id) => { calls.cancel.push(id); },
      fillAnswer: (d, text) => fillAnswer(d, text),
      pollMs: 5,
      trusted: () => true,
      ...extra,
    },
  };
}

async function draw(extra) {
  const f = await form();
  const h = hooks(extra);
  const shadow = qb.show(f.doc, f.results, h.hooks);
  await tick();
  return { ...f, ...h, shadow, button: shadow.querySelector("button"), note: shadow.querySelector("[role=status]") };
}

test("pickWriter: the chosen writer first, else the other one that can answer", () => {
  assert.equal(qb.pickWriter(READY), "local");
  assert.equal(qb.pickWriter({ ...READY, writer: "claude", claude: true }), "claude");
  assert.equal(qb.pickWriter({ ...READY, writer: "claude", claude: false }), "local");
  assert.equal(qb.pickWriter({ ...READY, local: false, claude: true }), "claude");
  assert.equal(qb.pickWriter({ ...READY, drafts_left: 0 }), null, "no drafts left today");
  assert.equal(qb.pickWriter({ ...READY, drafts_left: 0, claude: true }), "claude");
  assert.equal(qb.pickWriter(null), null);
});

test("pickWriter: the applicant's own API key comes first, with no daily limit", () => {
  assert.equal(qb.pickWriter({ ...READY, api_key: "anthropic" }), "key");
  assert.equal(qb.pickWriter({ ...READY, writer: "claude", claude: true, api_key: "openai" }), "key");
  assert.equal(qb.pickWriter({ ...READY, drafts_left: 0, api_key: "openai" }), "key");
  const live = { writer: "local", local: false, claude: false, drafts_left: 20, hosted: true };
  assert.equal(qb.pickWriter(live), null);
  assert.equal(qb.pickWriter({ ...live, claude: true }), "claude");
});

test("a small box asks for a draft that fits it", () => {
  assert.deepEqual(qb.draftSize({ kind: "textarea", maxLength: 50 }), { maxWords: 20, note: " (Answer in at most 50 characters.)" });
  assert.deepEqual(qb.draftSize({ kind: "text", maxLength: 1 }), { maxWords: 20, note: " (Answer in at most 1 character.)" });
  assert.deepEqual(qb.draftSize({ kind: "textarea", maxLength: 700 }), { maxWords: 100, note: " (Answer in at most 700 characters.)" });
  assert.deepEqual(qb.draftSize({ kind: "textarea", maxLength: 5000 }), { maxWords: 200, note: "" }, "200 words fit anyway");
  assert.deepEqual(qb.draftSize({ kind: "text", maxLength: null }), { maxWords: 40, note: "" });
  assert.deepEqual(qb.draftSize({ kind: "number", maxLength: 3 }), { maxWords: 20, note: " (Answer with a number only.)" });
});

test("a draft cut to its box says so under the box", async () => {
  const long = "I like payments. I also like building tools that people use every day.";
  const cut = await draw({ draft: async () => ({ ...ANSWER, answer: long }) });
  cut.box.setAttribute("maxlength", "30");
  cut.button.click();
  await tick();
  await tick();
  assert.equal(cut.box.value, "I like payments.");
  assert.match(cut.note.textContent, /Shortened to fit this box's 30 characters\./);

  const whole = await draw({ draft: async () => ({ ...ANSWER, answer: long }) });
  whole.button.click();
  await tick();
  await tick();
  assert.equal(whole.box.value, long);
  assert.doesNotMatch(whole.note.textContent, /Shortened/);
});

test("the panel no longer drafts: it lists each question and offers no draft controls", async () => {
  const { doc, results } = await form();
  const shadow = panel.render(doc, { results, job: { company: "Initech", title: "Backend Intern" }, onShow: () => {} });
  assert.match(shadow.textContent, /Written questions \(1\)/);
  assert.match(shadow.textContent, /Why do you want to work at Initech\?/);
  assert.doesNotMatch(shadow.textContent, /Draft answer|Insert into form|Ask Claude|Stop waiting/);
  assert.equal(shadow.querySelector("textarea"), null);
  assert.equal(panel.pickWriter, undefined);
  panel.remove(doc);
});

test("one host in a closed shadow root holds a button for each written question, outside the form", async () => {
  const { doc, shadow, button, box } = await draw();
  const host = doc.getElementById(qb.HOST_ID);
  assert.equal(host.parentNode, doc.documentElement);
  assert.equal(host.shadowRoot, null, "the page cannot reach the buttons");
  assert.equal(doc.querySelectorAll(`#${qb.HOST_ID}`).length, 1);
  assert.equal(shadow.querySelectorAll("button").length, 1);
  assert.equal(box.parentNode.querySelector("button"), null, "nothing is inserted next to the page's inputs");
  assert.equal(doc.getElementById("application_form").contains(host), false);
  assert.equal(button.type, "button");
  assert.equal(button.getAttribute("aria-label"), "Autofill with HireLoop AI: Why do you want to work at Initech?");
  assert.equal(button.title, "Autofill with HireLoop AI");
  assert.equal(button.style.top, "208px");
  assert.equal(button.style.right, "508px");
  qb.remove();
  assert.equal(doc.getElementById(qb.HOST_ID), null);
});

test("only a written question the helper can type into gets a button, never a cover letter", async () => {
  const { doc, results } = await form();
  const el = (id) => Object.assign(doc.createElement("textarea"), { id });
  doc.body.append(el("a"), el("b"), el("c"));
  const pick = (id) => doc.getElementById(id);
  const fake = [
    { status: "question", key: "question", d: { kind: "select", el: pick("a") } },
    { status: "question", key: "cover_letter", coverLetter: true, d: { kind: "textarea", el: pick("b") } },
    { status: "filled", key: "email", d: { kind: "text", el: pick("c") } },
  ];
  const shadow = qb.show(doc, [...fake, ...results], hooks().hooks);
  await tick();
  assert.equal(shadow.querySelectorAll("button").length, 1);
  qb.remove();
});

test("with no written question, no button is drawn", async () => {
  const { doc, results } = await form();
  qb.show(doc, [], hooks().hooks);
  await tick();
  assert.equal(doc.getElementById(qb.HOST_ID), null);
  const shadow = qb.show(doc, results, hooks({ aiStatus: async () => { throw new Error("Server down."); } }).hooks);
  await tick();
  assert.equal(shadow.querySelectorAll("button").length, 1, "a server that cannot be reached still shows the button");
  qb.remove();
});

test("scan never reads the helper's buttons as form fields", async () => {
  const { doc } = await form();
  const host = doc.createElement("div");
  host.id = scan.QUESTION_HOST_ID;
  const inner = host.attachShadow({ mode: "open" });
  inner.innerHTML = '<button type="button" aria-label="Autofill with HireLoop AI: Why">x</button><textarea id="inside"></textarea>';
  doc.documentElement.appendChild(host);
  assert.equal(scan(doc).some((d) => d.el.id === "inside" || d.el.closest?.("#jfh-question-buttons")), false);
});

test("a press of the button is never taken for a submit", async () => {
  const { doc, button } = await draw();
  let attempts = 0;
  const stop = submitted.watch(doc, { isSubmitControl, onAttempt: () => { attempts += 1; }, onConfirmed: () => {}, trusted: () => true });
  button.click();
  await tick(30);
  assert.equal(attempts, 0);
  stop();
  qb.remove();
});

test("a press drafts with the local model and puts the answer in the empty box", async () => {
  const { doc, box, button, note, calls } = await draw();
  button.click();
  assert.equal(button.disabled, true, "disabled while it writes");
  assert.equal(button.textContent.includes("writing"), false, "the writing state is said once, in the status");
  assert.match(note.textContent, /HireLoop AI is writing\.\.\./);
  await tick();
  assert.equal(calls.draft, 1);
  assert.equal(box.value, "At Acme I built a billing service.");
  assert.equal(box.getAttribute("data-jfh"), "review");
  assert.match(note.textContent, /Written by HireLoop AI\. Read it before you submit\./);
  assert.equal(button.disabled, false);
  qb.remove();
});

test("a script's click is ignored: only a real press starts a draft", async () => {
  const { shadow, button, calls, box } = await draw({ trusted: undefined });
  button.dispatchEvent(new (box.ownerDocument.defaultView.MouseEvent)("click", { bubbles: true }));
  await tick();
  assert.equal(calls.draft, 0);
  assert.equal(shadow.querySelector("[role=status]").textContent, "");
  qb.remove();
});

test("a box that already has text spends no draft and says so", async () => {
  const { box, button, note, calls } = await draw();
  box.value = "My own words.";
  button.click();
  await tick();
  assert.equal(calls.draft, 0);
  assert.equal(box.value, "My own words.");
  assert.equal(note.textContent, "This box already has text. Clear it to have HireLoop AI write one.");
  qb.remove();
});

test("text typed while it writes wins", async () => {
  let release;
  const { box, button, note } = await draw({ draft: () => new Promise((r) => { release = () => r(ANSWER); }) });
  button.click();
  await tick();
  box.value = "Typed meanwhile.";
  release();
  await tick();
  assert.equal(box.value, "Typed meanwhile.");
  assert.match(note.textContent, /You typed in this box while HireLoop AI was writing, so your text was kept/);
  qb.remove();
});

test("a draft with placeholders goes in the box with a warning that names them", async () => {
  const { box, button, note } = await draw({
    draft: async () => ({ answer: "I am [name] and I like [team].", missing: ["why Initech"], placeholders: ["[name]"], uses_left: 3 }),
  });
  button.click();
  await tick();
  assert.equal(box.value, "I am [name] and I like [team].");
  assert.match(note.querySelector(".gap").textContent, /^To make this answer stronger, add: why Initech\. HireLoop AI didn't find this in your experience\.$/);
  assert.match(note.querySelector(".warn").textContent, /^Replace \[name\], \[team\] with your own details before you submit\.$/);
  assert.match(note.firstChild.textContent, /^Written by HireLoop AI\. Read it before you submit\.$/);
  assert.equal(note.children[1].className, "gap");
  qb.remove();
});

test("an empty draft leaves the box empty and says the saved experience doesn't answer it", async () => {
  const { box, button, note } = await draw({ draft: async () => ({ answer: "", missing: [], placeholders: [] }) });
  button.click();
  await tick();
  assert.equal(box.value, "");
  assert.match(note.textContent, /Your saved experience doesn't answer this question/);
  assert.equal(button.disabled, false);
  qb.remove();
});

test("an error from the server is shown as text and the button works again", async () => {
  const { doc, box, button, note } = await draw({ draft: async () => { throw new Error('<img src=x onerror="window.pwned=1"> HireLoop AI can\'t be reached right now.'); } });
  button.click();
  await tick();
  assert.match(note.textContent, /HireLoop AI can't be reached right now\./);
  assert.equal(note.querySelector("img"), null);
  assert.equal(doc.defaultView.pwned, undefined);
  assert.equal(box.value, "");
  assert.equal(button.disabled, false);
  qb.remove();
});

test("with no model able to write, nothing is drafted and the note says why", async () => {
  for (const [ai, pattern] of [
    [{ ...READY, local: false }, /no model running/],
    [{ ...READY, drafts_left: 0 }, /No drafts left today/],
    [{ ...READY, local: false, hosted: true }, /Connect Claude or ChatGPT to HireLoop, or add your own API key/],
  ]) {
    const { button, note, calls } = await draw({ aiStatus: async () => ai });
    button.click();
    await tick();
    assert.match(note.textContent, pattern);
    assert.equal(calls.draft, 0);
    assert.equal(button.disabled, false);
    qb.remove();
  }
});

test("with an API key saved, the draft uses it even with no drafts left", async () => {
  const { box, button, calls } = await draw({ aiStatus: async () => ({ ...READY, drafts_left: 0, api_key: "anthropic", hosted: true }) });
  button.click();
  await tick();
  assert.equal(calls.draft, 1);
  assert.equal(box.value, "At Acme I built a billing service.");
  qb.remove();
});

test("with Claude as the writer, the one question goes to Claude and its answer goes in the box", async () => {
  let ready = false;
  const { box, button, note, calls } = await draw({
    aiStatus: async () => ({ writer: "claude", local: true, claude: true, drafts_left: 20 }),
    answers: async () => (ready ? { answers: { q1: "I want to build payments at Initech." }, done: true } : { answers: {}, done: false }),
  });
  button.click();
  await tick(20);
  assert.equal(calls.ask.length, 1);
  assert.deepEqual(calls.ask[0].questions.map((q) => [q.id, q.r.d.el.id]), [["q1", "q_why"]]);
  assert.equal(calls.draft, 0, "the local model is not asked as well");
  assert.match(button.getAttribute("aria-label"), /^Stop waiting for HireLoop AI/);
  assert.equal(button.disabled, false);
  ready = true;
  for (let i = 0; i < 100 && box.value === ""; i++) await tick();
  await tick();
  assert.equal(box.value, "I want to build payments at Initech.");
  assert.match(note.textContent, /Written by HireLoop AI/);
  assert.equal(button.getAttribute("aria-label"), "Autofill with HireLoop AI: Why do you want to work at Initech?");
  qb.remove();
});

test("while Claude is asked, the same button stops the wait and cancels the request", async () => {
  const { box, button, note, calls } = await draw({ aiStatus: async () => ({ writer: "claude", local: false, claude: true, drafts_left: 0 }) });
  button.click();
  await tick(20);
  assert.match(note.textContent, /Answer my HireLoop questions/);
  button.click();
  await tick();
  assert.deepEqual(calls.cancel, ["req-1"]);
  assert.match(note.textContent, /Stopped waiting/);
  assert.equal(button.getAttribute("aria-label"), "Autofill with HireLoop AI: Why do you want to work at Initech?");
  await tick(30);
  assert.equal(box.value, "");
  qb.remove();
});

function sized(el, rect, { clientLeft = 0, clientTop = 0, clientWidth = rect.width - 2 * clientLeft } = {}) {
  el.getBoundingClientRect = () => ({ ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height });
  Object.defineProperty(el, "clientLeft", { value: clientLeft, configurable: true });
  Object.defineProperty(el, "clientTop", { value: clientTop, configurable: true });
  Object.defineProperty(el, "clientWidth", { value: clientWidth, configurable: true });
}

test("in a tall box the whole button sits inside the top right corner, past the border and scrollbar, 8px from each edge", async () => {
  const { box, button } = await draw();
  sized(box, { top: 200, left: 100, width: 400, height: 100 }, { clientLeft: 2, clientTop: 2, clientWidth: 380 });
  box.ownerDocument.defaultView.dispatchEvent(new box.ownerDocument.defaultView.Event("resize"));
  await tick(40);
  assert.equal(button.style.top, "210px");
  assert.equal(button.style.right, "526px");
  qb.remove();
});

test("in a one-line input the button is centred, shrinks to fit, and shows only its icon when the box is narrow", async () => {
  const { doc, results } = await form();
  const input = Object.assign(doc.createElement("input"), { id: "one" });
  doc.body.appendChild(input);
  const row = { status: "question", key: "question", d: { kind: "text", el: input, label: "Anything else?" } };
  const shadow = qb.show(doc, [row], hooks().hooks);
  await tick();
  const button = shadow.querySelector("button");
  const place = async (rect) => {
    sized(input, rect, { clientLeft: 1, clientTop: 1 });
    doc.defaultView.dispatchEvent(new doc.defaultView.Event("resize"));
    await tick(40);
  };
  await place({ top: 400, left: 100, width: 400, height: 30 });
  assert.equal(button.style.height, "22px");
  assert.equal(button.style.top, "404px");
  assert.equal(button.style.right, "504px");
  assert.equal(button.classList.contains("compact"), false, "the label shows by default");
  await place({ top: 400, left: 100, width: 400, height: 20 });
  assert.equal(button.style.height, "14px");
  assert.equal(button.style.top, "403px");
  await place({ top: 400, left: 100, width: 150, height: 30 });
  assert.equal(button.classList.contains("compact"), true);
  assert.equal(button.style.getPropertyValue("--room"), "142px");
  qb.remove();
  assert.equal(results.length > 0, true);
});

test("the button hides while the box has text and returns when it is emptied", async () => {
  const { doc, box, button } = await draw();
  const win = doc.defaultView;
  box.value = "Typed.";
  box.dispatchEvent(new win.Event("input", { bubbles: true }));
  await tick(40);
  assert.equal(button.hidden, true);
  box.value = "";
  box.dispatchEvent(new win.Event("input", { bubbles: true }));
  await tick(40);
  assert.equal(button.hidden, false);
  qb.remove();
});

test("while waiting for Claude the button stays so the wait can be stopped", async () => {
  const { doc, box, button } = await draw({ aiStatus: async () => ({ writer: "claude", local: false, claude: true, drafts_left: 0 }) });
  button.click();
  await tick(20);
  box.value = "Typed.";
  box.dispatchEvent(new doc.defaultView.Event("input", { bubbles: true }));
  await tick(40);
  assert.equal(button.hidden, false);
  qb.remove();
});

test("each question keeps its own state when several are pressed one after another", async () => {
  const { doc, results } = await form();
  const second = Object.assign(doc.createElement("textarea"), { id: "q_two" });
  second.getBoundingClientRect = () => ({ top: 400, bottom: 500, left: 100, right: 500, width: 400, height: 100 });
  doc.body.appendChild(second);
  const extra = { status: "question", key: "question", d: { kind: "textarea", el: second, label: "Anything else?" } };
  const releases = [];
  const h = hooks({ draft: (r) => new Promise((res) => releases.push(() => res({ answer: `Answer for ${r.d.el.id}`, missing: [], placeholders: [] }))) });
  const shadow = qb.show(doc, [...results, extra], h.hooks);
  await tick();
  const [one, two] = shadow.querySelectorAll("button");
  one.click();
  two.click();
  await tick();
  assert.equal(one.disabled && two.disabled, true);
  releases[1]();
  await tick();
  assert.equal(second.value, "Answer for q_two");
  assert.equal(doc.getElementById("q_why").value, "");
  assert.equal(one.disabled, true);
  releases[0]();
  await tick();
  assert.equal(doc.getElementById("q_why").value, "Answer for q_why");
  qb.remove();
});

test("buttons follow the box on scroll, hide when it is gone or hidden, and come back", async () => {
  const { doc, box, button, shadow } = await draw();
  box.getBoundingClientRect = () => ({ top: 20, bottom: 120, left: 100, right: 500, width: 400, height: 100 });
  doc.defaultView.dispatchEvent(new doc.defaultView.Event("scroll"));
  await tick(40);
  assert.equal(button.style.top, "28px");
  box.getBoundingClientRect = () => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 });
  doc.defaultView.dispatchEvent(new doc.defaultView.Event("resize"));
  await tick(40);
  assert.equal(button.hidden, true);
  box.getBoundingClientRect = () => ({ top: 20, bottom: 120, left: 100, right: 500, width: 400, height: 100 });
  doc.defaultView.dispatchEvent(new doc.defaultView.Event("resize"));
  await tick(40);
  assert.equal(button.hidden, false);
  box.remove();
  doc.defaultView.dispatchEvent(new doc.defaultView.Event("resize"));
  await tick(40);
  assert.equal(shadow.querySelector("button").hidden, true);
  qb.remove();
});

test("removing releases every listener and observer, and a late answer goes nowhere", async () => {
  const f = await form();
  const win = f.doc.defaultView;
  const added = [];
  const removed = [];
  const add = win.addEventListener.bind(win);
  const del = win.removeEventListener.bind(win);
  win.addEventListener = (type, ...rest) => { added.push(type); return add(type, ...rest); };
  win.removeEventListener = (type, ...rest) => { removed.push(type); return del(type, ...rest); };
  let release;
  const h = hooks({ draft: () => new Promise((r) => { release = () => r(ANSWER); }) });
  const shadow = qb.show(f.doc, f.results, h.hooks);
  await tick();
  shadow.querySelector("button").click();
  await tick();
  qb.remove();
  assert.deepEqual(removed.sort(), added.sort());
  assert.ok(added.length >= 4);
  assert.equal(f.doc.getElementById(qb.HOST_ID), null);
  release();
  await tick();
  assert.equal(f.box.value, "", "an answer that arrives after the review closed is dropped");
});

test("showing again replaces the earlier buttons", async () => {
  const { doc, results } = await form();
  qb.show(doc, results, hooks().hooks);
  await tick();
  qb.show(doc, results, hooks().hooks);
  await tick();
  assert.equal(doc.querySelectorAll(`#${qb.HOST_ID}`).length, 1);
  qb.remove();
});

test("fillAnswer types only into an empty box and never an empty answer", async () => {
  const { box } = await form();
  assert.equal(fillAnswer({ el: box }, "   "), false);
  assert.equal(fillAnswer({ el: box }, "Because payments."), true);
  assert.equal(box.value, "Because payments.");
  assert.equal(fillAnswer({ el: box }, "Something else."), false);
  assert.equal(box.value, "Because payments.");
  assert.equal(fillAnswer({ el: null }, "x"), false);
});

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body, headers: new Map() });

test("service worker: aiStatus reads GET /autofill/ai from the configured server", async () => {
  const seen = [];
  const send = worker(async (url, init) => {
    seen.push({ url, method: init.method || "GET" });
    return json(READY);
  });
  const reply = await send({ type: "aiStatus" });
  assert.equal(reply.ok, true, reply.error);
  assert.deepEqual({ ...reply.data }, { ...READY, auto: true });
  assert.deepEqual(seen, [{ url: "http://localhost:8000/autofill/ai", method: "GET" }]);
});

test("service worker: the buttons stay on for someone who had turned them off before the setting went", async () => {
  const send = worker(async () => json(READY), { local: { autoDraft: false } });
  const reply = await send({ type: "aiStatus" });
  assert.equal(reply.ok, true, reply.error);
  assert.equal(reply.data.off, undefined);
});

test("onSettled is told once nothing is being written, and holdsGaps finds a draft with a blank to fill", async () => {
  let settled = 0;
  const f = await draw({ aiStatus: async () => ({ ...READY, auto: true }), onSettled: () => { settled += 1; } });
  assert.equal(settled, 0);
  await qb.answerAll();
  await tick(20);
  assert.ok(settled >= 1);
  assert.equal(qb.holdsWritten(f.results), true);
  assert.equal(qb.holdsGaps(f.results), false);
  f.box.value = "I led [project name] at Acme.";
  assert.equal(qb.holdsGaps(f.results), true);
  qb.remove();
});

test("onSettled comes after Claude's answer is in the box", async () => {
  const seen = [];
  let box;
  const f = await draw({
    aiStatus: async () => ({ ...READY, writer: "claude", claude: true, auto: true }),
    answers: async () => ({ answers: { q1: "Because I like billing." }, done: true }),
    onSettled: () => seen.push(box.value),
  });
  box = f.box;
  await qb.answerAll();
  await tick(60);
  assert.equal(seen.at(-1), "Because I like billing.");
  qb.remove();
});
