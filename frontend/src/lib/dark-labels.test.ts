import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

/**
 * A fill that turns light in the dark theme never carries a fixed white
 * label. `--color-ink` is near black in light and near white in dark
 * (app/theme-dark.css), so `bg-ink` with `text-white` or `text-on-brand`
 * printed white on white there: the Home page's Waiting tooltip did
 * (2026-12-24). The inverted surface is `bg-inverse text-on-inverse`, which
 * flips with the theme. The design kit is a page for developers, so it is
 * left out.
 */
const SRC = fileURLToPath(new URL("..", import.meta.url));
const LEFT_OUT = [`app${sep}design-kit${sep}`];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.name.endsWith(".tsx") ? [path] : [];
  });
}

const FLIPPING_FILL = /(?<![\w:-])bg-ink(?![\w/-])/;
const FIXED_WHITE = /(?<![\w:-])text-(white|on-brand)(?![\w/-])/;

test("no fill that turns light in dark mode carries a fixed white label", () => {
  const found = sourceFiles(SRC).flatMap((path) => {
    const name = relative(SRC, path);
    if (LEFT_OUT.some((folder) => name.startsWith(folder))) return [];
    return readFileSync(path, "utf8")
      .split("\n")
      .flatMap((line, at) =>
        FLIPPING_FILL.test(line) && FIXED_WHITE.test(line) ? [`${name}:${at + 1}`] : [],
      );
  });
  assert.deepEqual(found, []);
});

test("the check finds the pairing it is for", () => {
  assert.ok(FLIPPING_FILL.test('"bg-ink text-white"') && FIXED_WHITE.test('"bg-ink text-white"'));
  assert.ok(!FLIPPING_FILL.test('"bg-ink/5 bg-ink-faint hover:bg-ink"'));
  assert.ok(!FIXED_WHITE.test('"text-white/80 hover:text-white"'));
});

test("every page follows the theme and none opts out", () => {
  const found = sourceFiles(SRC).filter((path) =>
    readFileSync(path, "utf8").includes("data-light-only"),
  );
  assert.deepEqual(found, []);
});

test("the landing pages draw their surfaces with tokens", () => {
  const found = sourceFiles(join(SRC, "app", "(landing)")).flatMap((path) =>
    readFileSync(path, "utf8")
      .split("\n")
      .flatMap((line, at) =>
        /(?<![\w-])bg-white(?![\w-])/.test(line) ? [`${relative(SRC, path)}:${at + 1}`] : [],
      ),
  );
  assert.deepEqual(found.map((place) => place.split(sep).at(-1)?.split(":")[0]).sort(), [
    "favicon-logo.tsx",
    "tracker.tsx",
  ]);
});

test("a company's logo sits on white in both themes, so dark lettering on a see-through logo shows", () => {
  const tile = readFileSync(join(SRC, "components", "company-logo.tsx"), "utf8");
  assert.match(tile, /"border-border-subtle [^"]*\bbg-white\b/);
  assert.doesNotMatch(tile, /\bbg-panel\b/);
});
