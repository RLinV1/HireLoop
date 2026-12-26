import { spawn } from "node:child_process";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import MCR from "monocart-coverage-reports";

import { startModel } from "./model.mjs";
import { REPORT, ROOT, strip } from "./report-options.mjs";

const LOWEST = 80;
const SERVER = path.join(ROOT, "coverage", "server");
const UNIT = path.join(ROOT, "coverage", "unit");

const start = (args, env = {}) =>
  spawn(process.execPath, args, { cwd: ROOT, stdio: "inherit", env: { ...process.env, ...env } });
const ended = (child) => new Promise((resolve) => child.on("exit", (code) => resolve(code ?? 1)));

async function answering(address) {
  for (let tries = 0; tries < 60; tries += 1) {
    if (
      await fetch(address).then(
        (one) => one.ok,
        () => false,
      )
    )
      return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`${address} never answered`);
}

async function addUnitTests(report) {
  for (const name of readdirSync(UNIT)) {
    const { result } = JSON.parse(readFileSync(path.join(UNIT, name), "utf8"));
    const src = pathToFileURL(path.join(ROOT, "src")).href;
    const ours = result.filter(
      (one) => one.url.startsWith(src) && /(?<!\.test)\.ts$/.test(one.url),
    );
    if (ours.length === 0) continue;
    await report.add(
      ours.map((one) => ({ ...one, source: strip(readFileSync(fileURLToPath(one.url), "utf8")) })),
    );
  }
}

const only = process.argv.includes("--unit");
rmSync(path.join(ROOT, "coverage"), { recursive: true, force: true });
let failed = await ended(
  start(["--experimental-strip-types", "--test", "--test-reporter=dot", "src/**/*.test.ts"], {
    NODE_V8_COVERAGE: UNIT,
    SUPABASE_PUBLIC_URL: undefined,
  }),
);
if (!only) {
  const model = await startModel(18901);
  const site = start(["node_modules/next/dist/bin/next", "start", "-p", "3000"], {
    NODE_V8_COVERAGE: SERVER,
  });
  const stopped = ended(site);
  await answering("http://localhost:3000/login");
  failed += await ended(start(["node_modules/@playwright/test/cli.js", "test"]));
  site.kill("SIGTERM");
  await stopped;
  model.close();
}
const report = new MCR(REPORT);
await addUnitTests(report);
if (!only) await report.addFromDir(SERVER);
await report.generate();
const files = JSON.parse(
  readFileSync(path.join(REPORT.outputDir, "coverage-summary.json"), "utf8"),
);
const ours = Object.entries(files).filter(([file]) => file.startsWith("src/"));
const lines = (what) => ours.reduce((sum, [, one]) => sum + one.lines[what], 0);
const percent = (100 * lines("covered")) / lines("total");
console.log(`Website line coverage: ${percent.toFixed(2)}% (at least ${LOWEST}% needed)`);
process.exit(failed > 0 || !(percent >= LOWEST) ? 1 : 0);
