import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { JSDOM } from "jsdom";

const read = (file) => readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");

function themes(css) {
  const at = css.search(/:root\.dark \{|:host-context\(\.dark\)/);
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

function open(webTheme, computerDark, appearance) {
  const dom = new JSDOM("<!doctype html><html></html>", { url: "https://panel.example.test/", runScripts: "outside-only" });
  const { window } = dom;
  let changed;
  window.matchMedia = () => ({ matches: computerDark, addEventListener() {} });
  window.chrome = {
    storage: {
      local: { get: async () => ({ webTheme, appearance }) },
      onChanged: { addListener: (fn) => (changed = fn) },
    },
  };
  window.eval(read("popup/theme.js"));
  return {
    dark: () => window.document.documentElement.classList.contains("dark"),
    choose: (newValue) => changed({ appearance: { newValue } }, "local"),
    pick: (newValue) => changed({ webTheme: { newValue } }, "local"),
  };
}

test("the panel draws in the website's pick, and with the computer when there is none", async () => {
  for (const [pick, computer, dark] of [
    ["dark", false, true], ["light", true, false], ["system", true, true], ["system", false, false], [undefined, true, true], [undefined, false, false],
  ]) {
    const panel = open(pick, computer);
    await new Promise(setImmediate);
    assert.equal(panel.dark(), dark, `${pick} on a ${computer ? "dark" : "light"} computer`);
  }
});

test("an open panel follows a new pick at once", async () => {
  const panel = open("light", false);
  await new Promise(setImmediate);
  panel.pick("dark");
  assert.equal(panel.dark(), true);
  panel.pick(undefined);
  assert.equal(panel.dark(), false);
});

test("a pick in the panel's Settings beats the website's, until Same as the Website is picked again", async () => {
  for (const [appearance, web, computer, dark] of [
    ["dark", "light", false, true], ["light", "dark", true, false], ["system", "light", true, true], ["system", "dark", false, false], ["website", "dark", false, true],
  ]) {
    const panel = open(web, computer, appearance);
    await new Promise(setImmediate);
    assert.equal(panel.dark(), dark, `${appearance} with the website ${web}`);
  }
  const panel = open("dark", false);
  await new Promise(setImmediate);
  panel.choose("light");
  assert.equal(panel.dark(), false);
  panel.pick("dark");
  assert.equal(panel.dark(), false);
  panel.choose("website");
  assert.equal(panel.dark(), true);
});

test("the website bridge tells the worker the pick, once for each change", async () => {
  const dom = new JSDOM("<!doctype html><html></html>", { url: "https://hireloop.example.test/", runScripts: "outside-only" });
  const { window } = dom;
  const sent = [];
  window.chrome = { runtime: { id: "me", sendMessage: async (m) => sent.push(m.message.theme) } };
  window.localStorage.setItem("hireloop-theme", "dark");
  window.eval(read("web/bridge.js"));
  const root = window.document.documentElement;
  root.classList.add("dark");
  await new Promise(setImmediate);
  window.localStorage.setItem("hireloop-theme", "light");
  root.classList.remove("dark");
  await new Promise(setImmediate);
  assert.deepEqual(sent, ["dark", "light"]);
});
