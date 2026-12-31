import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const css = readFileSync(join(import.meta.dirname, "../src/renderer/styles.css"), "utf8");
const [lightCss, darkCss] = css.split("@media (prefers-color-scheme: dark)");

function colors(block: string): Record<string, string> {
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
}

function luminance(color: string): number {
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

const light = colors(lightCss);
const themes = { light, dark: { ...light, ...colors(darkCss) } };

for (const [name, c] of Object.entries(themes)) {
  test(`${name}: words hold 4.5:1 and the focus ring 3:1`, () => {
    const pairs: [string, string, string, number][] = [
      ["button", "#ffffff", c.indigo, 4.5],
      ["hovered button", "#ffffff", c["indigo-dark"], 4.5],
      ["error", c.skip, c.canvas, 4.5],
      ["hint", c.muted, c.canvas, 4.5],
      ["focus ring", c.indigo, c.canvas, 3],
    ];
    const short = pairs
      .map(([what, a, b, least]) => ({ what, ratio: contrast(a, b), least }))
      .filter(({ ratio, least }) => ratio < least)
      .map(({ what, ratio }) => `${what} is ${ratio.toFixed(2)}`);
    assert.deepEqual(short, []);
  });
}

test("light: an edge is the website's card edge, 1.8:1 on a panel", () => {
  assert.equal(light.line, "#bdbdbd");
  assert.ok(contrast(light.line, light.panel) >= 1.8);
});
