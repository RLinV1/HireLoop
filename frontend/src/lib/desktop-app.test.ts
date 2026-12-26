import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { DESKTOP_DOWNLOADS } from "./desktop-app.ts";

test("the release attaches every file the desktop page offers", () => {
  const workflow = readFileSync(
    new URL("../../../.github/workflows/release.yml", import.meta.url),
    "utf8",
  );
  const files = DESKTOP_DOWNLOADS.flatMap((system) => system.files);
  assert.equal(files.length, 5);
  for (const { href } of files) {
    assert.match(
      href,
      /^https:\/\/github\.com\/RLinV1\/HireLoop\/releases\/latest\/download\/HireLoop-/,
    );
    const name = href.split("/").at(-1);
    assert.ok(workflow.includes(` ${name}\n`), `${name} is not in release.yml`);
  }
});
