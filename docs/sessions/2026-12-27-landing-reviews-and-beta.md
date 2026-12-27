# Reviews glide by themselves

- Raymond asked for the home page's reviews to move continuously, with no left and right buttons.
- The row is now two copies of the reviews moved by one CSS animation (nine seconds a review), so the loop has no jump. `reviews.tsx` runs no script.
- It pauses on hover, tap and keyboard focus: moving text needs a way to stop it (WCAG 2.2.2). With reduced motion it stands still and scrolls by hand.
- Dragging and swiping the row are gone with the buttons.
- The self-hosting section now says the website can be tried in a limited beta, with Join the Waitlist. It uses `SignUpSwap`, so a self-hosted copy that is open to everyone never shows it.
