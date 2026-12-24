// Starts the packaged app from release/ with HIRELOOP_DESKTOP_SMOKE=1: it
// opens its window, loads its own page through the app's protocol, and
// quits saying "HireLoop desktop ready". That checks what the unpackaged
// tests can't: the app.asar, the fuses and the packaged paths. Node
// standard library only.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const release = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "release");

// `npm run smoke -- <path> [args...]` starts that file instead (the installed
// .deb's /opt/HireLoop/hireloop, or an AppImage with --appimage-extract-and-run).
// HIRELOOP_SMOKE_EXPECT_KEPT=1 also fails unless the app kept the session in
// the system's store (CI's Linux keyring run).
const [given, ...givenArgs] = process.argv.slice(2);

function executable() {
  if (given) return path.resolve(given);
  const dirs = existsSync(release) ? readdirSync(release) : [];
  if (process.platform === "darwin") {
    const dir = dirs.find((d) => d === `mac-${process.arch}`) ?? dirs.find((d) => d === "mac");
    return dir && path.join(release, dir, "HireLoop.app", "Contents", "MacOS", "HireLoop");
  }
  if (process.platform === "win32") {
    const dir = process.arch === "arm64" ? "win-arm64-unpacked" : "win-unpacked";
    return path.join(release, dir, "HireLoop.exe");
  }
  return path.join(release, "linux-unpacked", "hireloop");
}

const exe = executable();
if (!exe || !existsSync(exe)) {
  console.error(`No packaged app in ${release}. Run npm run dist first.`);
  process.exit(1);
}
const data = mkdtempSync(path.join(os.tmpdir(), "hireloop-smoke-"));
const args = [...givenArgs, ...(process.getuid?.() === 0 ? ["--no-sandbox"] : [])];
const child = spawn(exe, args, {
  env: { ...process.env, HIRELOOP_DESKTOP_SMOKE: "1", HIRELOOP_DESKTOP_USER_DATA: data },
  stdio: ["ignore", "pipe", "inherit"],
});
let out = "";
child.stdout.on("data", (d) => {
  out += d;
  process.stdout.write(d);
});
const timer = setTimeout(() => {
  console.error("The packaged app didn't finish in 90 seconds.");
  child.kill();
}, 90_000);
child.on("exit", (code) => {
  clearTimeout(timer);
  rmSync(data, { recursive: true, force: true });
  if (process.env.HIRELOOP_SMOKE_EXPECT_KEPT === "1" && !out.includes("session kept")) {
    console.error("The app didn't keep the session in the system's store.");
    process.exit(1);
  }
  if (code === 0 && out.includes("HireLoop desktop ready")) {
    console.log(`Packaged app OK: ${exe}`);
    process.exit(0);
  }
  console.error(`The packaged app exited with ${code}.`);
  process.exit(1);
});
