import assert from "node:assert/strict";
import test from "node:test";

import { connectionCount, connectionsFilesError, profileHref } from "./known-people.ts";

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

test("files are checked before anything is uploaded", () => {
  const csv = { name: "Connections.csv", size: 10 };
  const limit = 5 * 1024 * 1024;
  assert.equal(connectionsFilesError([csv]), null);
  assert.equal(connectionsFilesError([{ name: "CONNECTIONS.CSV", size: limit }]), null);
  assert.match(connectionsFilesError([csv, csv]) ?? "", /one file/);
  assert.match(connectionsFilesError([{ name: "Export.ZIP", size: 10 }]) ?? "", /\.zip.*inside/);
  assert.match(connectionsFilesError([{ name: "a.pdf", size: 10 }]) ?? "", /\.csv/);
  assert.match(connectionsFilesError([{ name: "a.csv", size: limit + 1 }]) ?? "", /5 MB/);
});

test("one connection is counted in the singular", () => {
  assert.equal(connectionCount(1), "1 connection");
  assert.equal(connectionCount(0), "0 connections");
  assert.equal(connectionCount(2048), "2,048 connections");
});
