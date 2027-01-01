import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const SRC = join(import.meta.dirname, "..");

function tokens(file: string): Map<string, string> {
  const css = readFileSync(join(SRC, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  return new Map([...css.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

const light = tokens("shared-ui/tokens.css");
const themes = { light, dark: new Map([...light, ...tokens("app/theme-dark.css")]) };

function hex(theme: Map<string, string>, name: string): string {
  const value = theme.get(name);
  assert.ok(value, `${name} is not a token`);
  const inner = value.match(/^var\((--[\w-]+)\)$/);
  return inner ? hex(theme, inner[1]) : value;
}

function luminance(color: string): number {
  assert.match(color, /^#[0-9a-f]{6}$/i, color);
  const [r, g, b] = [1, 3, 5].map((at) => {
    const v = parseInt(color.slice(at, at + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

const GROUNDS = ["--color-panel", "--color-app"];

const WORDS: [string, string[]][] = [
  ["--color-ink", GROUNDS],
  ["--color-ink-muted", GROUNDS],
  ["--color-ink-meta", [...GROUNDS, "--color-well", "--color-hover"]],
  ["--text-color-brand", [...GROUNDS, "--color-well", "--color-brand-tint"]],
  ["--text-color-brand-hover", [...GROUNDS, "--color-brand-tint"]],
  ["--color-brand-ink", [...GROUNDS, "--color-brand-tint"]],
  ["--text-color-positive-ink", [...GROUNDS, "--color-positive-tint"]],
  ["--text-color-danger", [...GROUNDS, "--color-danger-tint"]],
  ["--color-warning", [...GROUNDS, "--color-warning-tint"]],
  ["--text-color-advanced", [...GROUNDS, "--color-advanced-tint"]],
];

const FILLS_UNDER_WHITE_WORDS = [
  "--color-brand",
  "--color-brand-hover",
  "--color-brand-active",
  "--color-positive-ink",
  "--color-positive-hover",
  "--color-positive-active",
  "--color-danger",
];

for (const [name, theme] of Object.entries(themes)) {
  test(`${name}: words hold 4.5:1 on what they sit on`, () => {
    const short = WORDS.flatMap(([word, grounds]) =>
      grounds
        .map((ground) => ({ ground, ratio: contrast(hex(theme, word), hex(theme, ground)) }))
        .filter(({ ratio }) => ratio < 4.5)
        .map(({ ground, ratio }) => `${word} on ${ground} is ${ratio.toFixed(2)}`),
    );
    assert.deepEqual(short, []);
  });

  test(`${name}: white words hold 4.5:1 on a filled button`, () => {
    const short = FILLS_UNDER_WHITE_WORDS.map((fill) => ({
      fill,
      ratio: contrast("#ffffff", hex(theme, fill)),
    }))
      .filter(({ ratio }) => ratio < 4.5)
      .map(({ fill, ratio }) => `white on ${fill} is ${ratio.toFixed(2)}`);
    assert.deepEqual(short, []);
  });

  test(`${name}: a focus ring and a field's edge hold 3:1`, () => {
    for (const edge of ["--color-brand-ring", "--color-border-control"]) {
      for (const ground of GROUNDS) {
        const ratio = contrast(hex(theme, edge), hex(theme, ground));
        assert.ok(ratio >= 3, `${edge} on ${ground} is ${ratio.toFixed(2)}`);
      }
    }
  });
}

test("dark: words stand well clear of the cards and rows they sit on", () => {
  const floors: [string, string, number][] = [
    ["--color-ink", "--color-panel", 15],
    ["--color-ink-muted", "--color-panel", 12],
    ["--color-ink-meta", "--color-panel", 9],
    ["--color-ink-meta", "--color-well", 7],
    ["--color-ink-meta", "--color-hover", 7],
    ["--text-color-brand", "--color-panel", 7],
    ["--text-color-positive-ink", "--color-panel", 7],
    ["--text-color-danger", "--color-panel", 7],
    ["--color-warning", "--color-panel", 7],
    ["--text-color-advanced", "--color-panel", 7],
  ];
  assert.deepEqual(short(floors), []);
});

test("dark: a card, a row and an edge can be told from what is behind them", () => {
  const floors: [string, string, number][] = [
    ["--color-panel", "--color-app", 1.15],
    ["--color-well", "--color-panel", 1.15],
    ["--color-hover", "--color-well", 1.15],
    ["--color-selected", "--color-hover", 1.15],
    ["--color-border", "--color-panel", 1.6],
    ["--color-border-subtle", "--color-panel", 1.6],
    ["--color-border-surface", "--color-panel", 2],
    ["--color-border-strong", "--color-well", 1.6],
    ["--color-streak-1", "--color-streak-0", 1.15],
  ];
  assert.deepEqual(short(floors), []);
});

test("light: a card's edge and a rule can be seen, and stay soft", () => {
  const ranges: [string, string, number, number][] = [
    ["--color-border", "--color-panel", 1.45, 1.6],
    ["--color-border-subtle", "--color-panel", 1.45, 1.6],
    ["--color-border-surface", "--color-panel", 1.8, 2],
    ["--color-border-surface", "--color-app", 1.75, 2],
    ["--color-border-surface", "--color-well", 1.65, 2],
  ];
  assert.deepEqual(
    short(
      ranges.map(([mark, ground, least]) => [mark, ground, least]),
      light,
    ),
    [],
  );
  for (const [mark, ground, , most] of ranges)
    assert.ok(contrast(hex(light, mark), hex(light, ground)) <= most, `${mark} on ${ground}`);
});

test("light: a day with no application stays fainter than a rule", () => {
  const empty = contrast(hex(light, "--color-streak-0"), hex(light, "--color-panel"));
  assert.ok(empty < contrast(hex(light, "--color-border-subtle"), hex(light, "--color-panel")));
});

test("both themes draw an edge around Home's tiles", () => {
  for (const [name, theme] of Object.entries(themes))
    assert.match(theme.get("--shadow-tile") ?? "", /^0 0 0 1px /, name);
});

function short(floors: [string, string, number][], theme = themes.dark): string[] {
  return floors
    .map(([mark, ground, floor]) => ({
      mark,
      ground,
      floor,
      ratio: contrast(hex(theme, mark), hex(theme, ground)),
    }))
    .filter(({ ratio, floor }) => ratio < floor)
    .map(
      ({ mark, ground, floor, ratio }) =>
        `${mark} on ${ground} is ${ratio.toFixed(2)}, under ${floor}`,
    );
}

test("dark: a skipped step's white dash holds 3:1 on its badge", () => {
  assert.ok(contrast("#ffffff", hex(themes.dark, "--color-ink-faint")) >= 3);
});
