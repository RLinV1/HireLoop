# Proposal

## Why

Raymond wants written documentation for every fix and feature. Pull requests
and session notes say what changed, but nothing keeps a current, testable
description of how HireLoop behaves. OpenSpec gives each change a proposal,
spec updates and a task list, and merges the specs once the change ships.

## What Changes

- Set up OpenSpec 2.3.0 in `openspec/` with HireLoop's project context and
  artifact rules in `openspec/config.yaml`.
- Add the OpenSpec agent skills to `.claude/skills/` (also seen through the
  `.agents` link).
- Add a repo-wide rule to `CLAUDE.md`: every pull request carries one OpenSpec
  change, and archives it in the same pull request before merge.
- Add `openspec/README.md` with the commands people and agents run.
- Add a GitHub Actions check that runs `openspec validate --all --strict` on
  every pull request.

Pull request: `chore(openspec): set up OpenSpec for every change`.

Out of scope: backfilling specs for features built before this change. Specs
grow as each feature is next touched.

## Capabilities

### New Capabilities

None. This is tooling and process; no app behavior changes.

### Modified Capabilities

None.

## Impact

- New: `openspec/`, `.claude/skills/openspec*`, `.github/workflows/openspec.yml`.
- Changed: `CLAUDE.md` (new OpenSpec section, docs list).
- No runtime, schema or network changes in HireLoop itself.
