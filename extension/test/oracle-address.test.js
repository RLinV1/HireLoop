"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillPage } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");

const PLACES = [
  ["10001", "New York", "New York", "NY"],
  ["10458", "Bronx", "Bronx", "NY"],
  ["11201", "Brooklyn", "Kings", "NY"],
  ["11354", "Flushing", "Queens", "NY"],
  ["10301", "Staten Island", "Richmond", "NY"],
  ["14201", "Buffalo", "Erie", "NY"],
  ["60601", "Chicago", "Cook", "IL"],
  ["60411", "Chicago Heights", "Cook", "IL"],
  ["90012", "Los Angeles", "Los Angeles", "CA"],
  ["90401", "Santa Monica", "Los Angeles", "CA"],
  ["94103", "San Francisco", "San Francisco", "CA"],
  ["97201", "Portland", "Multnomah", "OR"],
  ["04101", "Portland", "Cumberland", "ME"],
  ["62701", "Springfield", "Sangamon", "IL"],
  ["65806", "Springfield", "Greene", "MO"],
  ["80010", "Aurora", "Adams", "CO"],
  ["80012", "Aurora", "Arapahoe", "CO"],
  ["70112", "New Orleans", "Orleans", "LA"],
  ["63101", "St. Louis", "St. Louis City", "MO"],
  ["20001", "Washington", "District of Columbia", "DC"],
];

function addressForm() {
  const boxes = [["city", "City", 1], ["state", "State", 3], ["zip", "Postal Code", 0], ["county", "County", 2]];
  const { document, window } = new JSDOM(`<form>${boxes.map(([id, label]) => `<label for="${id}">${label} *</label><input id="${id}" class="cx-select-input" role="combobox" aria-required="true" aria-expanded="false" aria-controls="${id}-list"><div id="${id}-list" role="listbox"></div>`).join("")}</form>`, { pretendToBeVisual: true }).window.document.defaultView;
  const held = {};
  const below = { state: ["county", "city", "zip"], county: ["city", "zip"], city: ["zip"], zip: [] };
  const above = { zip: ["zip", "city", "county", "state"], city: ["city", "county", "state"], county: ["county", "state"], state: ["state"] };
  const column = Object.fromEntries(boxes.map(([id, , at]) => [id, at]));
  const show = () => boxes.forEach(([id]) => { document.getElementById(id).value = held[id] || ""; });
  for (const [id] of boxes) {
    const input = document.getElementById(id);
    const list = document.getElementById(`${id}-list`);
    const open = (on) => {
      input.setAttribute("aria-expanded", String(on));
      list.innerHTML = "";
      if (!on) return;
      const typed = input.value.toLowerCase();
      const seen = new Set();
      for (const place of PLACES.filter((p) => p[column[id]].toLowerCase().startsWith(typed))) {
        const label = above[id].map((k) => place[column[k]]).join(", ");
        if (seen.has(label)) continue;
        seen.add(label);
        const option = document.createElement("div");
        option.setAttribute("role", "option");
        option.textContent = label;
        option.addEventListener("click", () => {
          for (const k of below[id]) held[k] = "";
          for (const k of above[id]) held[k] = place[column[k]];
          open(false);
          show();
        });
        list.append(option);
      }
    };
    input.addEventListener("input", () => window.setTimeout(() => open(true), 3));
    input.addEventListener("blur", () => { open(false); show(); });
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (input.getAttribute("aria-expanded") === "true") open(false);
      else {
        held[id] = "";
        show();
      }
    });
  }
  return { document, window };
}

async function fillAddress(location, answers) {
  const data = sampleData();
  data.profile.location = location;
  Object.assign(data.answers, { address_city: null, postal_code: null, county: null }, answers);
  const { document, window } = addressForm();
  const results = await fillPage(() => scan(document), buildFacts(data), { wait: () => new Promise((r) => window.setTimeout(r, 6)) });
  const value = (id) => document.getElementById(id).value;
  return { said: [value("zip"), value("city"), value("county"), value("state")], status: Object.fromEntries(results.map((r) => [r.d.el.id, r.status])) };
}

for (const place of PLACES) {
  const [postal_code, city, county, state] = place;
  test(`${city}, ${state} ${postal_code}: the whole address is filled`, async () => {
    assert.deepEqual((await fillAddress(`${city}, ${state}`, { postal_code })).said, place);
  });
  test(`${city}, ${state} ${postal_code}: with the county saved`, async () => {
    assert.deepEqual((await fillAddress(`${city}, ${state}`, { postal_code, county })).said, place);
  });
}

for (const [location, address_city, postal_code, place] of [
  ["New York, NY", "Brooklyn", "11201", PLACES[2]],
  ["New York, NY", "Flushing", "11354", PLACES[3]],
  ["Los Angeles, CA", "Santa Monica", "90401", PLACES[9]],
  ["Chicago, IL", "Chicago Heights", "60411", PLACES[7]],
]) {
  test(`someone whose location is ${location} and who lives in ${address_city} gets ${address_city}`, async () => {
    assert.deepEqual((await fillAddress(location, { address_city, postal_code })).said, place);
  });
}

test("with no city saved, the location's city is used", async () => {
  assert.deepEqual((await fillAddress("New York, NY", { postal_code: "10001" })).said, PLACES[0]);
});
