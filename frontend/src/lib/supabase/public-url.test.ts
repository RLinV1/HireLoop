import assert from "node:assert/strict";
import { test } from "node:test";

import { supabaseUrlForBrowser } from "./public-url.ts";

const AUTHORIZE = "http://supabase:8000/auth/v1/authorize?provider=google";

test("unset leaves the URL alone", () => {
  assert.equal(supabaseUrlForBrowser(AUTHORIZE, "http://supabase:8000", undefined), AUTHORIZE);
});

test("the internal prefix becomes the public one", () => {
  assert.equal(
    supabaseUrlForBrowser(AUTHORIZE, "http://supabase:8000", "https://example.com/supabase/"),
    "https://example.com/supabase/auth/v1/authorize?provider=google",
  );
});

test("another host, or a lookalike prefix, is unchanged", () => {
  for (const url of ["https://accounts.example/x", "http://supabase:80001/auth/v1/authorize"]) {
    assert.equal(supabaseUrlForBrowser(url, "http://supabase:8000", "http://localhost:54321"), url);
  }
});
