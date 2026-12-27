import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (file) => readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");

function themes(css) {
  const at = css.indexOf("@media (prefers-color-scheme: dark)");
  assert.ok(at > 0);
  const tokens = (block) =>
    Object.fromEntries([...block.matchAll(/--([a-z-]+): (#[0-9a-f]{3,6})\b/g)].map((m) => [m[1], m[2]]));
  const light = tokens(css.slice(0, at));
  return { light, dark: { ...light, ...tokens(css.slice(at)) } };
}

function luminance(hex) {
  const full = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join("") : hex.slice(1);
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const SCREENS = {
  "content/panel.js": [
    ["ink", "panel"], ["ink", "hover"], ["ink", "note"], ["muted", "panel"], ["muted", "off"], ["muted", "note"],
    ["link", "panel"], ["link-hover", "panel"], ["link-hover", "tint"], ["link-hover", "note"],
    ["good", "panel"], ["good", "good-tint"], ["muted", "good-tint"],
    ["bad", "panel"], ["bad", "bad-tint"], ["muted", "bad-tint"],
    ["ask", "ask-tint"], ["muted", "ask-tint"], ["warn", "panel"], ["danger", "panel"],
  ],
  "popup/popup.css": [
    ["ink", "panel"], ["ink", "well"], ["ink", "tint"], ["muted", "panel"], ["muted", "well"], ["muted", "off"],
    ["link", "panel"], ["link", "well"], ["link-hover", "panel"], ["link-hover", "tint"], ["danger", "tint"],
  ],
};

for (const [file, pairs] of Object.entries(SCREENS)) {
  test(`words in ${file} hold 4.5:1 in the light and dark themes`, () => {
    for (const [name, colors] of Object.entries(themes(read(file)))) {
      for (const [words, ground] of pairs)
        assert.ok(contrast(colors[words], colors[ground]) >= 4.5, `${name}: ${words} on ${ground}`);
      for (const fill of ["brand", "brand-dark"])
        assert.ok(contrast("#fff", colors[fill]) >= 4.5, `${name}: white on ${fill}`);
    }
  });
}
