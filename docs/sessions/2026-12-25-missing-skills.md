# Skills your saved jobs ask for (issue 331)

## Changed
- `GET /applicants/{id}/bank/missing-skills` and a card under Skills on the
  Experiences page (OpenSpec `missing-skills`).

## Decisions
- It sits on Experiences, not the Tracker: the skills and the way to add one
  are there, and the Tracker has no view of saved jobs alone.
- Only the `saved` stage counts. Jobs the user queued, started or applied to
  do not.
- A skill must be in two saved jobs. One job's gaps are the ATS score's work.
- Only names in the skills catalog are listed, since a posting's keywords also
  hold things like years of experience. A real skill the catalog lacks is
  missed until it gets a line in `backend/data/skills.txt`.
- Matching is the ATS score's (`shows`), so another spelling counts as known.
- The count is out of the saved jobs that have current keywords. The card
  names the rest.

## Left
- The two route tests need Postgres and first run in CI.
- Nobody has looked at the card in a browser yet.
