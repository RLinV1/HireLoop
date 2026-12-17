## Why

On a real Workday My Experience page (2026-12-17) the applicant had four saved skills (Python, PostgreSQL, TypeScript, Docker). The first fill added only PostgreSQL and TypeScript. A later fill added nothing, because the box already held a pill and the fill treated the box as done. Typing "Python" by hand left the list blank for a while.

## What Changes

- Skills are filled apart from other prompts. With pills already in the box, each saved skill that is missing is added (names compared ignoring case). Nothing is removed, duplicated or unticked.
- Each skill: clear the box, open the list, type, search with Enter, then wait up to about 6 seconds for results that belong to this search, through a blank or slow list. A clear "no items" answer ends the wait at once.
- A longer option name counts only when it is the same skill plus a bracketed note, such as "Python (Programming Language)". "Java" is not "JavaScript", "C" is not "C++", "Docker Swarm" is not "Docker".
- A skill that fails does not stop the rest. The box ends empty and the list closed.
- The review names the skills that were not added.

The cause of the first fill's misses is not confirmed; the new wait and match rules cover the likely ones.

## Impact

- `extension/src/content/workday.js` (`fillSkills`, `addSkill`, one branch in `fillPrompt`).
- Tests in `extension/test/workday.test.js`; the fixture `workday-apply.html` can now answer slowly, show a blank list first and keep old results on screen.
- `extension/README.md`, a session note. No server change.
