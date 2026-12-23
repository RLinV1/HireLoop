## Why

Jobs in the auto-apply queue can stop at a question only the applicant can answer ("needs you"). Today the applicant finds out only by opening the web app. A desktop app can tell them, and show the queue at a glance from the menu bar.

## What Changes

- A menu bar (Mac) or notification area (Windows) icon: how many jobs are queued and how many need the applicant, Swipe, Statistics, Open Auto Apply in Browser, a Notify Me switch, Quit.
- A background look at the applications list while signed in (at start, every ten minutes, when the window comes forward, after a swipe right or its Undo). When the number of jobs that need the applicant goes up, a notification says so and opens Auto Apply in the browser when clicked. The Mac's Dock icon shows the count.
- On a Mac, closing the window leaves the app in the menu bar.

Pull request: `feat(desktop): menu bar icon and notifications when jobs need you`.

## Impact

- `desktop/src/core/alerts.ts` (new, tested), `desktop/src/main/tray.ts` (new), `main.ts`, `settings.ts`, the renderer's tab switch, the tray images, the stand-in's history, docs.
