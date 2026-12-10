# 0001. A built resume is a live view of the experience bank

Status: accepted.

## Context

A resume could keep its own copy of its content. Then a fix in the bank would
never reach existing resumes, tailoring for every job would multiply copies,
and the recommender could not treat the bank as the one truth about a user.

## Decision

A built resume stores only a choice: which entries, bullets and bullet
variants show, their order, and a template. It shows the bank's current text,
so fixing a typo in the bank fixes it on every built resume. What the user
downloaded or applied with is stored apart as a sent resume and never changes
(`../sent_resume.md`). Tailoring adds bullet variants to an entry. It never
overwrites a bullet or copies the resume.

## Consequences

- A frozen copy per resume was rejected for the reasons above.
- Every read of a built resume joins its choices to the bank
  (`backend/app/services/resume_view.py`).
- A record of what was sent needs its own storage, because the live view
  cannot say what an employer received.
