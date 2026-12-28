# Resumes of graduates and more job types

- Raymond asked for more resumes, of different job types and graduates. Scored the 83 made-up resumes, then wrote 18 more in one-off scripts (law, medicine, MBA, nursing, teaching, accounting, PhD, high school, trades, psychology, military, marketing, hotel, social work, pharmacy, architecture, MFA) and fixed what read wrong. The layouts that failed are now `backend/tests/test_resume_parser_job_types.py`.
- Rules-only reading score over all six sets: 4397/4588 (95.8%) to 4428/4589 (96.5%). `reading_set_holdout2`, still untuned: 389/484 (80.4%) to 397/484 (82.0%). Its first run after the change showed two faults the change itself made (an award with a year read as a school, a place before a dash lost). Those were fixed with general rules; no older miss in it was looked at.

**Decided:** in Education, a year alone is written out as "Expected 2022" before the entries split, so one rule reads every graduation date.

**Left:** "Master of Arts in Teaching, Elementary Education" keeps only "Teaching". The AI reading was not scored (no model on this machine). `data/reading_scores.json` is unchanged, since its runs include the model.
