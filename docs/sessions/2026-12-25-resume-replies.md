# Replies by resume (issue 365)

**Changed.** New read `GET /applicants/{id}/resume-replies` and a table under
the Resumes list: applications, replies and interviews for each resume sent.
No migration. OpenSpec change `resume-replies`. Rules: `docs/sent_resume.md`,
"Replies by resume".

**Decisions.**
- Resumes page, not the Tracker: the question is about resumes, and the
  Tracker's table fills its page.
- Tailored resumes share one row. `built_resumes` does not store the resume a
  tailored one was made from.
- No stage history exists. A past interview is known only for a rejected
  application with an accepted interview or assessment event, as in the Tracker.

**Left.** The database tests run only on GitHub (no local Postgres). The table
was not looked at in a browser.

**Pick up.** Recording a tailored resume's source, or stage history, would each
need a migration.
