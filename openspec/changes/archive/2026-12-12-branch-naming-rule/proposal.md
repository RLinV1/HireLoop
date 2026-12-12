## Why

Most of the repo's branches were named `claude/project-thread-<random>`, so
nobody could tell from a branch list what each one held. Raymond asked for
branch names that say what the work is.

## What Changes

- Root `CLAUDE.md` (Conventions) gains a branch-naming rule: `<type>/<topic>`,
  with the pull request's Conventional Commit type and a short kebab-case
  topic; one branch per pull request; tool-made names are replaced by a
  descriptive branch before a pull request opens; merged branches are deleted.
- Session note in `docs/sessions/`.

## Capabilities

### New Capabilities

None. This is a contributor rule with no change to how HireLoop behaves
(`skip_specs: true`).

### Modified Capabilities

None.

## Impact

Docs only: `CLAUDE.md`, `docs/sessions/`.
