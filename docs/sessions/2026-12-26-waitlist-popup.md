# Waitlist popup and the Cloudflare check

## What changed

- The check passes `theme` and `size: "flexible"` to Turnstile, so it matches the page and fills the form's width on sign-in, sign-up and the waitlist.
- The waitlist popup is wider and shorter, and shows the check only when Cloudflare wants a press.

## Decisions

- The theme reads the page's computed `color-scheme`, which only `theme-dark.css` sets to dark and which leaves `data-light-only` pages alone.
- Sign-in and sign-up keep the check visible: a browser can fill those forms at once, so people should see it working.

## Left

- Checked with Cloudflare's test keys on a static page, not on the live site.
