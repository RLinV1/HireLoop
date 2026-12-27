# Dark mode on the landing page, sign-in, sign-up and onboarding

## What changed

- Those pages follow the theme. A sun or moon button in their top bar (in the menu on a phone's landing page) switches it.
- `data-light-only`, the opt-out they carried, is gone from the pages, `theme-dark.css` and the `dark:` variant.
- Onboarding in dark: edges on choices and the sample form, a lighter label on a greyed-out button, and no fading on the highlighted chip and "Your answer".
- The phone menu opens under the bar instead of floating over it with a second logo and sign-up button. On an invite-only site the phone's bar has no Join the Waitlist button (Raymond's call): the page's first screen has it.

## Decisions

- Light stays the default with no pick (Raymond, earlier the same day).
- The landing page's slate steps are turned over inside `:root.dark .landing` rather than edited one by one, so a tint keeps its place against its ground.
- The self-hosting panel is the same near-black in both themes, with a hairline in dark.
- The Google, LinkedIn and GitHub buttons keep their light look in dark, which Google's rules allow.

## Checked

Word contrast measured on a static page with the real components, light and dark: home, sign-in, sign-up and onboarding. All words hold 4.5:1 (3:1 for large ones). Feature, download and legal pages share the tokens but were not looked at one by one.
