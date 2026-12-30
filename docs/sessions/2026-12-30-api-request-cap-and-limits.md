# 2026-12-30: API cap, limiter and query limits from the audit

What changed: `claude_requests.create_request` takes `pg_advisory_xact_lock` on the applicant before counting, so the 20-form cap holds for requests sent at once; `FailedAttempts` sweeps expired keys every 256 tries; `stage` on `GET /applicants/{id}/applications` takes at most 20 values.

Decisions, and audit items left alone:
- The MCP tools that replace what they saved before (`save_people_to_contact`, `save_cover_letter`, `save_interview_prep`, `save_question_answers`) are annotated `destructiveHint=False`. By the MCP spec a replace is destructive, but marking them true can make Claude ask before every save, which changes how answering forms feels. Filed as an issue for Raymond's call instead.
- Admin delete drops the waitlist entry before erasing the account. If the erase fails the entry is gone, but the other order would leave a waitlist entry for a deleted account. Left as it is.

Left: nothing.
