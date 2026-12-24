# Desktop app: the tray says when the server can't be reached, fewer focus calls

## Why

Two findings from the Dec 24 audit (issues #291 and #292). When the
background check couldn't reach the server, the tray menu kept showing the
last counts with no sign they were old, and a first look that failed left
"Checking your queue…" up until the next good look. And every time the window
came to the front the app made two calls (the applications list and the
Auto Apply settings for the Swipe tab), so switching windows often hit the
server over and over.

## What changes

- A failed look leaves the counts in the menu and adds "Couldn't reach your
  server · last checked 3:41 PM" (or "Couldn't check your queue" for an
  error answer), also in the icon's tooltip. The line goes at the next look
  that works. With no counts yet, only the failure line shows.
- The window coming to the front looks only when the last such look (or the
  sign-in) was 30 seconds ago or more, or a swipe or Undo came since, or the
  last look couldn't reach the server.

## Impact

`desktop/src/core/alerts.ts`, new `desktop/src/core/freshness.ts`,
`desktop/src/main/tray.ts`, `desktop/src/main/main.ts`, unit and e2e tests,
`desktop/CLAUDE.md`, `desktop/README.md`. No API or website change.
