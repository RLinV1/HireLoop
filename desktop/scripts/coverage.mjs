import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const env = { ...process.env, HIRELOOP_COVERAGE: "1" };
const c8 = path.join(root, "node_modules", "c8", "bin", "c8.js");
const playwright = path.join(root, "node_modules", "@playwright", "test", "cli.js");

const run = (...args) => {
  const { status } = spawnSync(process.execPath, args, { cwd: root, env, stdio: "inherit" });
  if (status !== 0) process.exit(status ?? 1);
};

run(path.join(root, "scripts", "build.mjs"));
run(
  c8,
  "--reporter=none",
  process.execPath,
  "--test",
  "--experimental-strip-types",
  "--no-warnings=ExperimentalWarning",
  "test/*.test.ts",
);
run(c8, "--clean=false", "--check-coverage", "--lines=80", process.execPath, playwright, "test");
