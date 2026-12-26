import { spawn } from "node:child_process";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import MCR from "monocart-coverage-reports";

import { startFailing } from "./failing.mjs";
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

async function drawAgain(site) {
  const { routes, preview } = JSON.parse(
    readFileSync(path.join(ROOT, ".next", "prerender-manifest.json"), "utf8"),
  );
  let drawn = 0;
  for (const route of Object.keys(routes)) {
    const answer = await fetch(site + route, {
      headers: { "x-prerender-revalidate": preview.previewModeId },
    });
    await answer.arrayBuffer();
    if (answer.headers.get("x-nextjs-cache") === "REVALIDATED") drawn += 1;
  }
  console.log(`Drew ${drawn} of ${Object.keys(routes).length} prerendered pages again`);
  if (drawn === 0) throw new Error("No prerendered page was drawn again");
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
  const noSaves = await startFailing(18902, { reads: true });
  const noReads = await startFailing(18903, { reads: false });
  const serve = (port, env) =>
    start(["node_modules/next/dist/bin/next", "start", "-p", port], {
      NODE_V8_COVERAGE: SERVER,
      ...env,
    });
  const sites = [
    serve("3000"),
    serve("3001", { API_URL: "http://127.0.0.1:18902" }),
    serve("3002", { API_URL: "http://127.0.0.1:18903" }),
  ];
  const stopped = Promise.all(sites.map(ended));
  for (const port of [3000, 3001, 3002]) await answering(`http://localhost:${port}/login`);
  await drawAgain("http://localhost:3000");
  failed += await ended(start(["node_modules/@playwright/test/cli.js", "test"]));
  for (const site of sites) site.kill("SIGTERM");
  await stopped;
  for (const server of [model, noSaves, noReads]) server.close();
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
