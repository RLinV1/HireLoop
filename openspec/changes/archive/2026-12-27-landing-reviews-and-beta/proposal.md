## Why

The home page's reviews moved one card at a time and had left and right buttons. Raymond asked for a row that moves by itself without stopping, with no buttons.

The self-hosting section also never said that HireLoop can be tried on the website, which is in a limited beta.

## What Changes

- The reviews glide left continuously and loop without a jump.
- The left and right buttons are gone, and so are dragging and snapping.
- The row pauses while it is pointed at, tapped or focused. With reduced motion it stands still and scrolls by hand.
- On an invite-only HireLoop the self-hosting section says the website is in limited beta and offers Join the Waitlist.

## Impact

- `frontend/src/app/(landing)/reviews.tsx` (now drawn on the server, with no script), `landing.css`, `loop-sections.tsx`, the website tour.
