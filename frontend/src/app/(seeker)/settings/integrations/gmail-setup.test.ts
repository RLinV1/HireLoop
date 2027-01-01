import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { GMAIL_SETUP_PROMPT } from "./gmail-setup.ts";

test("the setup guide holds the same prompt as the Copy Setup Prompt button", () => {
  const guide = readFileSync(
    new URL("../../../../../../docs/gmail-notifications.md", import.meta.url),
    "utf8",
  );
  assert.ok(guide.replaceAll("\r\n", "\n").includes(`\n${GMAIL_SETUP_PROMPT}\n`));
});
