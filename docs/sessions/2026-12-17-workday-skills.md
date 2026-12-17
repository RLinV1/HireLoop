# 2026-12-17: Workday skills

Branch `fix/workday-skills`. OpenSpec change `workday-skills` (not archived yet).

## What changed

On a real Workday My Experience page the applicant had four saved skills
(Python, PostgreSQL, TypeScript, Docker). The first fill added PostgreSQL and
TypeScript only; a later fill added nothing.

- Skills now have their own path (`fillSkills`, `addSkill` in `workday.js`),
  chosen at the top of `fillPrompt`. Other prompts behave as before and
  `pickInPrompt` is unchanged.
- With pills already in the box, each missing saved skill is added (names
  compared ignoring case). Nothing is removed, duplicated or unticked.
- Per skill: clear the box, close the list, click, type, search with
  `searchEnter`, wait up to about 6 seconds for options that were not on
  screen before the search. A new "No Items" node, or fresh options with no
  match after about 600 ms, ends the wait. Then pick. A failing skill is
  skipped; the box ends empty.
- A match is the skill's name, or the name plus one bracketed note. Not
  "Java" for "JavaScript", "C" for "C++", "Docker Swarm" for "Docker".
- The review says "Not added: ...; add them yourself".

## Causes

- Confirmed: the second fill added nothing because `fillPrompt` returned
  "kept" when the box held any pill. Read from the code.
- Reproduced in the fixture (old code fails, new code passes): a slow
  answer, a blank list first and old results left on screen, taken together
  (one test; the three were not run apart, so none is proven alone). The
  bracketed-name and no-items tests also fail on the old code.
- Not confirmed: why the first real run missed Python and Docker. The real
  list's behaviour (does it close after a pick, does it re-render in place,
  how it signals "no items") is only a guess from the fixture. If the real
  list re-renders the same nodes, `addSkill` falls back to any matching option
  after the 6 second wait.

## How to pick up

Send the main agent a recording of the real skills list and compare it with
`test/fixtures/workday-apply.html` (`W.search` sets delay, blank and
leftover). Run `npm test` and `npm run lint` in `extension/`.
