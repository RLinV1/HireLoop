import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const asIs = (text) => text;
const asModule = (text) => `const contract = ${text.trimEnd()} as const;\n\nexport default contract;\n`;
const asSwift = (name) => (text) => `let ${name} = #"""\n${text.trimEnd()}\n"""#\n`;

const COPIES = [
  ["app-contract.json", "backend/data/app-contract.json", asIs],
  ["app-contract.json", "frontend/src/lib/app-contract.ts", asModule],
  ["app-contract.json", "android/core/src/main/resources/app-contract.json", asIs],
  ["parity-cases.json", "android/core/src/test/resources/parity-cases.json", asIs],
  ["app-contract.json", "ios/HireLoopCore/Sources/HireLoopCore/BundledContract.swift", asSwift("bundledContract")],
  ["parity-cases.json", "ios/HireLoopCore/Tests/HireLoopCoreTests/ParityCases.swift", asSwift("parityCases")],
];

const check = process.argv.includes("--check");
const behind = [];
for (const [from, to, render] of COPIES) {
  const source = readFileSync(path.join(root, "shared", from), "utf8").replaceAll("\r\n", "\n");
  JSON.parse(source);
  const wanted = render(source);
  const target = path.join(root, ...to.split("/"));
  let current = null;
  try {
    current = readFileSync(target, "utf8").replaceAll("\r\n", "\n");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  if (current === wanted) continue;
  behind.push(to);
  if (check) continue;
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, wanted);
}

if (check && behind.length > 0) {
  console.error(`These copies differ from shared/. Run: node shared/sync.mjs\n${behind.join("\n")}`);
  process.exitCode = 1;
} else {
  console.log(behind.length > 0 ? `Updated:\n${behind.join("\n")}` : "Every copy matches shared/.");
}
