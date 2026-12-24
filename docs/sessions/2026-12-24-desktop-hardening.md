# 2026-12-24: desktop app hardening round

Branch `fix/desktop-hardening`, stacked on `feat/desktop-experimental-swipe`
(#266). OpenSpec change `desktop-hardening` (archived).

## What changed

- **One card per press.** Holding an arrow key on the Swipe tab sent its
  auto-repeats through `go`, and each repeat swiped the new top card, so a
  held right arrow queued the whole deck for auto apply (Submit for me is on
  by default). A double click on a swipe button did the same for two cards.
  Now `e.repeat` is ignored and a press while a card is still flying off
  (160 ms) is dropped. Keys in a `<select>` are the field's too.
- **Tray counts follow swipes.** `desktop/CLAUDE.md` said the tray looks
  again after a swipe right or its Undo, but nothing called it. The
  `queue`/`dequeue` handlers now do. A look asked for while one runs used to
  be dropped (the `checking` flag); with the generation bump at sign-in,
  that left "Checking your queue…" for up to ten minutes. It now runs once
  after (`core/one-at-a-time.ts`, unit tested).
- **Notifications.** The last one is kept in a field (an unreferenced
  Electron `Notification` can be collected and lose its click), a newer one
  closes it, and signing out closes it.
- **Window state.** Saves `getNormalBounds()` and `maximized`; a maximized
  window opens maximized. Before, a maximized window's full-screen-size
  bounds were saved and it came back unmaximized at that size.
- **Crash recovery.** `render-process-gone` on the website view shows the
  HireLoop tab's address form ("stopped working", Open loads it again)
  instead of a blank view. The window's own page loads again (still signed
  in, the session is the main process's), at most once a minute.

## Checked and left alone

Electron's security settings: both pages are sandboxed with context
isolation, no Node, no webview (also blocked app-wide), new windows denied,
navigation locked, permissions denied except the website's clipboard write.
Bluetooth, HID, serial and USB pickers cancel by default when no listener
is set (Electron 45's docs), so no handler was added.

## Tests

`npm test` (74), `tsc --noEmit`, `prettier --check`, `npm run build`, and
`xvfb-run -a npx playwright test e2e/app.spec.ts` (20 passed, 2 skipped: the
Mac Dock badge and the maximize test, which needs a window manager; the
macOS and Windows runners run it). The four new e2e tests fail on the
code before this change.

## Open

- Not run on a real Mac, PC or Linux desktop (as before).
- The window's focus triggers two server calls (applications and the
  swipe setting) on every focus; a short throttle may be worth it.
