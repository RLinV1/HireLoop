# Tasks

## 1. Workflow

- [x] 1.1 Merge the release pull request in `.github/workflows/release.yml` and run Release Please again to make the release; verify the file parses as YAML
- [x] 1.2 Update `docs/releases.md` and `CLAUDE.md`; verify Prettier passes on them
- [x] 1.3 Note it in `docs/sessions/2026-12-11-releases.md`

## Workflow follow-up

- Archive in the same pull request with `openspec archive release-every-update --yes`.
- After Raymond turns on the Actions setting, rerun the Release workflow and check that v0.2.0 is tagged and released.
