## Why

`npm audit` in `desktop/` reports 5 high and 5 moderate advisories, all in
electron-builder's own dependencies (dev only, so CI's `--omit=dev` audit
shows none): tar 7 (symlink escapes and denial of service while extracting,
fixed in 8), plist 3 (deep recursion in its binary parser, fixed in 5.0.1),
the minimatch 9 and 10 copies (fixed in 11.0.8) and app-builder-lib's
pinned semver 7.7 (ReDoS, fixed in 7.8.6). electron-builder 26.18.0 is the
newest release and still asks for the old versions, so an upgrade can't fix
them.

## What Changes

- `desktop/package.json` gains `overrides` for tar ^8.1.12, plist ^5.0.1,
  and minimatch ^11.0.22 and semver ^7.8.6 inside app-builder-lib and
  @electron/universal only (other packages keep the semver 5 and 6 they
  ask for). `npm audit` in `desktop/` then reports none.
- plist 5, tar 8 and minimatch 11 are ESM packages with the same named
  exports; electron-builder loads them with `require`, which Node 22 (the
  repo's `.nvmrc`) supports.
- `desktop/CLAUDE.md` says why the overrides are there and when to drop them.

## Impact

- `desktop/package.json`, `desktop/package-lock.json`, `desktop/CLAUDE.md`.
  Build tooling only; the app itself is unchanged. CI's desktop workflow
  packages on macOS, Windows and Linux, which checks the overrides.
