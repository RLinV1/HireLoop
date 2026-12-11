# 2026-12-11: held-out resume sets, and parser fixes they found

PR #17 brought the four reading sets to about 100%, but the parser was tuned
against them. This session measured the parser on resumes it had never seen.

## What changed
- **Two blind sets.** Agents that were not allowed to open the parser wrote
  `backend/data/reading_set_heldout/` (20 resumes, `make_heldout_set_a.py`
  and `make_heldout_set_b.py`) and `backend/data/reading_set_holdout2/`
  (12, `make_holdout2_set.py`). They cover careers outside tech (CPA,
  teacher, nurse, pharmacist, electrician, store manager, paralegal, army
  officer, academic...), about 30 countries, and new layouts (company first, date
  gutter, functional resume, small caps, Word tab stops and tables, a
  sidebar). Key convention kept: publications are projects titled by the
  whole citation; a season is keyed as its year.
- **Parser fixes**, each general, all in `app/utils/resume_parser.py`, with
  tests at the end of `tests/test_resume_parser.py`: letter-spaced and
  small-caps headings with uneven gaps; "–" and ">" bullets; more headings
  (Academic Qualifications, Career History, Academic Appointments, Selected
  Publications, Grants, Licences); "2021/04" and "since 2021" dates; private
  use glyphs from web fonts around dates; city-states, two-word cities and
  bare big cities (from the gazetteer) as places; issuer in brackets; awards
  with "(2019)"; role above a dated organization line; "Title — Org, Place
  Dates" after paragraph bullets; a company line above a dates-left role;
  more role words (Leader, Apprentice, Executive, Worker...); world degrees
  (B.E., B.Ed., B.Pharm., LL.B., Diploma, Licenciatura, Bacharelado...);
  "Modules:" and "Units:" as coursework. Four learned headings the rules now
  name were dropped from `learned_headings.json`.

## Scores (rules only, `--offline`)
| Set | Before | After |
|---|---|---|
| heldout (20, tuned against this session) | 561/907 61.9%, 108/137 entries, header 92.5% | 831/914 90.9%, 132/137, header 100% |
| holdout2 (12, never tuned against) | 306/484 63.2%, 67/83 entries | 378/484 78.1%, 73/83 |
| made-up, hard, personas, varied | 99.9 / 100 / 100 / 100% | unchanged |

`reading_scores.json` was not updated: its runs include the model, and these
were rules-only.

## What is left
- **Real accuracy on unseen resumes is about 78%** (holdout2). Keep holdout2
  untuned; build a fresh blind set when it is used up.
- Known misses on the held-out set: Irish "Co. Cork" places, one-line
  "Degree, Field, School, City, Country  Dates" education (academic CV),
  citations wrapped over lines read as several projects, "Nitec" and
  "Master 2" degrees, "(part-time)" in a field.
- No AI run on the new sets (the sandbox has no model). Run
  `uv run python -m app.scripts.reading_score --set data/reading_set_holdout2`
  with `SCOUT_*` set to see the combined score.

## How to pick up
`cd backend && uv run python -m app.scripts.reading_score --set data/reading_set_holdout2 --offline --misses`
