// Checks that every file Release Please bumps holds the same version as
// .release-please-manifest.json. Node standard library only.
// Run from the repo root: node .github/scripts/check-version.mjs
import { readFileSync } from "node:fs";
import path from "node:path";

const read = (file) => JSON.parse(readFileSync(path.resolve(file), "utf8"));
const expected = read(".release-please-manifest.json")["."];
const config = read("release-please-config.json");

const lookup = (json, jsonpath) => {
  if (jsonpath === "$.version") return json.version;
  if (jsonpath === "$.packages[''].version")
    return json.packages?.[""]?.version;
  throw new Error(`unknown jsonpath ${jsonpath}`);
};

const marked = (file) =>
  readFileSync(path.resolve(file), "utf8")
    .split("\n")
    .filter((line) => line.includes("x-release-please-version"))
    .map((line) => line.match(/\d+\.\d+\.\d+/)?.[0]);

const checks = [
  { path: "package.json", jsonpath: "$.version" },
  ...config.packages["."]["extra-files"],
];
const wrong = checks
  .flatMap((c) =>
    c.type === "generic"
      ? marked(c.path).map((found) => ({ ...c, found }))
      : [{ ...c, found: lookup(read(c.path), c.jsonpath) }],
  )
  .filter((c) => c.found !== expected);

const whatsNew = "frontend/src/lib/whats-new.json";
const newest = read(whatsNew)[0].version;
if (newest !== expected)
  wrong.push({ path: whatsNew, jsonpath: "$[0].version", found: newest });

if (wrong.length) {
  console.error(
    `Version ${expected} expected (.release-please-manifest.json). Found:`,
  );
  for (const w of wrong)
    console.error(`  ${w.path} ${w.jsonpath ?? "marked line"} = ${w.found}`);
  process.exit(1);
}
console.log(`All ${checks.length + 1} version fields are ${expected}.`);
