## Why

The desktop app's Swipe deck could be narrowed by Date Posted only. The Jobs page also filters by workplace, job type, experience and visa sponsorship, and the matches route already takes those filters, so an applicant who wants only remote internships had to skip everything else by hand.

## What Changes

- A Filters button on the Swipe screen opens Workplace (Remote, Hybrid, On-Site), Job Type (Internship, Full-Time, Part-Time, Contract), Experience (Entry Level / New Grad, Experienced) and Sponsors Visas, with Clear filters. The button shows how many are on.
- Each change deals the deck again with the same query parameters the Jobs page sends. The choice is remembered.

Pull request: `feat(desktop): Workplace, Job Type, Experience and visa filters on the deck`.

## Impact

- `desktop/src/core/deck-filters.ts` (new, tested), `api.ts`, settings, IPC, the Swipe screen, the stand-in, docs.
