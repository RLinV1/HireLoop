# 2026-12-31: five small website bugs

## What changed

- `jobs/not-interested-button.tsx`: a saved job's toast says it is off the Tracker, and Undo calls `saveJob` after `swipeUnpass` (which deletes the skipped row).
- `auto-apply/permission.tsx`: `ask()` skips the question only when the read says enabled; a failed read (null) asks.
- `app/actions.ts`: `signOut` falls back to `signOutHere` (local scope) when the global sign-out returns an error or throws.
- `experiences/intake.tsx`: both draft sheets take the focus on open (`sheetRef`, `tabIndex={-1}`, `aria-modal`) and give it back on close.
- `applications/create-event.tsx`: the action's rejection is caught, as Notes and Saved Searches do.

## Decisions

- Not Interested stays on saved jobs (it was allowed on purpose). Notes on a saved job are still lost by Undo, because the API's Undo deletes the row; noted below.

## Left

- `DELETE .../pass` deletes a skipped row with its notes, Apply By and offer. A row that holds any of them was on the Tracker, so the API could put it back to saved instead.
- The draft sheet has no Tab trap; `shared-ui/sheet.tsx` would add one.

## Pick up

No local frontend run in this session (dependencies not installed): CI's lint, format, type check and tests are the check.
