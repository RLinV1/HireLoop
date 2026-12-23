## Why

Raymond asked for a Linux build (Dec 23: "Add a Linux build"). CI built the
desktop app on Linux unpacked only, and on Linux the session was never kept
between launches.

## What Changes

- `electron-builder.yml`: AppImage and .deb for x64, executable `hireloop`,
  a .desktop entry whose WM class matches (`desktopName`), the .deb's
  dependencies including libsecret.
- `session-store.ts`: on Linux the session is kept when safeStorage uses a
  real keyring (gnome_libsecret, kwallet, kwallet5, kwallet6), never with
  `basic_text`.
- Open at Login on Linux: `core/autostart.ts` writes
  `~/.config/autostart/hireloop.desktop` (the AppImage's own file when run
  from one).
- `desktop.yml`: the Linux job packages both, installs the .deb with
  Ubuntu's user-namespace restriction back on, starts it with GNOME Keyring
  running and checks the session is kept, starts the AppImage, and keeps
  both as the `hireloop-desktop-linux` artifact.
- `scripts/smoke.mjs` takes a path and arguments, and can require the
  session to be kept; the smoke line says where the session is.
- Docs: desktop README (install on Linux), CLAUDE.md files, README, ci.md.

## Impact

- `desktop/electron-builder.yml`, `desktop/package.json`,
  `desktop/src/main/{main,session-store}.ts`, `desktop/src/core/autostart.ts`,
  `desktop/scripts/smoke.mjs`, `.github/workflows/desktop.yml`, tests and docs.
