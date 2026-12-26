// Builds the app into dist/: the main process and the preload script as
// CommonJS for Electron, the window's script for the browser, and the
// window's static files copied as they are. Node standard library and
// esbuild only; paths through node:path so it runs the same on Windows.
import { cpSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const dist = path.join(root, "dist");
const src = path.join(root, "src");

rmSync(dist, { recursive: true, force: true });
mkdirSync(path.join(dist, "renderer"), { recursive: true });

const common = {
  bundle: true,
  sourcemap: process.env.HIRELOOP_COVERAGE ? "inline" : false,
  legalComments: "none",
  logLevel: "warning",
};

await build({
  ...common,
  entryPoints: [path.join(src, "main", "main.ts")],
  outfile: path.join(dist, "main.js"),
  platform: "node",
  format: "cjs",
  target: "node22",
  external: ["electron"],
});
await build({
  ...common,
  entryPoints: [path.join(src, "preload", "preload.ts")],
  outfile: path.join(dist, "preload.js"),
  platform: "node",
  format: "cjs",
  target: "node22",
  external: ["electron"],
});
await build({
  ...common,
  entryPoints: [path.join(src, "renderer", "app.ts")],
  outfile: path.join(dist, "renderer", "app.js"),
  platform: "browser",
  format: "iife",
  target: "chrome130",
});
for (const file of ["index.html", "styles.css", "icon.svg"]) {
  cpSync(path.join(src, "renderer", file), path.join(dist, "renderer", file));
}
cpSync(path.join(src, "tray"), path.join(dist, "tray"), { recursive: true });
console.log("Built desktop/dist");
