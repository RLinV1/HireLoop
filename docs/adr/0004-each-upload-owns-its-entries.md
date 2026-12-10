# 0004. Each upload owns its own entries; uploads are never merged

Status: accepted. Supersedes ADR 0003's merge rule and its "deleting an
upload leaves the bank as it is". ADR 0005 adds one exception.

## Context

Merging uploads made one entry belong to several of them. Each upload's view
then held entries shared with others, an edit on one view changed the rest,
and every import ran a duplicate check for each entry it read.

## Decision

An upload writes every entry and skill its reading found as new rows owned by
that upload (`bank_entries.resume_id`, `bank_skills.resume_id`). It never
looks for the same entry under another resume and never merges. Two uploads
that list the same job hold two entries. Import Updated Resume and Import
Again replace the upload's entries with the new reading. Deleting an upload
deletes its entries and skills. Built resumes still point at entries through
their choice rows and own none (ADR 0001). The design is
`../bank_by_resume.md`.

An entry or skill made by hand (`resume_id` null) belongs to no upload.

## Consequences

- Generate, Tailor's ranking, Scout, the recommender and intake read every
  entry, so they see the same job once per upload. That is accepted.
- A replace or an upload's delete removes that upload's entries, the user's
  edits to them, and their places on built resumes. There is no warning,
  because the user asked for the file to be read again.
- Add's duplicate warning checks only the same owner's entries.
- The Experiences view opens on All Experiences, which shows a job that two
  uploads list as one row (`copy_group`). Nothing is merged. An edit changes
  that one copy.
