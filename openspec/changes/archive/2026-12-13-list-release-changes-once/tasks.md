## 1. Tidy-up script

- [x] 1.1 Write `.github/scripts/dedupe-release-notes.mjs` with the two rules (merge commit covered by its branch, same text once)
- [x] 1.2 Tests in `.github/scripts/dedupe-release-notes.test.mjs`, run by the Versions workflow
- [x] 1.3 Check it against the open 0.15.0 release pull request: it removes the eight merge-commit lines and nothing else

## 2. Workflow and docs

- [x] 2.1 Run the script in `release.yml` after Release Please, with a full-history checkout
- [x] 2.2 `docs/releases.md` and `CLAUDE.md`: squash-merge, the tidy-up step and the repository settings
