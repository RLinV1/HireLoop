# 2026-12-23: desktop, build-tool advisories

Branch `fix/desktop-build-tool-advisories`.

## Found

- `npm audit` in `desktop/` (dev dependencies included) showed 5 high and 5
  moderate advisories, all inside electron-builder 26.18.0, the newest
  release: tar 7, plist 3, minimatch 9 and 10, and app-builder-lib's pinned
  semver 7.7. CI's audit uses `--omit=dev`, so it showed none.

## What changed

- `desktop/package.json` `overrides`: tar ^8.1.12, plist ^5.0.1, and
  minimatch ^11.0.22 and semver ^7.8.6 scoped to app-builder-lib and
  @electron/universal. `npm audit` now reports 0.
- `desktop/CLAUDE.md` (Rules): why, and when to drop them.

## Checked

- plist 5's `build`/`parse`, tar 8's `extract`/`create` and minimatch 11's
  `minimatch`/`Minimatch` load through `require` on Node 22.
- Locally on Linux: typecheck, 48 unit tests, build, `npm run dist` (dir),
  packaged smoke under xvfb. macOS (dmg, zip, ad-hoc signing, which uses
  plist) and Windows (nsis, zip) packaging run in the desktop workflow.

## Left

- Drop each override when electron-builder asks for the fixed version.
