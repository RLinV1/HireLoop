# 2026-12-10: parser on the older made-up set, 80.7% to 99.5%

Task: raise the rule-based parser's score on `backend/data/reading_set/`
(worst: 04, 19, 08, 07, 18, 16). Scored with
`uv run python -m app.scripts.reading_score --set data/reading_set --offline`.

## What changed (each with a fixture in `tests/fixtures/made_set/`, tests in `tests/test_resume_parser_made_set.py`)
- Two dates with no dash ("Aug 2025  Current"): a PDF font with no dash code
  loses it; `_clean_text` puts one back.
- A project's year after its tools ("| C++, Arduino  2023", also glued:
  "MongoDB2023") is its end date; a line that is only a domain is its link; one
  word after the bar is one tool.
- No bullet markers: a "Name | tools" line opens a project; a dated one holds
  its whole header, so the line above is no header.
- "Eastgate College Albany, NY" with no PDF gap: an organization's last word
  stays out of the city (`_ORG_END_WORDS`).
- Dates on the left ("Aug. 2025 - Current  Title, Company"), a place before the
  first bullet, a year before a project or award, a date column that wraps the
  year to the next line (`_date_last`).
- "Title, Company – City, ST  Dates" and "Captain, Club Soccer  Dates"
  (`_title_comma_org`); a gap before a certification's issuer or an award's.
- Narrow columns: a wrapped degree, coursework, awards and hyphenated words.
- Extraction: plain mode's kerning splits ("T utor") join against layout mode.

## Scores (rule-based, offline)
| Set | Before | After |
| --- | --- | --- |
| made-up (`reading_set`) | 80.7% | 99.5% |
| hard | 80.7% | 87.8% |
| personas | 95.2% | 95.9% |

## Left
- Made-up set misses: 11_docx_plain ("Title — Company" and a "Remote |" line in
  a Word file), 18 education keeps an "Expected May 2027" description line,
  06 loses one bullet after a pipe-layout header.
- `data/reading_scores.json` was not updated (it records model runs).
- `app/utils/resume_parser.py` is not `ruff format` clean at baseline; only new
  files were formatted, to keep merges small.
- `ruff check app tests` reports two older findings in files this work did not touch.
