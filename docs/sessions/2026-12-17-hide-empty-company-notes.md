# 2026-12-17: hide empty company notes

Branch `fix/hide-empty-company-notes`.

## What changed

- The job's Company tab no longer says "HireLoop has no notes on {name} yet."
- When the tab would hold nothing (no brief facts, no posting text, no valid
  website, no Possible Connections), the job page draws no Company tab and no
  tab row. `?tab=company` opens the Overview. `hasCompanyContent`
  (`company-content.ts`) decides; `JobTabPanes` falls back to the Overview
  when it gets no Company pane.
- OpenSpec change `hide-empty-company-notes` (spec delta on
  `job-connections`). Not archived yet.

## Decisions

- With no Company tab a lone Overview tab would be a tab row of one, so the
  row is left out, as on the application page.
- Connections load only after applying, so a job with nothing else gets its
  Company tab when the user applies and the page reloads.
- `loading.tsx` still draws the tab row, since the skeleton cannot know yet.
  A job with no company content loses it when the page loads.

## Checked

No other web screen, doc or Android screen has an empty line about company
notes.

## Pick up

Archive the change in the pull request's last commit.
