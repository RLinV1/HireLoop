# 2026-12-16: a late profile answer after sign-out is never kept

Found by a security review on 2026-12-16 and proven with a script. Branch
`fix/sign-out-cached-profile`. Severity: low to medium. It needs a request in
flight at the moment of sign-out, on a shared browser profile.

## What changed

- `bundle` in `extension/src/background.js` asks the server for
  `GET /autofill/me`, caches the answer in the session cache and hands it to
  the page. If the applicant signed out while that request was in flight, the
  answer still went into the cache and to the page. The next page, or the
  next person to sign in, could be served the signed-out person's profile.
- Now `clearSession` adds one to a counter on every sign-out. `bundle` notes
  the counter before it asks. If the counter moved when the answer comes
  back, the answer is refused with "Sign in from the HireLoop side panel
  first." and is not cached.
- New test in `extension/test/security.test.js`: the stand-in server can now
  wait on a promise, so the test holds the answer, signs out, then releases it.
  The caller gets an error with none of the profile in it, the session cache
  stays empty and the next request is refused.
- Docs: a line in `extension/README.md` (Security), a finding in
  `docs/security-audit.md`, and the `extension-autofill` spec.

## Decisions

- A counter, not a look at the token: it catches every sign-out, even one
  followed at once by another sign-in while the old request is still out.
- Refuse the answer (an error the page already handles) instead of returning
  it without caching it: the page must never see the old profile either.

## Left

- Only `GET /autofill/me` is guarded. Other requests that write to the
  session cache after an await (drafts, started jobs) were not checked for
  the same late-answer case.
- Browser end-to-end tests were not run.

## Checks

`npm test` in `extension/`: 293 tests pass. One cover-letter timing test
failed once under load and passed on rerun. Lint passes. `openspec validate
--all --strict` passes.

## Pick up

Run `npm test` in `extension/`. To see the fix, hold the `/autofill/me`
answer, sign out, then release it (the new test does this).
