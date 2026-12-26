import assert from "node:assert/strict";
import test from "node:test";

import { THEME_KEY, THEME_SCRIPT, defaultTheme, isDark, parseTheme } from "./theme.ts";

const CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const BROWSERS = [
  CHROME,
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:140.0) Gecko/20100101 Firefox/140.0",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1",
];
const APPS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) HireLoop/0.17.0 Chrome/140.0.0.0 Electron/38.0.0 Safari/537.36",
  "Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)",
];

test("with no pick a browser is Light and HireLoop's apps follow their device", () => {
  for (const agent of BROWSERS) {
    assert.equal(defaultTheme(agent), "light", agent);
    assert.equal(run(null, true, false, agent).classes.has("dark"), false, agent);
  }
  for (const agent of APPS) {
    assert.equal(defaultTheme(agent), "system", agent);
    assert.equal(run(null, true, false, agent).classes.has("dark"), true, agent);
  }
});

test("a stored value that is not a theme is no pick", () => {
  assert.equal(parseTheme("dark"), "dark");
  assert.equal(parseTheme("light"), "light");
  assert.equal(parseTheme("system"), "system");
  assert.equal(parseTheme(null), null);
  assert.equal(parseTheme("Dark"), null);
  assert.equal(parseTheme("<script>"), null);
});

test("System follows the computer, Light and Dark do not", () => {
  assert.equal(isDark("system", true), true);
  assert.equal(isDark("system", false), false);
  assert.equal(isDark("dark", false), true);
  assert.equal(isDark("light", true), false);
});

/** Runs the inline script against a stand-in document, storage and media query. */
function run(
  stored: string | null,
  systemDark: boolean,
  storageThrows = false,
  userAgent = CHROME,
) {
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
  new Function("document", "window", "localStorage", "navigator", THEME_SCRIPT)(
    sandbox.document,
    sandbox.window,
    sandbox.localStorage,
    { userAgent },
  );
  return { classes, media, listeners };
}

test("the first-paint script sets dark from the pick or the computer", () => {
  assert.equal(run("dark", false).classes.has("dark"), true);
  assert.equal(run("light", true).classes.has("dark"), false);
  assert.equal(run("system", true).classes.has("dark"), true);
  assert.equal(run("junk", true).classes.has("dark"), false);
  assert.equal(run(null, true, true).classes.has("dark"), false);
});

test("on System the script follows a change of the computer's setting", () => {
  const page = run("system", false);
  page.media.matches = true;
  page.listeners.media();
  assert.equal(page.classes.has("dark"), true);
});
