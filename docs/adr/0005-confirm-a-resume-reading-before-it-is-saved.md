# 0005. The user sees a resume's reading before it is saved

Status: accepted. Amends ADR 0003 and ADR 0004 for one path: the upload that
confirms a parse preview.

## Context

Under ADR 0004 alone, a user who uploads a corrected resume during onboarding
gets every job twice. Appending silently also hides what the reading found.

## Decision

Onboarding's resume step reads the file first and shows what it found
(`POST /applicants/{id}/resumes/preview`, which saves nothing). The user
confirms, and the file goes up through the normal upload with
`?replace=matching`. The upload is still one request that saves the file and
fills the bank in one transaction, with no review queue to find later.

A confirmed upload also replaces, in the same transaction, the entries and
skills of the user's other uploads that its reading matches: an entry by
section, title and organization, a skill by name, ignoring case
(`services/bank.py`, `upload_matches`). Entries the user made (no owner) never
match. The preview lists the rows a confirm would replace.

## Consequences

- Making every upload replace matching entries was rejected: it would move
  entries between resumes for users who keep one resume per role on purpose.
- A replaced entry goes with the user's edits and its places on built
  resumes. The preview shows which ones.
- The upload response's `bank` reports `entries_replaced` and
  `skills_replaced` (0 on every other path).
- ADR 0006 changes what the confirm saves: the preview's reading, not a second
  reading of the file.
