# Tasks

## 1. Setup

- [x] 1.1 Run `openspec init --tools claude --scope project` and verify `openspec/config.yaml` and `.claude/skills/openspec*/SKILL.md` exist
- [x] 1.2 Write HireLoop's context and rules into `openspec/config.yaml` and verify `openspec instructions proposal --change add-openspec-workflow` prints them

## 2. Rules and docs

- [x] 2.1 Add the OpenSpec section to the root `CLAUDE.md` and verify it names the propose, apply and archive steps
- [x] 2.2 Write `openspec/README.md` and verify each command in it runs
- [x] 2.3 Add `.github/workflows/openspec.yml` and verify `openspec validate --all --strict` passes locally
- [x] 2.4 Add the session note `docs/sessions/2026-12-11-openspec.md`

## Workflow follow-up

- Archive this change in the same pull request with `openspec archive add-openspec-workflow --yes`.
