## Why

The landing page, sign-in, sign-up and onboarding stayed white whatever the person picked, and they had no way to pick. Where onboarding did turn dark, parts of it were hard to see.

## What Changes

- A sun or moon button in the top bar of those pages switches between Light and Dark. The first visit is still light.
- The landing page, sign-in and sign-up get a dark palette.
- Onboarding in dark has edges on its choices and its sample form, a readable greyed-out button, and highlighted words that no longer fade in and out.

## Impact

`landing.css`, the landing pages' components, `GridFrame`, onboarding, `theme-dark.css`. The `data-light-only` opt-out is gone.
