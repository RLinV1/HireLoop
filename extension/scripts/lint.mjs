// Syntax check of every extension script (`npm run lint`). A Node script, not a
// shell loop in package.json, because `&&` and `for ... do` break on Windows
// (root CLAUDE.md, Cross-platform).
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const inFolder = (folder, extension) =>
  readdirSync(path.join(root, folder))
    .filter((name) => name.endsWith(extension))
    .map((name) => path.join(folder, name));

const files = [
  path.join("src", "background.js"),
  ...inFolder(path.join("src", "popup"), ".js"),
  path.join("src", "queue.js"),
  ...inFolder(path.join("src", "web"), ".js"),
  ...inFolder(path.join("src", "content"), ".js"),
  ...inFolder(path.join("src", "shared"), ".js"),
  ...inFolder(path.join("test", "browser"), ".mjs"),
  ...inFolder(path.join("test", "browser", "film"), "js"),
  ...inFolder("scripts", ".mjs"),
];

let failed = 0;
for (const file of files) {
  const run = spawnSync(process.execPath, ["--check", path.join(root, file)], { stdio: "inherit" });
  if (run.status !== 0) failed += 1;
}
if (failed) {
  console.error(`${failed} of ${files.length} files failed the syntax check.`);
  process.exit(1);
}
console.log(`${files.length} files pass the syntax check.`);
