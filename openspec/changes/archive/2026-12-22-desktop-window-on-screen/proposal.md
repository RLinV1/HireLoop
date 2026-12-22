## Why

The desktop app reopens its window where it was last. If that was on a monitor that has since been unplugged, the window would open off every screen, out of reach.

## What Changes

- The window reopens at its last place only when its title bar is still on a screen; otherwise the system places it. Its last size is kept either way.

A fix with no change to specified behavior (`skip_specs`).

Pull request: `fix(desktop): reopen the window on a screen after a monitor is unplugged`.

## Impact

- `desktop/src/core/window-bounds.ts` (new, tested), `desktop/src/main/main.ts`, the session note.
