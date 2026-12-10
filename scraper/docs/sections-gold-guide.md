# The gold test set's labeling guide

For every line of a posting, decide which ONE section it belongs to **by what it
says**, as a careful human reader would. Ignore how the employer formatted it.
Label blind, without running the parser.

| Label | What belongs there |
|---|---|
| `company` | What the company does, products, mission, values, culture, funding, customers, size, "why join us" about the company, "About <Company>". |
| `role` | What this role or team is, in summary: its purpose, a narrative overview, what the hire will broadly work on, "About the role". |
| `responsibilities` | Specific duties, or what the hire will do or learn ("Develop features", "What you'll learn: X"). Usually verb-led. |
| `requirements` | Must-haves: degree or enrollment, graduation date, years, required skills, work authorization, citizenship, export-control eligibility, must relocate or work on site, languages. |
| `preferred` | Nice-to-haves: "preferred", "bonus", "a plus", "ideally". |
| `pay` | This role's pay: ranges, amounts, how pay is structured. A pay-transparency sentence that STATES an amount is `pay`. |
| `benefits` | Perks: insurance, 401(k), PTO, leave, stipends, wellness, relocation help, equity as a perk with no amount, events. |
| `logistics` | Where and when: location, office, hybrid or remote, schedule, hours, start date, term dates, duration, program dates, hiring timeline. |
| `apply` | How to apply and the process: steps, interview stages, referrals, deadlines, what to submit. |
| `legal` | Boilerplate: EEO, accommodations, privacy, fraud warnings, background checks, E-Verify, pay-transparency boilerplate WITHOUT an amount, AI-use notices, tags like "#LI-Hybrid". |
| `intro` | Only a posting's very first lines when they are a generic tagline about neither company nor role (rare). |

## Rules

- A heading line gets the label of the content it introduces.
- One label per line; if it mixes two, pick what most of it is about.
- Judge each line on its own, not by the heading above it: pay under "Benefits" is
  `pay`, an EEO line under "Requirements" is `legal`.
- Export control or ITAR eligibility the applicant must meet is `requirements`; a
  generic compliance notice is `legal`.
- Hiring timelines and term dates are `logistics`; interview steps are `apply`.
- "What you'll learn" is `responsibilities`. Perks offered to the intern (a mentor,
  intern events) are `benefits`.
- Bullets listing team names or product areas are `company` if about the company's
  products, `role` if about teams this role could join.
- Use no label outside these eleven.

## Adding a posting

Label every non-blank line, then add it to `tests/fixtures/sections_gold.json`: its
`text`, its provider as `ats` (Workday postings score as their own group), and a
`labels` list as long as `text.split("\n")` with null for each blank line. Run the
report (`tests/test_sections_gold.py`'s docstring) and raise the floors only
upward.
