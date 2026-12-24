# 2026-12-24: desktop tray status and fewer focus calls

Closes #291 and #292 (desktop app, stacked on #279).

- #291: the tray's background look used to swallow every error and keep the
  old counts with no sign. The `applications` hook now returns null only when
  signed out and throws otherwise; `StatusIcon` keeps why the last look
  failed and when one last worked, and `statusLines` (`core/alerts.ts`) adds
  "Couldn't reach your server · last checked 3:41 PM" (or "Couldn't check
  your queue" for an error answer) under the counts, also in the tooltip,
  until a look works. A failed first look no longer leaves "Checking your
  queue…" up.
- #292: the window's focus handler goes through `core/freshness.ts`: it looks
  (applications and the Swipe switch) only when the last focus look or the
  sign-in was 30 s ago or more, a swipe or Undo came since, or the last look
  couldn't reach the server (so coming back after a dropped connection
  retries at once; an error answer waits as usual).
- Tests: unit tests for both (`test/alerts.test.ts`, `test/freshness.test.ts`);
  two e2e tests in `e2e/app.spec.ts` (the stand-in's `applicationsDown` drops
  the connection; the tray's menu is recorded by wrapping
  `Tray.prototype.setContextMenu`; focus is the window's `focus` event).
  Both e2e tests fail on the old code.
- Not checked on a real Mac or PC: how the menu line looks in the real menu
  bar and notification area.
