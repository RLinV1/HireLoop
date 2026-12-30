# Score a resume by the skills it really shows

## Why

Tests on real postings and resumes showed wrong answers. C++ counted as C, "go to market" as Go, and a TS/SCI clearance as TypeScript. "Python, Java, or C++" asked for all three. UK and Indian phone numbers and headings such as "Research Experience" counted as missing. "Python 3" counted as a result and "five engineers" did not. Tailor used another matcher, so it could disagree with the score, and it threw away any rewording of a bullet with an amount such as 50K+.

## What Changes

- One matcher for the score, Tailor, missing skills and Fit to One Page.
- A list joined by "or" asks for any one of its skills.
- More headings, phones and job title spellings are read. Versions and years are no longer results.
- Tailor keeps a rewording that repeats the bullet's own amount.

## Impact

- `backend/app/services/skill_catalog.py`, `ats_score.py`, `keywords.py`, `fit_page.py`, `truth_rule.py`. No migration. Scores change for existing resumes.
