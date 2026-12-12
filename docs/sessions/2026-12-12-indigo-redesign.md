# 2026-12-12: Indigo redesign

## What changed

Finished the indigo redesign Codex started in the main checkout's working
tree (left uncommitted on `fix/extension-sidebar`). The frontend part and the
extension icons moved to `feat/indigo-redesign`; the extension's popup and
side panel changes stayed behind, since they belong to the sidebar work.

- `frontend/src/shared-ui/tokens.css`: brand #5046c7 and its steps, indigo
  greys, new `nav*` tokens for the deep indigo seeker rail, retoned streak
  ramp and Applied chip. Codex had stripped the tokens' notes; they are back,
  with the new contrast ratios.
- Seeker rail: deep indigo, labelled rows with the wordmark from `lg`.
- Home: the four numbers are one tinted band (`StatTile on="summary"`), with
  a design kit row for it.
- Landing artwork, logo, favicon and extension icons recoloured.

## Decisions

- Rail controls ring with `nav-focus` (#b9b0ff): the brand ring is 2.24:1 on
  the rail, under the 3:1 a focus ring needs.
- The summary band clips its cells (`overflow-hidden`) and rings focus inset,
  so a hover fill or ring never pokes past the rounded corners.
- No spec delta: colour and layout only (`skip_specs`).

## Left open

- Signed-in screens (the rail, Home) were not screenshotted: the local stack
  was not running. Check them on a running stack.
- Many code comments still say "violet" where they mean the brand. Update
  them as each file is next touched.

## Pick up

Run the stack, sign in with a local test account and look at Home, Jobs and
Resumes at desktop and phone widths.
