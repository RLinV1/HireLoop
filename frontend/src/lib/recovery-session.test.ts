import assert from "node:assert/strict";
import { test } from "node:test";

import { RECOVERY_WINDOW_SECONDS, recentEmailLinkSignIn } from "./recovery-session.ts";

const NOW = 1_800_000_000;

test("a reset link session from a few minutes ago may set a new password", () => {
  assert.equal(
    recentEmailLinkSignIn({ amr: [{ method: "recovery", timestamp: NOW - 120 }] }, NOW),
    true,
  );
  assert.equal(
    recentEmailLinkSignIn({ amr: [{ method: "otp", timestamp: NOW - 120 }] }, NOW),
    true,
  );
});

test("a password, Google or refreshed session may not", () => {
  assert.equal(
    recentEmailLinkSignIn({ amr: [{ method: "password", timestamp: NOW - 5 }] }, NOW),
    false,
  );
  assert.equal(
    recentEmailLinkSignIn({ amr: [{ method: "oauth", timestamp: NOW - 5 }] }, NOW),
    false,
  );
  assert.equal(recentEmailLinkSignIn({ amr: [] }, NOW), false);
  assert.equal(recentEmailLinkSignIn({}, NOW), false);
  assert.equal(recentEmailLinkSignIn(null, NOW), false);
});

test("an email link session older than the window may not", () => {
  const old = NOW - RECOVERY_WINDOW_SECONDS - 1;
  assert.equal(
    recentEmailLinkSignIn({ amr: [{ method: "recovery", timestamp: old }] }, NOW),
    false,
  );
  assert.equal(
    recentEmailLinkSignIn(
      { amr: [{ method: "recovery", timestamp: NOW - RECOVERY_WINDOW_SECONDS }] },
      NOW,
    ),
    true,
  );
});

test("malformed claims never pass", () => {
  assert.equal(recentEmailLinkSignIn({ amr: "recovery" }, NOW), false);
  assert.equal(recentEmailLinkSignIn({ amr: [{ method: "recovery" }] }, NOW), false);
  assert.equal(
    recentEmailLinkSignIn({ amr: [{ method: "recovery", timestamp: "1" }] }, NOW),
    false,
  );
  assert.equal(recentEmailLinkSignIn({ amr: [null, 3] }, NOW), false);
  assert.equal(
    recentEmailLinkSignIn({ amr: [{ method: "recovery", timestamp: NOW + 3600 }] }, NOW),
    false,
  );
});
