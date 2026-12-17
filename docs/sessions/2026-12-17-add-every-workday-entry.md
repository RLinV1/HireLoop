# 2026-12-17: add every Workday entry

Branch `fix/add-every-workday-entry`. OpenSpec change `add-every-workday-entry` (not archived).

## What changed

Real Workday My Experience (2026-12-17): one saved draft panel made Fill add nothing, a filled Education panel kept an empty Field of Study, and a panel the applicant added with Add Another got a copy of job 1 with dates Workday called invalid.

- `fillSection` in `workday.js` no longer returns when a panel has content. It matches each filled panel to a saved entry (`IDENTITY`: company and title, school, address; case, punctuation and Inc/Corp endings ignored), fills only empty boxes, then adds a panel per unmatched saved entry, empty panels first.
- A filled panel that matches nothing stays untouched; nothing is added to its section; one "needs" result says how many saved entries were not found. Two panels of the same entry are both fine.
- `panelText` keeps any box that already has a value. "I currently work here" is skipped when the end date has a value.
- `main.js`: the general fill skips every element whose id is in a repeatable panel (`inPanel`), decided by id, so a redrawn panel is safe. This was the source of the copied job and its half dates.

## Left

Nothing known. A panel whose company and title were both edited by the applicant counts as unknown on purpose.
