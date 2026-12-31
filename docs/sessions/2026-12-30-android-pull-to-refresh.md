# 2026-12-30: Pull to reload on Android

Issue 596.

- The website scrolls inside its `<main>`, so the web view always says it is at the top. Android's `SwipeRefreshLayout` would have reloaded a page each time someone scrolled back up. The app asks the page what is under the finger instead.
- Change address keeps the old address in the box, so nothing is lost by opening it.

Left: iPhone's pull uses the system's own control. The same `<main>` may mean that it works only from the top bar there. Not checked: it needs an iPhone or a simulator.
