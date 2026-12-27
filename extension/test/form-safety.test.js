"use strict";

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const { scan } = require("../src/content/scan.js");
const { match } = require("../src/content/matcher.js");
const { fillAll } = require("../src/content/fill.js");
const { choose, closest } = require("../src/content/options.js");

function page(body) {
  const dom = new JSDOM(`<body>${body}</body>`, { pretendToBeVisual: true });
  dom.window.CSS = { escape: (s) => String(s) };
  globalThis.CSS = dom.window.CSS;
  return dom.window.document;
}

const FACTS = {
  work_authorized_us: "yes", needs_sponsorship: "no", disability_status: "no", school: "University of Maryland",
  location: "Stony Brook, NY", state: "NY", how_heard: "LinkedIn", full_name: "Sam Seeker", email: "s@example.com", phone: "631-555-0100",
};
const quick = { wait: async () => {} };
const ids = (html) => scan(page(html)).map((d) => d.id);
const select = (id, label, choices) => `<div>
<label for="${id}">${label}</label>
<select id="${id}" required>
<option value="">Select</option>
${choices.map((c) => `<option>${c}</option>`).join("\n")}
</select>
</div>`;
const AUTHORIZED = "Are you legally authorized to work in the United States?";
const LONG = "We are a small team and we care about good work and kind people. ".repeat(7);

test("a list offering a job alert does not turn the step into a job alert box", () => {
  const fields = select("h", "How did you hear about us?*", ["LinkedIn", "Job Alert", "Friend"]) + select("w", `${AUTHORIZED}*`, ["Yes", "No"]);
  assert.deepEqual(ids(`<form>${fields}</form>`), ["h", "w"]);
  assert.deepEqual(ids(`<div>${fields}</div>`), ["h", "w"]);
  assert.deepEqual(ids(`<div><p>Job alert settings are below.</p>${select("x", "Country", ["United States"])}</div>`), ["x"]);
});

test("name, email and phone beside a job alert line are part of the application, with or without a form", () => {
  const short = '<label for="n">Full name*</label><input id="n"><label for="e">Email*</label><input id="e" type="email"><label for="p">Phone*</label><input id="p" type="tel"><button>Continue</button><p>Not ready? Sign up for job alerts</p>';
  assert.deepEqual(ids(`<div>${short}</div>`), ["n", "e", "p"]);
  assert.deepEqual(ids('<form><label for="e">Email*</label><input id="e" type="email" required><button>Next</button><p>Create a job alert</p></form>'), ["e"]);
});

test("the question keeps only itself, never a question from the text above it", async () => {
  const doc = page(`<form><div><p>Do you need visa sponsorship? We cannot offer it. ${LONG}</p><div>${AUTHORIZED}*</div><select id="a"><option></option><option>Yes</option><option>No</option></select></div></form>`);
  const [d] = scan(doc);
  assert.equal(d.label, `${AUTHORIZED}*`);
  await fillAll([d], FACTS, quick);
  assert.equal(doc.getElementById("a").value, "Yes");
});

test("a note saying what the star means does not make a box required", () => {
  for (const note of ["Fields marked * are required.", "* indicates a required field.", "Required fields are marked with *."]) {
    const [long] = scan(page(`<form><div><p>${note} ${LONG}</p><div>Anything to add</div><textarea></textarea></div></form>`));
    assert.equal(long.required, false, note);
    const [short] = scan(page(`<form><div><p>${note}</p><div>Anything to add</div><textarea></textarea></div></form>`));
    assert.equal(short.required, false, note);
  }
});

function oneList(control, opened) {
  const doc = page(`<form><div><label id="l1">${AUTHORIZED}</label>${control}</div></form><div id="portal"></div>`);
  const got = [];
  opened(doc, (list) => {
    for (const o of list.querySelectorAll("li")) o.addEventListener("click", () => got.push(o.textContent));
  });
  return { doc, got };
}

const BUTTON = '<button type="button" id="a" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="l1"></button>';
const COMBO = '<input id="a" role="combobox" aria-expanded="false" aria-labelledby="l1">';

test("a list naming its own active option is the field's list", async () => {
  for (const control of [BUTTON, COMBO]) {
    const { doc, got } = oneList(control, (d, listen) => d.getElementById("a").addEventListener("click", () => {
      d.getElementById("portal").innerHTML = '<ul role="listbox" aria-activedescendant="o1"><li id="o1" role="option">Yes</li><li role="option">No</li></ul>';
      listen(d.getElementById("portal"));
    }));
    await fillAll(scan(doc), FACTS, quick);
    assert.deepEqual(got, ["Yes"]);
  }
});

test("the field's own arrow button naming its list does not take the list away", async () => {
  const doc = page(`<form><div><label for="a">${AUTHORIZED}</label><input id="a" role="combobox" aria-expanded="false"><button type="button" aria-label="toggle" aria-controls="L">v</button></div></form><ul id="L" role="listbox" hidden><li role="option">Yes</li><li role="option">No</li></ul>`);
  const got = [];
  doc.getElementById("a").addEventListener("click", () => { doc.getElementById("L").hidden = false; });
  for (const o of doc.querySelectorAll("li")) o.addEventListener("click", () => got.push(o.textContent));
  await fillAll(scan(doc), FACTS, quick);
  assert.deepEqual(got, ["Yes"]);
});

test("Other is not taken when the list has the saved school under a campus", () => {
  const near = (value, labels) => closest("school", value, labels.map((label) => ({ label })), {});
  assert.equal(near("University of Maryland", ["University of Maryland - College Park", "University of Maryland - Baltimore County", "Towson University", "Other"]), -1);
  assert.equal(near("University of Maryland", ["Towson University", "Other"]), 1);
});

test("an Autofill from resume box does not count as the other resume upload", () => {
  const doc = page('<form><div><label for="x">Autofill from resume</label><input id="x" type="file"></div><div><label for="r">Resume</label><input id="r" type="file"><p>We will automatically populate your details from it.</p></div></form>');
  assert.deepEqual(scan(doc).map((d) => d.siteAutofill), [true, false]);
});

test("a written location preference question is drafted, never given the home address", () => {
  const d = (label, kind) => ({ kind, label, aria: "", name: "", id: "", placeholder: "", autocomplete: "", automation: "" });
  for (const kind of ["textarea", "text"]) {
    for (const label of ["What are your location preferences?*", "Please provide your location preference*"]) {
      assert.deepEqual(match(d(label, kind)), { key: "question", via: "shape" }, `${kind} ${label}`);
    }
  }
  assert.equal(match(d("Location preference*", "textarea")).key, "question");
  assert.equal(match(d("Location preference*", "text")).via, "preference");
});

describe("shared lists that open late", { concurrency: true }, () => {
  for (const [name, control] of [
    ["list buttons", (id) => `<button type="button" id="${id}" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="l${id}"></button>`],
    ["comboboxes", (id) => `<input id="${id}" role="combobox" aria-expanded="false" aria-labelledby="l${id}">`],
  ]) {
    test(`shared lists that open late never answer a sensitive question the wrong way (${name})`, { timeout: 120000 }, async () => {
      const questions = [["a", AUTHORIZED, "Yes"], ["b", "Will you now or in the future require sponsorship?", "No"], ["c", "Do you have a disability?", "No"]];
      for (const delay of [1500, 1800]) {
        const doc = page(`<form>${questions.map(([id, label]) => `<div><label id="l${id}">${label}</label>${control(id)}</div>`).join("")}</form><div id="portal"></div>`);
        const got = {};
        for (const [id] of questions) {
          const box = doc.getElementById(id);
          box.addEventListener("click", () => setTimeout(() => {
            const portal = doc.getElementById("portal");
            portal.innerHTML = '<ul role="listbox"><li role="option">Yes</li><li role="option">No</li></ul>';
            box.setAttribute("aria-expanded", "true");
            for (const o of portal.querySelectorAll("li")) o.addEventListener("click", () => { got[id] = o.textContent; portal.innerHTML = ""; box.setAttribute("aria-expanded", "false"); });
          }, delay));
        }
        const results = await fillAll(scan(doc), FACTS, {});
        await new Promise((resolve) => setTimeout(resolve, 2000));
        questions.forEach(([id, , answer], i) => {
          assert.ok(got[id] === undefined || got[id] === answer, `${delay} ms ${id}: ${got[id]}`);
          if (results[i].status === "filled" || results[i].status === "kept") assert.equal(got[id], answer, `${delay} ms ${id} counted as ${results[i].status}`);
        });
      }
    });
  }
});

test("an open accordion or site menu does not stop a list that never says it opened", async () => {
  for (const control of [BUTTON, COMBO]) {
    const { doc, got } = oneList(control, (d, listen) => d.getElementById("a").addEventListener("click", () => {
      d.getElementById("portal").innerHTML = '<ul role="listbox"><li role="option">Yes</li><li role="option">No</li></ul>';
      listen(d.getElementById("portal"));
    }));
    doc.body.insertAdjacentHTML("afterbegin", '<nav><button type="button" aria-haspopup="true" aria-expanded="true">Menu</button></nav><button type="button" aria-expanded="true">Job description</button><div aria-expanded="true">Section</div>');
    await fillAll(scan(doc), FACTS, quick);
    assert.deepEqual(got, ["Yes"]);
  }
});

test("Other is not taken from the options a list still shows from before the search", async () => {
  const doc = page('<form><label for="s">School*</label><input id="s" role="combobox" aria-autocomplete="list" aria-controls="list"><ul id="list" role="listbox"></ul></form>');
  const box = doc.getElementById("s");
  const list = doc.getElementById("list");
  let picked = "";
  let due = null;
  let waited = 0;
  const put = (labels) => {
    list.innerHTML = labels.map((label) => `<li role="option">${label}</li>`).join("");
    for (const o of list.children) o.addEventListener("click", () => { picked = box.value = o.textContent; list.innerHTML = ""; });
  };
  put(["Aarhus University", "Other"]);
  box.addEventListener("input", () => {
    due = { at: waited + 600, labels: box.value ? ["University of Maryland", "Other"] : ["Aarhus University", "Other"] };
  });
  box.addEventListener("focusout", () => { if (box.value !== picked) box.value = ""; });
  const wait = async (ms) => {
    waited += ms;
    if (due && waited >= due.at) { put(due.labels); due = null; }
  };
  const [result] = await fillAll(scan(doc), FACTS, { wait });
  assert.deepEqual([box.value, result.status], ["University of Maryland", "filled"]);
});

test("every live page script closes WebSockets and reads with the same rule", () => {
  for (const name of ["live.mjs", "batch.mjs", "live-forms.mjs"]) {
    const source = fs.readFileSync(path.join(__dirname, "browser", name), "utf8");
    assert.match(source, /import \{ readsOnly \} from "\.\/reads-only\.mjs"/, name);
    assert.match(source, /context\.routeWebSocket\(/, name);
    assert.doesNotMatch(source, /function (readsOnly|isGraphqlRead)/, name);
  }
});

const YES_NO = "<select id=\"a\"><option></option><option>Yes</option><option>No</option></select>";
const REPEAT = (s) => s.repeat(4);
for (const [name, question, help] of [
  ["a long footnote", "Will you now or in the future require visa sponsorship?*", "* We can only hire people who are legally authorized to work in the United States for this role, and this answer does not change how we read your application. ".repeat(3)],
  ["help with a question of its own", "Will you now or in the future require visa sponsorship?", `Not sure? Being legally authorized to work in the United States on your own is not sponsorship. ${REPEAT("Our team will talk through this with you later in the process and nothing is decided today. ")}`],
  ["a star in its own block", `Will you now or in the future require visa sponsorship to work for us? ${"x y z ".repeat(60)}</div><div>*`, ""],
]) {
  test(`${name} never takes the question's place`, async () => {
    const doc = page(`<form><div><div>${question}</div>${help && `<p>${help}</p>`}${YES_NO}</div></form>`);
    const [d] = scan(doc);
    assert.ok(d.label.startsWith("Will you now or in the future require visa sponsorship"), d.label.slice(0, 80));
    await fillAll([d], FACTS, quick);
    const value = doc.getElementById("a").value;
    assert.ok(value === "No" || (name === "a long footnote" && value === ""), value);
  });
}

test("a hidden menu or the field's own arrow saying open does not block its list", async () => {
  for (const extra of ['<div hidden><button type="button" aria-haspopup="listbox" aria-expanded="true">English</button></div>', ""]) {
    const arrow = extra ? "" : '<button type="button" aria-haspopup="listbox" aria-expanded="true" aria-label="open"></button>';
    const { doc, got } = oneList(`<div>${COMBO}${arrow}</div>`, (d, listen) => d.getElementById("a").addEventListener("click", () => {
      d.getElementById("portal").innerHTML = '<ul role="listbox"><li role="option">Yes</li><li role="option">No</li></ul>';
      listen(d.getElementById("portal"));
    }));
    doc.body.insertAdjacentHTML("afterbegin", extra);
    await fillAll(scan(doc).filter((d) => d.el.id === "a"), FACTS, quick);
    assert.deepEqual(got, ["Yes"]);
  }
});

test("a list directly inside a shadow root is still filled beside another claiming control", async () => {
  const doc = page('<div id="host"></div><div aria-controls="zz"></div>');
  const root = doc.getElementById("host").attachShadow({ mode: "open" });
  root.innerHTML = `<input id="a" role="combobox" aria-expanded="false" aria-label="${AUTHORIZED}">`;
  const got = [];
  root.getElementById("a").addEventListener("click", () => {
    const list = doc.createElement("ul");
    list.setAttribute("role", "listbox");
    list.innerHTML = '<li role="option">Yes</li><li role="option">No</li>';
    doc.body.append(list);
    for (const o of list.children) o.addEventListener("click", () => got.push(o.textContent));
  });
  const [result] = await fillAll(scan(doc), FACTS, quick);
  assert.deepEqual([got, result.status], [["Yes"], "filled"]);
});

test("an acronym in brackets does not hide the saved school, and nothing else does it match", () => {
  const picked = (value, label) => {
    const list = ["Aarhus", label, "Other"].map((l) => ({ label: l }));
    return [choose("school", value, list, {}), closest("school", value, list, {})];
  };
  assert.deepEqual(picked("Massachusetts Institute of Technology", "Massachusetts Institute of Technology (MIT)"), [1, 1]);
  assert.deepEqual(picked("University of California, Los Angeles", "University of California - Los Angeles (UCLA)"), [1, 1]);
  assert.deepEqual(picked("Pennsylvania State University", "Pennsylvania State University - Main Campus"), [-1, -1]);
  assert.equal(picked("Miami University", "Miami University (FL)")[0], -1);
  assert.equal(picked("Columbia College", "Columbia College (SC)")[0], -1);
});

test("an unmarked email-only step with a job alert line keeps its field", () => {
  for (const button of ['<button>Next</button>', '<button>Continue</button>', '<input type="submit" value="Apply">']) {
    assert.deepEqual(ids(`<form><label for="e">Email</label><input id="e" type="email">${button}<p>Create a job alert</p></form>`), ["e"], button);
  }
  assert.deepEqual(ids('<form><label for="e">Email</label><input id="e" type="email"><button>Subscribe</button><p>Create a job alert</p></form>'), []);
});

test("a placeholder is not an answer, whatever its wording", async () => {
  for (const shown of ["Select One", "Select an option", "Choose one", "Please choose"]) {
    const { doc, got } = oneList(`<button type="button" id="a" aria-haspopup="listbox" aria-labelledby="l1">${shown}</button>`, (d, listen) => d.getElementById("a").addEventListener("click", () => {
      d.getElementById("portal").innerHTML = '<ul role="listbox"><li role="option">Yes</li><li role="option">No</li></ul>';
      listen(d.getElementById("portal"));
    }));
    const [result] = await fillAll(scan(doc), FACTS, quick);
    assert.deepEqual([got, result.status], [["Yes"], "filled"], shown);
    const [d] = scan(page(`<input role="combobox" aria-label="${AUTHORIZED}" value="${shown}">`));
    assert.equal(d.filled, false, shown);
  }
});

const SIX = [
  ["a", AUTHORIZED, ["Yes", "No"], "Yes"],
  ["b", "Will you now or in the future require sponsorship?", ["Yes", "No"], "No"],
  ["c", "Gender", ["Male", "Female", "Decline to answer"], "Decline to answer"],
  ["d", "Race", ["White", "Asian", "Decline to answer"], "Asian"],
  ["e", "Veteran status", ["I am a protected veteran", "I am not a protected veteran"], "I am not a protected veteran"],
  ["f", "Do you have a disability?", ["Yes", "No"], "No"],
];

describe("shared lists with no aria-expanded", { concurrency: true }, () => {
  for (const [name, control, opensOn] of [
    ["list buttons", (id) => `<button type="button" id="${id}" aria-haspopup="listbox" aria-labelledby="l${id}"></button>`, "click"],
    ["comboboxes", (id) => `<input id="${id}" role="combobox" aria-labelledby="l${id}">`, "click"],
    ["comboboxes opening on mousedown", (id) => `<input id="${id}" role="combobox" aria-labelledby="l${id}">`, "mousedown"],
  ]) {
    test(`shared lists with no aria-expanded never answer the wrong way (${name})`, { timeout: 170000 }, async () => {
      for (const delay of [600, 1500, 1800]) {
        const doc = page(`<form>${SIX.map(([id, label]) => `<div><label id="l${id}">${label}</label>${control(id)}</div>`).join("")}</form><div id="portal"></div>`);
        const got = {};
        for (const [id, , choices] of SIX) {
          const box = doc.getElementById(id);
          box.addEventListener(opensOn, () => setTimeout(() => {
            const portal = doc.getElementById("portal");
            portal.innerHTML = `<ul role="listbox">${choices.map((c) => `<li role="option">${c}</li>`).join("")}</ul>`;
            for (const o of portal.querySelectorAll("li")) o.addEventListener("click", () => {
              got[id] = o.textContent;
              box[box.tagName === "INPUT" ? "value" : "textContent"] = o.textContent;
              portal.innerHTML = "";
            });
          }, delay));
        }
        const results = await fillAll(scan(doc), { ...FACTS, gender: "declined", race: "asian", hispanic_latino: "no", veteran_status: "not_veteran" }, {});
        await new Promise((resolve) => setTimeout(resolve, 2000));
        SIX.forEach(([id, , , answer], i) => {
          const at = `${delay} ms ${id}: ${results[i].status} ${got[id]}`;
          assert.ok(got[id] === undefined || got[id] === answer, at);
          if (delay === 600) assert.equal(got[id], answer, at);
          if (got[id] === undefined) assert.equal(results[i].status, "needs", at);
          assert.notEqual(results[i].status, "kept", at);
        });
      }
    });
  }
});

for (const [name, beside] of [["beside the field", true], ["at the end of the page, on fields that say they are open", false]]) {
  test(`a list with no options does not leave the later lists blank (options ${name})`, async () => {
    const lists = [["z", "State", null], ...SIX.slice(0, 2), SIX[5]];
    const doc = page(`<form>${lists.map(([id, label]) => `<div><label id="l${id}">${label}</label><button type="button" id="${id}" aria-haspopup="listbox"${beside ? "" : ' aria-expanded="false"'} aria-labelledby="l${id}"></button><div id="own${id}"></div></div>`).join("")}</form><div id="portal"></div>`);
    const got = {};
    for (const [id, , choices] of lists) {
      const box = doc.getElementById(id);
      const popup = doc.getElementById(beside ? `own${id}` : "portal");
      const shut = () => { popup.innerHTML = ""; if (!beside) box.setAttribute("aria-expanded", "false"); };
      box.addEventListener("keydown", (e) => { if (e.key === "Escape") shut(); });
      box.addEventListener("click", () => {
        if (!beside) box.setAttribute("aria-expanded", "true");
        popup.innerHTML = choices ? `<ul role="listbox">${choices.map((c) => `<li role="option">${c}</li>`).join("")}</ul>` : "<p>No options</p>";
        for (const o of popup.querySelectorAll("li")) o.addEventListener("click", () => { got[id] = o.textContent; box.textContent = o.textContent; shut(); });
      });
    }
    const results = await fillAll(scan(doc), FACTS, quick);
    assert.deepEqual(got, { a: "Yes", b: "No", f: "No" });
    assert.deepEqual(results.map((r) => r.status), ["needs", "filled", "filled", "filled"]);
  });
}

test("a very long block of text beside a field is read quickly", () => {
  const start = performance.now();
  scan(page(`<div><p>${"word ".repeat(8000)}</p><div><input id="a"></div></div>`));
  assert.ok(performance.now() - start < 800);
});
