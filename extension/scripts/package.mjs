// Builds the Chrome Web Store zip: node scripts/package.mjs [--out <dir>]
// Node standard library only. The zip is reproducible (sorted names, fixed timestamps).
import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function fail(msg) {
  console.error(`package: ${msg}`);
  process.exit(1);
}

function parseOut(argv) {
  const i = argv.indexOf("--out");
  if (i === -1) return path.join(root, "dist");
  if (!argv[i + 1]) fail("--out needs a directory");
  return path.resolve(argv[i + 1]);
}

function readJson(file) {
  return JSON.parse(readFileSync(path.join(root, file), "utf8"));
}

function checkManifest(manifest, pkg) {
  const errors = [];
  if (manifest.manifest_version !== 3) errors.push("manifest_version must be 3");
  if (typeof manifest.name !== "string" || !manifest.name || manifest.name.length > 75) {
    errors.push("name is required and must be at most 75 characters");
  }
  if (typeof manifest.description !== "string" || !manifest.description || manifest.description.length > 132) {
    errors.push("description is required and must be at most 132 characters");
  }
  if (!/^\d+(\.\d+){0,3}$/.test(String(manifest.version))) {
    errors.push(`version "${manifest.version}" must look like 1, 1.2, 1.2.3 or 1.2.3.4`);
  }
  if (manifest.version !== pkg.version) {
    errors.push(`manifest version ${manifest.version} differs from package.json version ${pkg.version}`);
  }
  if (errors.length) fail("manifest check failed:\n  - " + errors.join("\n  - "));
}

// Zip entry names (forward slashes) of every file the Store build ships.
function collect() {
  const files = [];
  const skip = (name) => name.startsWith(".") || name.endsWith(".map") || name.endsWith(".test.js");
  const walk = (rel) => {
    for (const name of readdirSync(path.join(root, rel)).sort()) {
      if (skip(name)) continue;
      const next = `${rel}/${name}`;
      if (statSync(path.join(root, next)).isDirectory()) walk(next);
      else files.push(next);
    }
  };
  for (const top of ["manifest.json", "LICENSE"]) {
    if (existsSync(path.join(root, top))) files.push(top);
  }
  for (const dir of ["icons", "src"]) {
    if (existsSync(path.join(root, dir))) walk(dir);
  }
  return files.sort();
}

function referencedPaths(m) {
  const refs = [];
  const add = (p) => typeof p === "string" && refs.push(p);
  Object.values(m.icons ?? {}).forEach(add);
  const a = m.action ?? {};
  add(a.default_popup);
  add(m.side_panel?.default_path);
  if (typeof a.default_icon === "string") add(a.default_icon);
  else Object.values(a.default_icon ?? {}).forEach(add);
  add(m.background?.service_worker);
  for (const cs of m.content_scripts ?? []) {
    (cs.js ?? []).forEach(add);
    (cs.css ?? []).forEach(add);
  }
  for (const war of m.web_accessible_resources ?? []) {
    (war.resources ?? []).forEach(add);
  }
  add(m.options_page);
  add(m.options_ui?.page);
  return refs;
}

function globToRegex(g) {
  const re = g.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
  return new RegExp(`^${re}$`);
}

function checkReferences(manifest, files) {
  const set = new Set(files);
  const missing = referencedPaths(manifest).filter((p) => {
    const clean = p.replace(/^\//, "");
    if (/[*?]/.test(clean)) {
      const re = globToRegex(clean);
      return !files.some((f) => re.test(f));
    }
    return !set.has(clean);
  });
  if (missing.length) fail("manifest references files that are not in the package:\n  - " + missing.join("\n  - "));
}

const REMOTE_CODE = [
  [/<script\b[^>]*\bsrc\s*=\s*["']?(?:https?:)?\/\//i, "remote <script src>"],
  [/importScripts\s*\(\s*["'`]\s*(?:https?:)?\/\//, "importScripts of a remote URL"],
  [/\bimport\s*\(\s*["'`]\s*https?:/, "import() of a remote URL"],
  [/\bimport\s[^;\n]*from\s*["']https?:/, "import of a remote URL"],
  [/(?<![\w.$])eval\s*\(/, "eval("],
  [/\bnew\s+Function\s*\(/, "new Function("],
];

function checkNoRemoteCode(files) {
  const hits = [];
  for (const f of files) {
    if (!/\.(js|mjs|cjs|html?)$/.test(f)) continue;
    const text = readFileSync(path.join(root, f), "utf8");
    for (const [re, label] of REMOTE_CODE) if (re.test(text)) hits.push(`${f}: ${label}`);
  }
  if (hits.length) fail("remote or dynamic code is banned by the Store:\n  - " + hits.join("\n  - "));
}

// --- minimal ZIP writer ---
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  if (typeof zlib.crc32 === "function") return zlib.crc32(buf) >>> 0;
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const DOS_TIME = 0; // 00:00:00
const DOS_DATE = (0 << 9) | (1 << 5) | 1; // 1980-01-01

function buildZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, "utf8");
    const deflated = zlib.deflateRawSync(data, { level: 9 });
    const useDeflate = deflated.length < data.length;
    const body = useDeflate ? deflated : data;
    const method = useDeflate ? 8 : 0;
    const crc = crc32(data);

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6); // UTF-8 names
    lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(DOS_TIME, 10);
    lh.writeUInt16LE(DOS_DATE, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(body.length, 18);
    lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    locals.push(lh, nameBuf, body);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE((3 << 8) | 20, 4); // made by Unix, v2.0
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(method, 10);
    ch.writeUInt16LE(DOS_TIME, 12);
    ch.writeUInt16LE(DOS_DATE, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(body.length, 20);
    ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt32LE(((0o100644 << 16) >>> 0), 38);
    ch.writeUInt32LE(offset, 42);
    centrals.push(ch, nameBuf);

    offset += lh.length + nameBuf.length + body.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

function main() {
  const outDir = parseOut(process.argv.slice(2));
  const manifest = readJson("manifest.json");
  const pkg = readJson("package.json");
  checkManifest(manifest, pkg);
  const files = collect();
  checkReferences(manifest, files);
  checkNoRemoteCode(files);

  const entries = files.map((name) => ({ name, data: readFileSync(path.join(root, name)) }));
  const zip = buildZip(entries);
  mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `hireloop-extension-${manifest.version}.zip`);
  writeFileSync(outFile, zip);
  console.log(`${outFile}\n${files.length} files, ${zip.length} bytes (${(zip.length / 1024).toFixed(1)} KiB)`);
}

main();
