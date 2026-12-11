# 0006. AI reads every uploaded resume, with the parser behind it

Status: accepted. Supersedes ADR 0003's "the parser only, unless the user
asks" and amends ADR 0005: a confirm saves the preview's reading instead of
reading the file again.

## Context

The heuristic parser follows rules. A layout its rules miss puts text in the
wrong field: a club role becomes a bullet, a bullet becomes the next entry's
organization. Narrow checks for each case never caught the rest. A model reads
meaning, so a misplaced field is not a special case.

## Decision

Every reading of an upload asks the model first: upload, the parse preview,
Import Updated Resume and Import Again, all through
`services/resume_reading.py`. The model reads the extracted text, never the
file. The parser reads every upload too, at no cost, and its reading is saved
whenever the model's is not: the user has no AI reading left today, the model
is down or too slow, its reply fails the schema, or the resume's text backs
none of its entries. An upload never fails because of the AI. With Ollama as
the only model, "the model" is the local one.

Rules:

- **A daily cap of AI readings per user** (`ai_parsing_cap`, 25 since
  2026-12-11; it was 1, a hosted free tier's limit, and on a self-hosted
  Ollama it made a second upload fall back to the rules without saying why;
  `ai_parsing_share`). Only a reading the model made counts. At the limit the
  parser reads, with no error.
- **Checked against the text, not trusted.** A title, organization, location,
  degree, bullet, course or skill the model wrote is kept only when the
  resume's words back it: every number in it is on the resume, and so is every
  word of a short field and three in four of a longer one. A date whose year
  is not on the resume takes the entry's dates. An entry whose title goes is
  dropped.
- **The two readings are combined.** The model's reading is the base. Each
  parser entry it lacks is added. A parser entry for the same thing fills only
  fields the model left empty and adds bullets it left out. The model's value
  wins where both have one. The parser never fills a title or organization.
- **Links come from the parser.** The model sees every URL as `[link]`.
- **Identity stays home.** The model gets the text from the first section
  heading on, and every name, email, phone and link is removed from what is
  sent. A bullet holding the placeholder "[name]" becomes the parser's matching
  bullet, or is dropped.
- **The confirm saves what the preview showed.** Onboarding's Save Resume
  sends the preview's reading back as the form field `reading`, and the upload
  checks it as an Add is checked. A second reading would meet the daily limit
  and give the parser's reading instead. The preview lets the user edit or
  leave out each entry before saving.

## Consequences

- An upload takes seconds, so upload screens say "Reading your resume".
- A free model tier's requests are shared with intake and the feed import's
  keyword pass. A long resume can exceed a small model's context, so put a
  capable model first in the chain.
- With no model reachable, every upload falls back to the parser.
- Tailor's one-time read of an upload that owns nothing, and a frozen sent
  resume's snapshot, stay with the parser.
