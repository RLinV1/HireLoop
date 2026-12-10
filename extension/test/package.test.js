"use strict";

// scripts/package.mjs builds the Chrome Web Store zip.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const zlib = require("node:zlib");

const root = path.join(__dirname, "..");
const version = require("../package.json").version;

// Read entry names and contents through the central directory.
function readZip(buf) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(eocd >= 0, "end of central directory");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = {};
  for (let i = 0; i < count; i++) {
    assert.equal(buf.readUInt32LE(p), 0x02014b50);
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const n = buf.readUInt16LE(p + 28);
    const m = buf.readUInt16LE(p + 30);
    const k = buf.readUInt16LE(p + 32);
    const lho = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + n);
    const start = lho + 30 + buf.readUInt16LE(lho + 26) + buf.readUInt16LE(lho + 28);
    const raw = buf.subarray(start, start + csize);
    out[name] = method === 8 ? zlib.inflateRawSync(raw) : raw;
    p += 46 + n + m + k;
  }
  return out;
}

test("package.mjs writes a valid Store zip with manifest.json at the root", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pkg-"));
  const run = spawnSync(process.execPath, [path.join(root, "scripts", "package.mjs"), "--out", dir], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  const zipPath = path.join(dir, `hireloop-extension-${version}.zip`);
  const entries = readZip(fs.readFileSync(zipPath));
  const names = Object.keys(entries);

  assert.ok(names.includes("manifest.json"));
  assert.deepEqual(JSON.parse(entries["manifest.json"]), JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8")));
  for (const n of names) {
    assert.ok(!n.includes("\\"), n);
    assert.ok(!/^(test|node_modules|scripts|store|dist)\//.test(n), n);
    assert.ok(!/(^|\/)\./.test(n) && !n.endsWith(".map") && !n.endsWith(".test.js"), n);
    assert.ok(/^(manifest\.json|LICENSE|icons\/|src\/)/.test(n), n);
  }

  const unzip = spawnSync("unzip", ["-t", zipPath], { encoding: "utf8" });
  if (!unzip.error) assert.equal(unzip.status, 0, unzip.stdout);
  const py = spawnSync("python3", ["-I", "-c", "import sys,zipfile; assert zipfile.ZipFile(sys.argv[1]).testzip() is None", zipPath], { encoding: "utf8" });
  if (!py.error) assert.equal(py.status, 0, py.stderr);

  // Reproducible.
  const again = spawnSync(process.execPath, [path.join(root, "scripts", "package.mjs"), "--out", dir], { encoding: "utf8" });
  assert.equal(again.status, 0, again.stderr);
  fs.rmSync(dir, { recursive: true, force: true });
});
