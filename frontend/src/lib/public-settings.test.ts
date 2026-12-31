import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, test } from "node:test";
import { pathToFileURL } from "node:url";

import { publicSetting, publicSettingsScript } from "./public-settings.ts";

const KEY = "NEXT_PUBLIC_TURNSTILE_SITE_KEY";
const PLACEHOLDER = "http://turnstile-site-key.invalid";
const phase = "NEXT_PHASE";

afterEach(() => {
  delete process.env[KEY];
  delete process.env[phase];
});

test("a setting is read when it is asked for, not when the module loads", () => {
  assert.equal(publicSetting(KEY), undefined);
  process.env[KEY] = "site-key";
  assert.equal(publicSetting(KEY), "site-key");
});

test("a placeholder counts as unset, except while the pages are built", () => {
  process.env[KEY] = PLACEHOLDER;
  assert.equal(publicSetting(KEY), undefined);
  process.env[phase] = "phase-production-build";
  assert.equal(publicSetting(KEY), PLACEHOLDER);
});

test("the page's script holds no Supabase value and cannot end its own tag", () => {
  process.env[KEY] = "</script>";
  const script = publicSettingsScript();
  assert.ok(!script.includes("SUPABASE"));
  assert.ok(!script.includes("</script>"));
});

test("the start step writes the settings into built pages only", async () => {
  const script = pathToFileURL(path.resolve("scripts/web-settings.mjs")).href;
  const { fillSettings } = await import(script);
  const folder = mkdtempSync(path.join(tmpdir(), "hireloop-pages-"));
  try {
    mkdirSync(path.join(folder, "nested"));
    const page = path.join(folder, "nested", "index.html");
    const code = path.join(folder, "page.js");
    const text = `<meta content="http://site-url.invalid/og.png"><script>{"k":"${PLACEHOLDER}"}</script>`;
    writeFileSync(page, text);
    writeFileSync(code, text);
    const env = { NEXT_PUBLIC_SITE_URL: "https://jobs.example.com/", [KEY]: "0x4A" };
    assert.equal(fillSettings(folder, env), 1);
    assert.equal(
      readFileSync(page, "utf8"),
      '<meta content="https://jobs.example.com/og.png"><script>{"k":"0x4A"}</script>',
    );
    assert.equal(readFileSync(code, "utf8"), text);
    assert.equal(fillSettings(folder, env), 0);
    assert.throws(() => fillSettings(folder, { [KEY]: '"><script>' }), /cannot have/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
