# 2026-12-30: app checks on the release pull request

## What changed

- `desktop.yml`, `desktop-stack.yml` and `extension-browser.yml`: each job
  has `if: ${{ !startsWith(github.head_ref, 'release-please--') }}`. The
  release pull request changes `desktop/` and `extension/` version numbers, so
  these started on every update of it; GitHub held each run for approval
  (34 of the last 40 Desktop app runs) and, at the weekly merge, the release
  commit's held runs ended as failures with no jobs.
- `run-release-checks.mjs` approves those three workflows' held runs on the
  release commit too (`SKIPPED`), once, without waiting, so they end as
  skipped. A refused approval only logs. Tests in
  `run-release-checks.test.mjs`.
- `ci.yml`, npm audit: the desktop row no longer passes `--omit=dev`. The
  desktop app has no `dependencies`, so that row checked nothing. Read whole,
  the lockfile had 8 advisories (1 moderate minimatch, 7 low through tar).
  `desktop/package.json` `overrides` now ask for tar ^8.2.3 and minimatch
  ^11.0.31: `npm audit` finds 0. The job name is unchanged.
- `.github/dependabot.yml`: `docker` (`/selfhost`), `docker-compose`
  (`/selfhost`, `/infra/aws/host`, `/infra/gcp/host`) and `terraform` (the four
  `infra` roots), weekly, `chore` prefix like the actions entry.

## Decisions

- Job-level `if` alone does not stop GitHub from holding a run: approval comes
  before any job is looked at. So the release script approves them, and the
  `if` keeps the approved runs from building anything.
- No `ignore` entries for the desktop overrides: `dependabot.yml` has no npm
  entry to attach them to, and adding one would open version updates for
  every npm package. The failed minimatch security pull request
  (`dependabot/npm_and_yarn/desktop/minimatch-11.0.31`) is what the override
  raise here makes moot; it can be closed.

## Left

- The older head commits' held runs still show "action required" on the
  release pull request. Nothing reads them.
- The first weekly release after this merges is the real test of the approval
  of the skipped runs.
