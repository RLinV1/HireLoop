# 2026-12-16: one personal token, even when two are made at once

Raymond asked for this after the audit listed it. Branch
`fix/one-personal-connection`.

`personal.make` revoked the student's old token and saved a new one. Two
calls at once each revoked only what was there before either saved, so the
student ended up with two live tokens. It now locks the applicant's row
first (`SELECT ... FOR UPDATE`), so the second call waits for the first to
commit and then revokes its token. The first ever pair also both inserted
the personal client and one failed on its key; that insert is now
`ON CONFLICT DO NOTHING`.

Tests: `test_two_tokens_made_at_once_leave_one` fails without the lock
(2 tokens); `test_the_first_two_tokens_at_once_both_save` failed on the old
code with the client's key error.
