# Visible edge on the landing pages' secondary buttons

## Why

Raymond could barely see Add to Chrome on the home page: a 6% grey fill with no border on white.

## What Changes

- The landing pages' secondary button is white with the same edge as the app's own secondary button, in light and dark mode.
- Deny on the Claude connect page, which copied the old look, gets the same edge.

## Impact

- `frontend/src/app/(landing)/buttons.tsx`, `frontend/src/app/connect/claude/consent-form.tsx`, `frontend/docs/design.md`. Looks, no behavior: no spec change.
