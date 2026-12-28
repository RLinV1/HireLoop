"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const onTheWebsite = ["submit for me", "submit without review", "create accounts for me"];
const inChrome = ["site access:"];

test("the privacy policy names only buttons and settings that exist", () => {
  const shown = files(path.join(root, "src")).filter((f) => /\.(js|html)$/.test(f))
    .map((f) => fs.readFileSync(f, "utf8")).join("\n").replace(/\s+/g, " ").toLowerCase();
  const policy = fs.readFileSync(path.join(root, "PRIVACY.md"), "utf8");
  const named = [...policy.matchAll(/\*\*([^*]+)\*\*/g)].map((m) => m[1].replace(/\s+/g, " ").toLowerCase());
  assert.ok(named.length > 5);
  const known = [...onTheWebsite, ...inChrome];
  assert.deepEqual(named.filter((name) => !known.includes(name) && !shown.includes(name)), []);
});
