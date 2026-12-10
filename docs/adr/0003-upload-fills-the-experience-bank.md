# 0003. An uploaded resume fills the experience bank on upload

Status: accepted. ADR 0004 replaced its merge rule. ADR 0006 replaced its
"parser only, unless the user asks" rule.

## Context

An earlier design had import return drafts that the user saved one by one,
and wrote nothing itself. Users uploaded a resume, saw nothing happen and
never found the review screen, so the bank stayed empty.

## Decision

Uploading a resume saves the file, reads its text into `resumes.raw_text`,
parses it, and writes the entries and skills straight into the experience
bank, in one request and one transaction. There is no review queue. The user
fixes an entry in the bank, where every fact is editable. `resumes.parsed_json`
does not exist: the bank is the only store of resume facts, and two stores of
the same facts drift apart.

Other rules that still hold:

- All writes go through `services/bank.py`, which clears the bank embedding.
  If the commit fails, the Storage file is removed.
- An upload never fails because of its reading.
- **Import Again** reads a stored upload again, with no review step, so a
  parser fix reaches old uploads.
- The response says what went in: what the reading found, entries and skills
  added, and who read it.

## Consequences

- Parser mistakes are fixed in Experiences, not in a draft screen.
- Old uploads are not backfilled. Import Again covers them on the user's
  click, and a one-off script against a shared database is another step that
  can go wrong.
- The merge this ADR described (match by section, title and organization,
  add what is missing) was replaced by ADR 0004.
