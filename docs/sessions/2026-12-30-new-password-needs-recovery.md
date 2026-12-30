# 2026-12-30: a reset link is needed to set a password without the old one

What changed: `/login/new-password` set a password for any signed-in session, so a session left open on a shared computer could skip Settings' current-password check. It now needs a session an email link opened in the last 30 minutes, read from the token's signed `amr` claim (`frontend/src/lib/recovery-session.ts`).

Decisions: Supabase Auth writes `amr: recovery` for the PKCE code exchange and `amr: otp` for every `token_hash` link (checked in Supabase Auth's `internal/api/verify.go`), so both count; HireLoop has no magic-link sign-in, and any email link proves the inbox. 30 minutes leaves time to type a password and stays well under the link's own life. A cookie set in `/auth/confirm` was rejected: it would be unsigned, so a copied session could forge it.

Left: test the full reset by email on a local stack (Mailpit) after merge.
