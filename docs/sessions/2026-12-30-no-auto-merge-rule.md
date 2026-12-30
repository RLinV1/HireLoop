# No auto-merge by coding agents

- Raymond asked to remove the auto-merge command. `CLAUDE.md` now says to open a pull request and stop, and to merge only when Raymond asks for it.
- This reverses the 2026-12-27 rule.

**Left:** `.github/workflows/auto-merge.yml` is unchanged. It does nothing while `AUTO_MERGE_TOKEN` is not set. If that secret is added, it turns auto-merge on for each of Raymond's pull requests.
