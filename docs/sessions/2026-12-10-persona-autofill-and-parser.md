# 2026-12-10: resume to filled form, on mock hiring-system sites

Raymond asked to test the autofill on fake job sites, using profiles made
from resumes, to test the resume parser too, and to use a real local Ollama
model for the AI parts.

## What changed
- **Persona resume set** `backend/data/reading_set_personas/`
  (`app/scripts/make_persona_set.py`): eight made-up working people (senior
  engineer, nurse moving to health tech, international master's student,
  PhD, marketing manager, mechanical engineer, bootcamp graduate, new
  graduate), five PDFs printed by Chrome and three Word files, in layouts
  the older sets lack (sidebar, Google Docs export, Word page header, Word
  table, "Company | Title | Dates"), each with an answer key that includes
  the contact header. `reading_score` now also scores the header
  (`read_header`) when a key gives it.
- **Parser and extraction fixes** (each with a test or fixture): "Title
  Dates" over "Company  Location" (Jake's layout) lost the company and
  merged bullets; unmarked bullets with no full stop ran together; "Aug 2023
  – Expected May 2027" lost the start; Word table cells one a line
  (Title / Company / Location / Dates) swapped title and company; a place on
  its own line became a bullet; "Title, Company — City, ST" (Google Docs);
  a trailing comma on a school; certification issuer after the last dash;
  roles outside tech (Teacher, Nurse...); Word page-header contact details
  were never read (an upload filled no phone or email); a sidebar of
  one-word lines made extraction pick the wrong PDF mode; wrapped date
  ranges and degrees in a narrow column; "MIT CSAIL Cambridge, MA".
- **Extension fixes**: "entitled to work", "Program" (field of study) and
  "Job Function" (title) labels; a "Please list ... state(s)" question no
  longer gets the state; a state combobox is searched by the state's name,
  not its code; Master's Degree vs the MBA option and PhD vs MD on
  Greenhouse's degree list; a bare "Protected Veteran" option.
- **Mock sites** in `extension/test/fixtures/`: `ats-taleo.html` (table
  layout, labels in cells), `ats-icims.html` + `ats-icims-frame.html` (form in
  a same-site frame), `ats-greenhouse.html/.jsx` (React, react-select
  education block), `ats-custom.html` (web components, controlled box,
  phone mask, state combobox, date input, contenteditable). The page server
  bundles any `<name>.jsx` at `/bundle/<name>.js`.
- **Runs**: `npm run test:personas` (`test/browser/personas.mjs`) and
  `npm run test:ollama` (`test/browser/ollama.mjs`, for Raymond's machine).
- **Setting** `RESUME_MODEL_WAIT_SCALE` (default 1): multiplies the 10-40 s
  a model gets to read an upload, so a local Ollama can finish. In Compose,
  `.env.example` and `selfhost/README.md`.

## Results (this sandbox, no model: every upload read by the parser)
| Check | Before | After |
| --- | --- | --- |
| Parser, persona set (fields right) | 63.7% | 95.2% |
| Parser, made-up set | 73.4% | 80.7% |
| Parser, hard set | 71.7% | 80.7% |
| Header (email, phone, place, LinkedIn, GitHub, site) | the Word-header resume gave none | 48/48 |
| Saved from the resume, persona run | | 93/96 |
| Fields filled right, 8 people x 8 sites | 1114/1144 (97.4%) | 1131/1144 (98.9%) |

The 13 misses left all come from the reading, and leave the field blank,
never wrong: Aisha's PhD degree and field (a sidebar PDF read in plain mode)
and Tom's bootcamp "Software Engineering Immersive" (a school line with no
degree). Fill of correctly saved data: no misses.

Also run: backend `pytest -n 4` 3218 passed, 131 skipped (Tectonic bundle
and the removed engine); ruff clean; extension `npm test` 59/59,
`test:browser` 12/12, `test:e2e` 24/26 (the two misses open the web app at
:3000, which wasn't started in this run).

## Not done / open
- **No real model was run.** The sandbox's network blocks registry.ollama.ai
  (approval to allow it was not answered) and Raymond's computer wasn't
  reachable. `npm run test:ollama` on his machine runs the reading score and
  the persona run with drafts on a local model. Untested here; the drafting
  part was written against the panel's existing Draft answer flow.
- Real Workday/Greenhouse pages are still untested (same network block).
- Parser ceilings listed in `backend/app/utils/CLAUDE.md` (a company line
  with no place in a section with no bullet glyphs; plain-mode text loses
  PDF gaps; non-US places without a gap).

## How to pick up
Stack: `docker compose -f selfhost/docker-compose.yml up -d --build --wait api`
(here with `EXTRA_CA_FILE`, `TECTONIC_BUILD=skip`, `AUTH_AUTOCONFIRM=true`).
Then in `extension/`: `CHROME_PATH=/usr/bin/google-chrome npm run test:personas`.
Parser score: `uv run python -m app.scripts.reading_score --set data/reading_set_personas --offline --misses`
in `backend/`. Rebuild the API image after a parser change, or the run
still uses the old parser.
