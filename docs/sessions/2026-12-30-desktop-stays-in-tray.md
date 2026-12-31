# 2026-12-30: the desktop app stays in the tray

What changed (issues 598 and 599): closing the window keeps the app behind its tray icon on Windows and Linux, a login start keeps the window closed on every system, and the website opens again by itself once the server is back.

Decisions: the window is destroyed on close and made again, as on a Mac, so nothing heavy stays in memory. The website reopens only on a failed check followed by one that worked, so a page that can't load is never reloaded in a loop.

Left: a real login start on a Mac and a Linux desktop was not tried by a person. A Linux entry made by an older version opens the window at login until Open at Login is turned off and on.
