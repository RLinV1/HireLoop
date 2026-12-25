import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { SettingsFile } from "../src/main/settings.ts";

function folder() {
  return mkdtempSync(path.join(os.tmpdir(), "hireloop-settings-"));
}

test("a maximized window is remembered with its normal size", () => {
  const dir = folder();
  try {
    const bounds = { x: 10, y: 20, width: 1000, height: 700 };
    new SettingsFile(dir).update({ bounds, maximized: true });
    const again = new SettingsFile(dir).get();
    assert.deepEqual(again.bounds, bounds);
    assert.equal(again.maximized, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("maximized is off unless the file says exactly true", () => {
  const dir = folder();
  try {
    assert.equal(new SettingsFile(dir).get().maximized, false);
    for (const value of ["true", 1, null, {}]) {
      writeFileSync(path.join(dir, "settings.json"), JSON.stringify({ maximized: value }));
      assert.equal(new SettingsFile(dir).get().maximized, false, JSON.stringify(value));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a file that isn't JSON gives the defaults, and the next save replaces it", () => {
  const dir = folder();
  try {
    const file = path.join(dir, "settings.json");
    writeFileSync(file, "{not json");
    const s = new SettingsFile(dir);
    assert.equal(s.get().notify, true);
    s.update({ maximized: true });
    assert.equal(JSON.parse(readFileSync(file, "utf8")).maximized, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
