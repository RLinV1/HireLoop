# 2026-12-30: Next, for the fields that need you

What changed (issue 569): a Next button under Needs you and the shortcut Alt+Shift+N.

Decisions: the page itself remembers where Next was, since the panel draws again each time a field is answered. Order is the page's, not the panel's list, which puts Workday's own parts first. Written questions are not included: they have their own list and buttons.

Left: from Chrome's side panel the field gets the cursor, but the keyboard stays in the panel until the page is clicked; the shortcut, pressed on the page, has no such limit. A page and an embedded form that both need answers would each move.
