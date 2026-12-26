# Change Server against the real stack

Issue #356. `desktop/e2e/stack.spec.ts` signs in, picks Change Server, then
uses the old refresh token at `POST /autofill/session/refresh`: Supabase must
refuse it (401). A second sign-in's token must still work, which shows the
route itself works and that only this session ended.

The token is read from the website's session cookie, so a change to how
`@supabase/ssr` writes that cookie breaks this test, not the app.
