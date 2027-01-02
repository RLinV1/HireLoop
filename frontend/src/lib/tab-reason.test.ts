import assert from "node:assert/strict";
import { test } from "node:test";

import { tabReason } from "./tab-reason.ts";

test("a reason the extension sends has its own words", () => {
  assert.equal(tabReason("press_apply")?.label, "Press Apply");
  assert.equal(
    tabReason("bot_check")?.title,
    "This site wants to check you are a person. Finish its check; if the form doesn't fill, press Fill in the HireLoop side panel.",
  );
  assert.equal(tabReason("press_fill")?.label, "Press Fill");
  assert.equal(tabReason("site_down")?.label, "Site Not Answering");
  assert.equal(tabReason("press_next")?.label, "Press Next");
  assert.equal(tabReason("submit_captcha")?.label, "CAPTCHA: Press Submit");
  assert.equal(tabReason("submit_answers")?.label, "Read Answers, Then Submit");
  assert.equal(tabReason("submit_odd")?.label, "Check AI Answer, Then Submit");
  assert.equal(tabReason("submit_prefilled")?.label, "Check Boxes, Then Submit");
  assert.equal(tabReason("submit_unsure")?.label, "Check If It Went In");
});

test("no reason, or one this web app doesn't know, keeps today's words", () => {
  for (const reason of [undefined, null, "", "later_reason", "toString", 3]) {
    assert.equal(tabReason(reason), null);
  }
});
