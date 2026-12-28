import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { extensionZip, homeNote } from "./extension-setup.ts";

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

test("Home says the extension is ready only when it answers and is signed in", () => {
  assert.match(homeNote({ installed: true, signedIn: true, pinned: null }).message, /ready/);
  const signedOut = homeNote({ installed: true, signedIn: false, pinned: null });
  assert.match(signedOut.message, /press Connect/);
  assert.equal(signedOut.setup, false);
  const missing = homeNote({ installed: false });
  assert.match(missing.message, /can't see/);
  assert.equal(missing.setup, true);
});
