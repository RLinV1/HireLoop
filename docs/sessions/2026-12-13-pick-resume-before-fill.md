# 2026-12-13: Pick the resume before the fill, and the AI reads it

## What changed

- Raymond asked to choose, when he runs the extension on a job, the resume
  it fills and attaches and the one the AI reads. The review panel could
  already switch the attached file after a fill; drafts and Ask Claude read
  the whole bank, and Up Next's pick never reached the queue's tabs.
- Side panel: **Resume for this job** above Fill
  (`extension/src/popup/resume-pick.js`), the same per-tab choice the review
  panel's switch sets.
- `services/picked_resume.py`: the resume a form gets and the bank as it
  shows it, now shared by `GET /autofill/me`, `POST /autofill/draft` and the
  MCP server's `get_pending_questions`.
- `POST /autofill/draft` takes `resume_kind`, `resume_id`, `page_url`.
  `POST /autofill/claude/requests` takes `resume_kind`, `resume_id`, kept on
  the row (migration `a9d3e6c2f418`, two nullable columns and a check);
  `get_pending_questions` gives each form `resume: {name, experience}`.
- The service worker sends the tab's resume (picked, else `/me`'s) with
  drafts and Ask Claude; the queue sets a tab's resume from the
  application's `sent_resume` before injecting.

## Decisions

- No pick means the form's own pick (tailored, else starred), for the AI as
  for the file, so the answers always match the attached resume.
- Claude gets the picked resume's experience on the form itself, not a
  narrower `get_my_profile`, so one profile read still covers forms sent
  with different resumes.
- No foreign key on `claude_requests.resume_id`: it names an upload or a
  built resume by kind. A deleted resume stops matching and Claude reads the
  whole profile.

## Still open

- The server-written cover letter still reads the whole bank.
- Answers already drafted are not redrafted after a resume switch.
- Migration `a9d3e6c2f418` revises `c3e8a1f5d702`. If another pull request
  adds a migration on the same parent first (PR #109 adds `ai_keys`), point
  this one's `down_revision` at that one's revision before merging.

## How to pick up

`docs/extension-resume.md` ("A pick holds for that tab only", "What the AI
reads"). Tests: `extension/test/resume-pick.test.js`,
`backend/tests/test_autofill_resumes.py`, `backend/tests/test_hireloop_mcp.py`.
