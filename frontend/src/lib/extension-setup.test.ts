import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { extensionZip } from "./extension-setup.ts";

test("the download is the extension zip the release attaches", () => {
  assert.equal(
    extensionZip("https://github.com/RLinV1/HireLoop/releases", "v0.18.0"),
    "https://github.com/RLinV1/HireLoop/releases/download/v0.18.0/hireloop-extension-0.18.0.zip",
  );
  const script = readFileSync(
    new URL("../../../extension/scripts/package.mjs", import.meta.url),
    "utf8",
  );
  assert.match(script, /hireloop-extension-\$\{[^}]*version\}\.zip/);
});
