# 2026-12-24: Auto Apply settings and the experimental Swipe tab on the website

Raymond asked for the Auto Apply choices "on the actual app", on by default, and for the swipe deck on the website as an experimental feature the user ticks on in Settings. The server keeps the settings and the extension acts on them (the two changes before this one).

## What changed

- `lib/auto-apply-settings.ts` (type) and `lib/auto-apply-settings-actions.ts` (read, and `saveAutoApplySetting`, which reads first because the API's PUT takes the whole object).
- Settings > Auto Apply (`settings/auto-apply/`): Submit for Me and Tick Terms Boxes, optimistic switches that roll back on a failed save. Settings > Experimental Features (`settings/experimental/`): Swipe, with an Experimental badge.
- Auto Apply > Swipe (`auto-apply/swipe/`): the tab streams in once the settings are read, so the layout still awaits nothing. The deck drags with pointer events, takes the arrow keys, writes one swipe at a time in order, puts a refused card back on top with the reason, and refills from `.../auto-apply/matches` when fewer than three cards are left.
- One line over the queue on what Auto Apply does, with a link to Settings; Boxes Ticked for You on an application's page.
- Privacy Policy and Terms: what the extension now presses and ticks. These are facts of what the code does; Raymond may want to read the wording.

## Checked

Typecheck, ESLint, Prettier, 390 unit tests. Not drawn in a browser here (no stack running); the desktop app's stack test opens the website in CI.

## Who submits, on every page (Dec 24)

With Submit for Me on by default, the pages that said HireLoop never submits were no longer true. Changed to say the extension submits a queued form once nothing is left for the student, that a form with a CAPTCHA, an account to make or a question for them waits, and that Submit for Me can be turned off:

- Landing: the FAQ "Does HireLoop apply without me?", the Auto Apply feature page's line, description, subtitle and Submit point, the loop and Auto Apply animations' captions.
- Onboarding: the extension step and the practice step.
- The Claude connector's consent page and its docs page: Claude never submits; the extension does only under Submit for Me.
- Left alone: the side panel's own Fill (it never submits), and `/download`, which is the separate Mac Auto Apply app with its own approve-first rule.
