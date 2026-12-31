# 2026-12-30: Keyboard shortcuts and Not Interested

Issue 578. The keys press the buttons already on the card, found by `data-shortcut`, so a key and a click can never differ.

- X needed Not Interested, which was behind a flag because nothing stored it. It now uses Swipe's skip (`swipePass`), and the flag is gone.
- A skipped job used to stay on the Jobs page. It now leaves, which also covers jobs swiped left on the phone.
- A opens the ways to apply. It never queues a job, since one stray key should not send an application.
- Single-letter keys can be turned off, for people who use speech input (WCAG 2.1.4).

Left: not tried in a real browser.
