import assert from "node:assert/strict";
import test from "node:test";

import { THEME_KEY, THEME_SCRIPT, isDark, parseTheme } from "./theme.ts";

test("a stored value that is not a theme is System", () => {
  assert.equal(parseTheme("dark"), "dark");
  assert.equal(parseTheme("light"), "light");
  assert.equal(parseTheme("system"), "system");
  assert.equal(parseTheme(null), "system");
  assert.equal(parseTheme("Dark"), "system");
  assert.equal(parseTheme("<script>"), "system");
});

test("System follows the computer, Light and Dark do not", () => {
  assert.equal(isDark("system", true), true);
  assert.equal(isDark("system", false), false);
  assert.equal(isDark("dark", false), true);
  assert.equal(isDark("light", true), false);
});

/** Runs the inline script against a stand-in document, storage and media query. */
function run(stored: string | null, systemDark: boolean, storageThrows = false) {
  const classes = new Set<string>();
  const listeners: Record<string, () => void> = {};
  const media = {
    matches: systemDark,
    addEventListener: (_: string, fn: () => void) => (listeners.media = fn),
  };
  const sandbox = {
    document: {
      documentElement: {
        classList: {
          toggle: (name: string, on: boolean) => (on ? classes.add(name) : classes.delete(name)),
        },
      },
    },
    window: {
      matchMedia: () => media,
      addEventListener: (_: string, fn: () => void) => (listeners.storage = fn),
    },
    localStorage: {
      getItem: (key: string) => {
        if (storageThrows) throw new Error("blocked");
        return key === THEME_KEY ? stored : null;
      },
    },
  };
  new Function("document", "window", "localStorage", THEME_SCRIPT)(
    sandbox.document,
    sandbox.window,
    sandbox.localStorage,
  );
  return { classes, media, listeners };
}

test("the first-paint script sets dark from the pick or the computer", () => {
  assert.equal(run("dark", false).classes.has("dark"), true);
  assert.equal(run("light", true).classes.has("dark"), false);
  assert.equal(run(null, true).classes.has("dark"), true);
  assert.equal(run("junk", false).classes.has("dark"), false);
  assert.equal(run(null, true, true).classes.has("dark"), true);
});

test("on System the script follows a change of the computer's setting", () => {
  const page = run(null, false);
  page.media.matches = true;
  page.listeners.media();
  assert.equal(page.classes.has("dark"), true);
});
