# 2026-12-30: The toolbar icon counts what needs you

What changed (issue 571): a count on the toolbar icon after a fill outside Auto Apply.

Decisions: written questions count too, so a check mark never shows over an empty question. The count comes from the review the page already sends to the panel. It is kept in session storage for each tab and frame, because Chrome stops the service worker between messages.

Left: nothing.
