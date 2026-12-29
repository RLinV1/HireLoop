## Decisions

- **The lines live in pull request descriptions, not in files.** A file for each change would have to be stamped with a version and cleared at each release. The changelog entry already names each release's pull requests, so the workflow reads their descriptions. A line can be reworded until the release goes out.
- **The workflow writes `whats-new.json` on the release branch**, after it tidies the changelog. The file ships in the web build, so a self-hosted server asks nobody for it.
- **Nothing to forget.** A feature without a line fails the Versions check. A feature merged before the check falls back to its title. A release with nothing to name says "Fixes and small improvements." `check-version.mjs` fails a release whose version the file lacks.
- **At most five lines a release, 100 characters each.** Features come before fixes.
- **Nothing is stored about who has read it.** The first plan, a popup shown once to each account, needed a migration; Raymond dropped it.
- **Releases before this change are written by hand**, and early ones that changed nothing a user notices are left out.
