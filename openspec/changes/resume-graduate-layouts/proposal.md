# Resumes of graduates and more job types are read right

## Why

Eighteen made-up resumes for other jobs and degrees (law, medicine, MBA, nursing, teaching, social work, pharmacy, PhD, MFA, trades, hotel work, the military) showed common layouts the parser misread. "Legal Experience" was no heading, so its jobs were saved as schools. A degree and its school on one line gave the second degree the first one's school. A graduation year with no month was dropped.

## What Changes

- Headings for more fields: Legal, Healthcare, Military, Sales and Field Experience, Clinical Rotations, Practicum, Student Teaching, Licensure, Bar Admissions, Honours.
- "Degree, School, Year" on one line, and a degree line over its school, name the right school.
- A graduation year alone, "Class of 2027" and "Graduated May 2025, GPA 3.6" are dates.
- More degrees: J.D., Juris Doctor, M.D., D.N.P., D.D.S., D.V.M., Ed.D., A.A.S., M.S.W., M.P.A., M.Acc., M.Arch.
- A role and its employer with a gap or commas between them split, and "(Summer 2024)" or "| Summer 2024" dates a role.
- Latin honors with no field to follow are the school's honors, and a semester abroad is a line of its school.

## Impact

- `backend/app/utils/resume_parser.py`, `backend/app/utils/learned_headings.json`
- Reading score, rules only, 83 made-up resumes: 95.8% to 96.5%. The 12 resumes the parser is never tuned on: 80.4% to 82.0%.
