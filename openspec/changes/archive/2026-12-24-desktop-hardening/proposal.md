# Desktop app: steadier swipes, tray, window and crash recovery

## Why

An audit of the desktop app found four rough edges. Holding an arrow key
(or double-clicking a swipe button) swiped every card behind the first,
queuing jobs for auto apply that the applicant never saw. The tray's counts
stayed old after a swipe right or its Undo (the docs said it looked again; the
code didn't), and a look asked for while another ran was dropped, so a
sign-in during a slow look could show "Checking your queue…" for ten minutes.
A maximized window came back unmaximized at full size. A crashed page (the
window's or the website's) stayed blank until the app was restarted.

## What changes

- A key's auto-repeat never swipes, and a second press while a card is
  still flying off waits for the next card.
- The tray looks again after a swipe right and its Undo; a look asked for
  during another runs once after it. The last notification is kept (so its
  click works) and a newer one replaces it; signing out removes it.
- The window remembers whether it was maximized, with its normal size.
- A crashed website page shows the tab's address form with what happened;
  a crashed window page loads again, once a minute at most.
