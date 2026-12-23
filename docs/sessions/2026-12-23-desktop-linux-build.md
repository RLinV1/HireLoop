# 2026-12-23: desktop, a Linux build

Branch `feat/desktop-linux-build`, stacked on `feat/desktop-more-filters`.
Raymond's ask (main chat, Dec 23): "Add a Linux build".

## What changed

- AppImage and .deb (x64), `hireloop` executable, `desktopName` so the
  window's WM class is the launcher's. electron-builder's .deb postinst
  links `/usr/bin/hireloop`, sets chrome-sandbox's mode, and installs an
  AppArmor profile on Ubuntu 24.04 and later.
- The session on Linux is kept when safeStorage's backend is a real
  keyring. Checked here with GNOME Keyring under `dbus-run-session`: the
  installed app says "session kept"; without a keyring, "session in memory".
- Playwright passes `--password-store=basic` to Electron, so the e2e tests
  can't see a keyring; the check is in the packaged smoke instead
  (`HIRELOOP_SMOKE_EXPECT_KEPT=1`).
- Open at Login on Linux: `core/autostart.ts` (Exec quoting per the Desktop
  Entry spec, a newline refused), written by the main process.

## Checked locally (Ubuntu 24.04 container, root, xvfb)

- `npx electron-builder --linux`: both packages build.
- The .deb installs with apt; `/opt/HireLoop/hireloop` starts (smoke), with
  GNOME Keyring the session is kept.
- The AppImage starts with `--appimage-extract-and-run`.
- 66 unit tests, 15 e2e tests pass.

## Left

- arm64 Linux packages; a real desktop: keyring unlock prompt, tray icon
  (AppIndicator), autostart at an actual login, AppImage double-click with
  FUSE and Ubuntu's AppArmor rules.
