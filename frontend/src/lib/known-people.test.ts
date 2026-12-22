import assert from "node:assert/strict";
import test from "node:test";

import { connectionsFileError, profileHref } from "./known-people.ts";

test("only an https www.linkedin.com address becomes a link", () => {
  assert.equal(
    profileHref("https://www.linkedin.com/in/ada-quill"),
    "https://www.linkedin.com/in/ada-quill",
  );
  for (const url of [
    null,
    "",
    "http://www.linkedin.com/in/a",
    "https://www.linkedin.com.evil.test/in/a",
    "https://user@www.linkedin.com/in/a",
    "https://www.google.com/in/a",
    "javascript:alert(1)",
  ]) {
    assert.equal(profileHref(url), null, String(url));
  }
});

test("a file is checked before it is uploaded", () => {
  assert.equal(connectionsFileError({ name: "Connections.csv", size: 10 }), null);
  assert.equal(connectionsFileError({ name: "CONNECTIONS.CSV", size: 5 * 1024 * 1024 }), null);
  assert.match(connectionsFileError({ name: "export.zip", size: 10 }) ?? "", /Unzip/);
  assert.match(connectionsFileError({ name: "a.csv", size: 5 * 1024 * 1024 + 1 }) ?? "", /5 MB/);
});
