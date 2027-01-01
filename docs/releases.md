# Releases

HireLoop has one version number for the whole app: the web app, the API and
the Chrome extension ship together. It follows semantic versioning
(`MAJOR.MINOR.PATCH`) and is set from commit titles by
[Release Please](https://github.com/googleapis/release-please), which runs
in GitHub Actions. Nothing here runs inside the HireLoop stack.

## How a release happens

1. Every pull request is squash-merged with a Conventional Commit title
   (`feat(extension): ...`, `fix(parser): ...`).
2. On each push to `main`, `.github/workflows/release.yml` opens or updates
   one pull request titled `chore: release X.Y.Z`. It holds every change
   since the last release: the version raise and the new `CHANGELOG.md`
   entry, grouped as Features, Fixes, Speed and Reverts. `docs`, `test`,
   `refactor` and `chore` commits are left out of the changelog and open no
   release pull request on their own.
3. **Releases are grouped, once a week** (Raymond, 2026-12-12: "small updates
   shouldn't be a whole new version"; this replaces the one-version-per-update
   rule of 2026-12-11). Every Monday at 15:00 UTC the same workflow approves
   and waits for the release pull request's own checks (below), which takes
   about 16 minutes, then stops. It never merges. With no release pull request
   open, the weekly run does nothing.
4. **Raymond approves each release** (Raymond's call, 2027-01-01; before that the
   weekly run merged by itself). To approve, run the Release workflow from the
   Actions tab (Run workflow on `main`), on any day. It runs the checks if they
   have not passed on the newest commit, merges the release pull request, tags
   `vX.Y.Z`, makes the GitHub Release with the same notes, and attaches
   `hireloop-extension-X.Y.Z.zip` and the desktop app's installers. Until then
   the release pull request stays open and keeps collecting changes. The merge uses the
   workflow's own token, so it starts no new run; the workflow's second
   Release Please step makes the release. It merges only a pull request from
   this repository whose branch starts `release-please--branches--main` and
   whose author is `github-actions[bot]`, at the head it checked. If Release
   Please ever runs with another token (a personal token or an app), update
   that check in `release.yml`, or the run quietly does nothing.
5. Raymond may also merge the release pull request himself once its required
   checks have passed on its newest commit; the push run that follows makes
   the release. A merge to `main` after the weekly run gives the pull request a
   new commit with no checks, so then run the workflow instead. Coding agents
   never merge or edit a release pull request, and never run the Release
   workflow unless Raymond asks for that release.

## The Android app

Each release attaches `HireLoop-android.apk`, signed with HireLoop's own key.
Without the key the `android-apk` job says so and attaches nothing. The Android
app workflow also signs the release build of each push to `main` that changes
`android/` and keeps it as the run's **hireloop-android-release** artifact, for
trying on a phone before a release. Pull requests build it unsigned: they never
get the key, since their code could copy it. Both check that Android can't
debug the app (`android/scripts/check-release-apk.sh`).

To set the key up once, with a JDK installed (`keytool` comes with it), in an
empty folder outside the repository:

1. Make the key. It asks for a password twice; use a long one.

   ```bash
   keytool -genkeypair -keystore hireloop.jks -alias hireloop -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=HireLoop"
   ```

2. Turn it into text: `base64 -w0 hireloop.jks > hireloop.jks.txt` (on a Mac,
   `base64 -i hireloop.jks -o hireloop.jks.txt`).
3. On GitHub, open the repository's Settings > Secrets and variables > Actions
   and add two repository secrets with New repository secret:
   - `ANDROID_KEYSTORE_BASE64`: the contents of `hireloop.jks.txt`
   - `ANDROID_KEYSTORE_PASSWORD`: the password you typed
4. Delete `hireloop.jks.txt`.
5. Check it: Actions > Android app > Run workflow on `main`. The run's
   artifacts list **hireloop-android-release**, and its "Check the release
   build" step says the app is signed with HireLoop's key.

Two more secrets are only for a key made another way: `ANDROID_KEY_ALIAS`
when its alias is not `hireloop`, and `ANDROID_KEY_PASSWORD` when the key has a
password of its own (a `keytool` key as above uses the keystore's).

**Keep `hireloop.jks` and its password somewhere safe, with a copy.** An update
signed with another key does not install over the app: with the key lost, every
user must uninstall it first. Never commit it (`.gitignore` leaves out
`*.jks`).

## The images each release publishes

The Release workflow's `images` job builds `hireloop-api` and `hireloop-web` at
the release's tag, on GitHub's own `amd64` and `arm64` machines, and pushes
them to `ghcr.io/rlinv1`. `image-tags` then joins the two under `X.Y.Z` and
`latest`. `selfhost/docker-compose.release.yml` names the current version, and
Release Please raises it (the lines marked `x-release-please-version`).

**Once, after the first release with images:** GitHub makes a new package
private. Open each one from the profile's Packages tab, then Package settings >
Change visibility > Public. Until then only the owner can download them.

If one build fails, use "Re-run failed jobs" on that run. The live site does
not use these images: its deploys build their own.

## Each change listed once

Squash-merge every pull request. A pull request merged with "Create a merge
commit" reaches `main` twice: as its own commits and as the merge commit,
whose message GitHub fills with the pull request title. Release Please reads
both, so the change showed up twice in the 0.15.0 notes (2026-12-13:
"pick the resume a job gets before the fill" as 616916c and 364b3f2).

The Release workflow tidies this up on every run, after Release Please has
written the release pull request:
`.github/scripts/dedupe-release-notes.mjs` drops a merge commit's line when
that pull request's own commits are also listed, and lists repeated text
once. It edits the release pull request's body (the GitHub Release notes are
read from it) and the newest `CHANGELOG.md` entry on its branch. Release
Please writes both again on the next push, and the step tidies them again.
If the step fails, the notes keep the repeats and the release still goes out.

To stop the repeats at the source, set Settings > General > Pull Requests to
squash merging only: untick "Allow merge commits" and "Allow rebase merging",
and set the squash commit message to "Pull request title". A
`BEGIN_COMMIT_OVERRIDE` block in a merged pull request's body does not fix a
merge-commit repeat: Release Please applies it to every commit of that pull
request, the real one included.

The version moves once per release, from everything in it: a week with three
fixes and a feature goes from 0.12.2 to 0.13.0, not through 0.12.3, 0.12.4,
0.12.5 and 0.13.0.

## What's New, in plain English

The web app's What's New panel (the confetti icon in the top bar) lists each
release's key changes for users. The changelog's commit titles are for
developers, so the text comes from pull request descriptions:

- A `feat` or `fix` pull request has a line `What's New: <title>. <detail>`, at
  most 240 characters, in words any job seeker understands: a short title, then
  what it does for them. A fix says what no longer goes wrong. A change users won't
  notice says `What's New: none`. The Versions check fails without the line.
- On every run, the Release workflow's `.github/scripts/whats-new.mjs` reads
  the pending release's pull requests and writes their lines into
  `frontend/src/lib/whats-new.json` on the release branch, features first and
  at most five, with fixes in their own Bug Fixes list, at most five too. A line can be reworded in its pull request until the release
  goes out; the next run picks it up.
- A feature merged without a line shows its title. A release with nothing to
  name says "Fixes and small improvements."
- `check-version.mjs` fails when the file's newest version is not the
  manifest's, so a release can't go out without its entry.

Never add an entry to `whats-new.json` by hand for a coming release. Fixing the
words of a past one is fine.

## How the number moves

While the version is below 1.0.0:

| Commit                                  | Bump                   |
| --------------------------------------- | ---------------------- |
| `fix:`, `perf:`                         | patch, 0.2.0 → 0.2.1   |
| `feat:`                                 | minor, 0.2.1 → 0.3.0   |
| `feat!:` or a `BREAKING CHANGE:` footer | minor too, until 1.0.0 |

From 1.0.0 on, a breaking change raises the major number. To force a version,
put `Release-As: 1.0.0` in a commit body.

## Where the version lives

`.release-please-manifest.json` holds the current version. Release Please
writes the same number into `package.json`, `frontend/package.json`,
`frontend/package-lock.json`, `extension/package.json`,
`extension/package-lock.json`, `extension/manifest.json`,
`desktop/package.json` and `desktop/package-lock.json` (the list is
`extra-files` in `release-please-config.json`; the desktop app shows it as
its version). It also raises the marked lines in
`selfhost/docker-compose.release.yml`. Never edit these by hand.
`.github/workflows/versions.yml` runs `.github/scripts/check-version.mjs` on
every pull request and push to `main`, and fails if any of them disagree; it
also runs the release-notes tidy-up's tests. A new file that carries
the version goes into `extra-files` and that script.

The Python packages (`backend/`, `scout/`, `scraper/`) keep `0.1.0`: they are
internal, and bumping them would also change `backend/uv.lock`.

## Where people see the version

- The web app's account menu (the photo at the top right) ends with
  "HireLoop vX.Y.Z", linked to the Releases page. The number is
  `frontend/package.json`'s, read at build time (`src/lib/update-check.ts`).
- When a newer GitHub Release exists, a second line says "vX.Y.Z is out" and
  links to its notes. The web server asks `api.github.com` for the latest
  release at most every 12 hours and waits at most 3 seconds; with no answer it
  shows nothing. `UPDATE_CHECK=off` in `selfhost/.env` turns the check off
  (`selfhost/NO-PHONE-HOME.md`). A fork that publishes its own releases sets
  `UPDATE_CHECK_REPO=owner/repo`.
- The extension's popup shows its version beside its name, from
  `manifest.json`. When the website's `GET /api/extension-version` names a newer
  one, the panel says so (`extension/README.md`, "Update an unpacked install").

## One-time setup on GitHub

Release Please opens its pull request with the workflow's own token. In the
repository's Settings > Actions > General > Workflow permissions, choose
"Read and write permissions" and tick "Allow GitHub Actions to create and
approve pull requests". Without it the Release workflow fails with
"GitHub Actions is not permitted to create or approve pull requests".

A pull request opened by that token gets no check results of its own:
GitHub holds its runs for approval. `main` requires checks (`docs/ci.md`,
"Required checks"), a personal repository cannot exempt GitHub Actions from
that rule, and the rule counts only the pull request's own runs. Runs of the
same workflows started with `workflow_dispatch` on the release commit do not
count: the weekly run of 2026-12-21 started them, all passed, and the merge
was still refused ("14 of 14 required status checks are expected"). So
before the merge, `.github/scripts/run-release-checks.mjs` approves the
release pull request's held CI, OpenSpec and Versions runs on the head commit
(the job's `actions: write`), once each, and waits up to 45 minutes for them.
If GitHub refuses the approval, the run stops and says so: approve the
waiting runs on the release pull request yourself, then run the Release
workflow again.

The release is not merged when a check fails, or when `main` changed while the
checks ran: the tag would then cover a change its notes do not list. Run the
Release workflow again. The workflow's own merge starts no Release run. The
release pull request needs no OpenSpec change: its changelog entry is the
record.

The Scrape jobs workflow (`.github/workflows/scrape-jobs.yml`) publishes the
job postings snapshot to its own `job-postings` branch, never `main`, so it
never makes a version or a pull request.

## First release

Version 0.1.0 is everything built before numbered releases (summed up by hand
in `CHANGELOG.md`). `bootstrap-sha` in the config makes Release Please start
counting after that point; it matters only until the first tag exists.
