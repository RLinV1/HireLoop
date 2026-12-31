# Hide AI training gigs (2026-12-31)

## What changed

- Every list of jobs leaves out AI training gigs (AI trainer, tutor, rater and survey work), whichever source they came from. The rules are in `backend/app/services/ai_training.py`.
- All Filters has **Show AI Training Gigs**, off by default (`?ai_training=true`). Android and iPhone draw it from `shared/app-contract.json`.

## Decisions

- Raymond asked for this: HireLoop is for full-time jobs and internships. He wanted a choice in the filters, off by default, not a setting. So there is no column and no migration.
- The rules come from 70,310 real list postings read that day. Prolific is matched by name, because its survey studies ("Gujarati Speaker") say nothing about AI.
- Staff annotators and data collection jobs stay. SpaceX's AI Tutor postings are hidden, though they may be staff jobs, because they are AI training.
- A company's own page still lists its gigs, as it does for a hidden company.

## What is left

- Titles that do not say what they are still show: RWS "AI Data Specialist - Maltese", Innodata "AI Voice Evaluation Specialist" and "Data Annotator - Hybrid", Weekday AI "Generalist".
- The added cost of the title check on the live database is not measured.
- The pull request that removes the Prolific and Invisible Technologies boards (RLinV1/HireLoop#678) is separate. Neither needs the other.
