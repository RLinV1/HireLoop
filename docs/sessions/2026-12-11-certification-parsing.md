# 2026-12-11: certification lines read right

## What changed
- `_parse_certifications` (`backend/app/utils/resume_parser.py`) now strips a
  bullet, takes the date off first, and splits on pipes, dashes, PDF gaps,
  commas or brackets. Raymond's line "AWS Cloud Quest: Cloud Practitioner |
  January 2025" read as name "-", issuer = the whole line, no date. It now reads
  as name "AWS Cloud Quest: Cloud Practitioner", issuer "Amazon Web Services",
  January 2025.
- `Certification` (`app/models/dto.py`) has `date` and `year_only`; the upload
  saves the date as the entry's `end_month` (end_kind "month"). The model
  prompt asks for the same.
- An issuer is filled only when the name opens with a known issuer's own name
  (AWS, Microsoft/Azure, Google, CompTIA, Cisco, Oracle, ...).

## Scores (rules only, `--offline`)
Unchanged on reading_set, hard, personas, varied (99.9-100%). heldout 90.9% ->
91.1%. holdout2 (never tuned, not opened) 78.1% -> 78.3%. Cert dates are not
in the answer keys, so the score does not measure them.

## Left
- The answer keys could score a certification's date.
- Entries already saved keep their old reading; re-upload or edit to fix them.
