## Why

Answers written by the applicant's own Claude sounded like a machine. The writing rules lived only in an MCP prompt, which typing "Answer my HireLoop questions" never loads. The note under a box said HireLoop AI was writing while it waited for the applicant to open Claude.

## What Changes

- `get_pending_questions` returns the writing rules, now stricter about plain, specific writing, and the server names the phrases in its own instructions.
- A form with no named resume gets the one it would attach, not the whole profile.
- Answers, letters and drafts are cleaned of hidden characters, curly quotes, long dashes and bold marks. The hidden-character rules are adapted from claude-watermark-remover (MIT).
- `save_question_answers` sends back answers that read as machine-written or state an unknown number. `final` saves them as they are.
- `wait_seconds` lets Claude wait for the next form, so one "Keep answering my HireLoop questions" covers several forms.
- The note under a waiting box says it waits, and links to Claude with the phrase in the box.

Out of scope: starting Claude with no chat open, which a connection can't do, and passing AI detectors, which nothing can promise.

## Impact

`backend/app/connector`, `backend/app/services/plain_text.py`, `POST /autofill/draft`, the extension's question note and docs. No migration and no new dependency.
