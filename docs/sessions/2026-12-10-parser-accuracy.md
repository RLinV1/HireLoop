# 2026-12-10: resume parser accuracy, all four reading sets

Raymond said "keep going" after the persona autofill run. The asks: fix the
PhD degree and bootcamp program the parser missed (the only autofill misses
left), then push the older sets higher with more varied resumes.

Work ran as parallel branches, then merged here. The three branch notes have
the detail: `2026-12-10-made-set-parser.md` (made-up set),
`2026-12-10-hard-set-parser.md` (hard set), `2026-12-10-varied-reading-set.md`
(the new set).

## What changed
- **New set `backend/data/reading_set_varied/`** (`app/scripts/make_varied_set.py`):
  13 made-up people in two-column PDFs, Word / Google Docs / designer-template
  exports, a Word table, and UK, Indian, German, Portuguese, Canadian and
  Australian formats, with PhD, bootcamp, certificate, MBA and associate degrees.
- **Extraction**: a two-column PDF page is read one column at a time
  (`services/pdf_columns.py`, layout mode only, only when both sides have their
  own section heading); plain mode's split words at kerning pairs are joined.
- **Dates**: `03/2021`, `2021-03`, `01.02.2019`, "to date" / "heute", a dash
  the PDF dropped or drew as an icon-font glyph, dates on the left of a role.
- **Degrees**: BSc (Hons), B.Tech + CGPA, Doctor of Philosophy, PhD Candidate,
  "Certificate in X", a bootcamp's program name as the field ("Software
  Engineering Immersive"), a field wrapped by a narrow column (also under a
  dated degree line).
- **Entries**: many glyph-less Chrome-PDF layouts (Company, City  Dates over a
  role; Role, Group  Dates; a project's "Name | tools" line; Title, Company left
  of the dates; Title — Company over Place | Dates), issuers after a comma or gap,
  an organization line under a role's dates.
- **Header**: international phones (+44, +49, +61...), "City, Country" and
  "City NSW" places checked against `data/places.tsv`, a LinkedIn URL wrapped at
  a hyphen, country-domain portfolio links.
- One answer key fixed: `reading_set_hard/08_hard.json` had a leadership
  location that is not in the PDF.
- `tests/fixtures/title_dates_then_company.txt` expectation changed: its
  leadership organization is now the club, as the persona key says.

## Results (rules only, `--offline`, this sandbox)
| Set | Before | After |
| --- | --- | --- |
| reading_set (made-up) | 80.7% | 99.9% (1158/1159) |
| reading_set_hard | 80.7% | 100% (1407/1407) |
| reading_set_personas | 95.2% | 100% (269/269), header 48/48 |
| reading_set_varied (new) | 57.7%, header 57/78 | 100% (357/357), header 78/78 |

Backend `pytest -n 4`: 2409 passed, 1118 skipped (database and Tectonic
tests skip here). `ruff check`: one old finding in `services/ats_score.py`,
not touched here.

## Decisions
- Fixes are general rules, each with a fixture written first; no sample is
  special-cased. Still, every set was tuned against, so 100% here overstates
  accuracy on resumes the parser has never seen.
- `resume_parser.py` was not ruff-formatted: it is not format-clean on main,
  and formatting would turn every parallel branch into a conflict.
- A kept Summary section still counts as an "extra entry" in the score: import
  saves it as a custom section on purpose, and the keys leave it out.

## Not done / open
- **A held-out set.** Build a fresh set of resumes in new layouts and score it
  before tuning anything, to see the real accuracy on unseen resumes.
- The persona autofill run (`npm run test:personas`) and `test:ollama` were not
  rerun; they need the stack and Chrome. Rebuild the API image first.
- Ceilings: UK national phones ("07700 900555"), three-part places ("City,
  Region, Country"), three-column pages and a sidebar with no heading of its own.

## How to pick up
In `backend/`: `uv run python -m app.scripts.reading_score --set data/<set> --offline --misses`
for each of the four sets. Every parser change must keep all four where they are.
