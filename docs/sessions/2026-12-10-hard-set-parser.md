# 2026-12-10: parser on the hard made-up set

Branch `parser-hard`. Hard set (`backend/data/reading_set_hard/`, offline,
combined) went from 80.7% to about 100%. `reading_set` 80.7% to 88.8%,
`reading_set_personas` unchanged at 95.2%.

## What changed (all in `app/utils/resume_parser.py`)

- Experience: a date line that names the entry alone has no header above it
  (`_entry_in_one_line`): "Company, City  Dates" over a short role line, and
  "Role, Group  Dates" (`_role_comma_org`). Needed where bullets have no glyph
  (Chrome print): the last bullet became the next company.
- "Co-op" is a role word; "Company, Remote" gives a location.
- Projects: a dated name line starts its entry (`named_on_date_line`); with no
  glyphs a "|" line starts the next undated project; "Tech Stack: X" is tools
  with one tool; a lone year after a gap is the end date; a bare domain line is
  the url.
- A line ending in a full stop is no heading ("internship.").

## Decisions

- `08_hard.json`: removed the leadership location "Baltimore, MD". It is not in
  the PDF text at all (checked with pdftotext and the raw bytes).
- Fixtures: `company_dates_then_title_no_glyphs.txt`,
  `summary_wrap_year_projects_lowercase_role.txt`.

## Left

Nothing misses on the hard set. The sets share one layout family (Chrome
printed, no glyphs); real resumes may still differ. Whole-file `ruff format` was
not run on `resume_parser.py` (the file is not format-clean; it would bury the
change).
