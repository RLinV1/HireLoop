# 2026-12-10: varied reading set

- Added `backend/app/scripts/make_varied_set.py` and `backend/data/reading_set_varied/` (13 made-up people, PDF and one DOCX, each with an answer key and contact header).
- Covers true two-column pages, Word/Google Docs/designer-style PDF exports, UK/India/Germany/Canada/Australia formats, numeric/ISO/DD.MM.YYYY dates, Ph.D./MBA/associate/bootcamp degrees.
- Rules-only offline score: 205/355 fields (57.7%), 35/47 entries, header 57/78. Parser files were not changed.
- Pick up: run `uv run python -m app.scripts.reading_score --set data/reading_set_varied --offline --misses` and fix the rule-based misses (numeric dates in two-column pages, "(Hons)" degrees, header phone and place).
