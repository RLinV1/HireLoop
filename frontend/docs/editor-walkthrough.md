# The resume editor's Getting Started walkthrough

A guided path down the editor for a new user. Code: `src/app/(seeker)/resumes/[resumeId]/walkthrough.tsx` (the path and its cards), `walkthrough-model.ts` (the pure half, tested in `walkthrough-model.test.ts`) and `src/components/tour.tsx` (`CoachMark`).

## Where it runs

- Onboarding runs it on the resume it just made. An upload keeps its file and opens no editor (2026-12-26).
- The toolbar's ? (Take the Tour) runs it on any built resume. Never on Tailor's review.
- From 64rem only (`useTourFits`). The phone editor says to open the panel instead.

## The path

One path, top of the page first, never a list of places to start. Nine chapters (`walkthrough-model.ts`, `CHAPTERS`); each card opens with a badge, "Step 3 of 9". A chapter can hold more than one card (`walkthrough.tsx`). End Tour leaves at any step.

1. Check your details: Sections, Header open. Moves on at Looks Right.
2. Education, 3. Experience, 4. Projects: one chapter each, that section open. It stays open while the user adds as many as they have, counting them. Moves on at Next or Skip.
5. Skills: Technical Skills open.
6. Reuse what you have saved: Add Experiences, groups open. Tick one, then pick its bullets.
7. Edit on the page: click a line, Enter saves, arrows move it.
8. Format and one page: try Body Text, Reset, Undo it all, and Keep It to One Page.
9. Download: PDF or Word. Finish.

## Rules

- **Never assume one entry a section.** Move on only on Next or Skip.
- **Show, do not tell.** A card is a line or two. A pointing hand taps the control to press, and a thin ring spreads from the tap (`animate-coach-hand`, `animate-coach-wave`, one 1.6s beat; the hand stays still under reduced motion).
- **Let the user try it**, and advance 700ms after they do, so they see the action land first. Advancing in the same frame made a step change before the line had opened.
- **Smooth from step to step.** One card for the whole walk glides with the lit box (300ms). A step scrolls only when its control is off screen, with the box and card faded out while it runs. A control taller than half the window counts as on screen once its top is in the upper third.
- **Practice where a new user has nothing.** Add Experiences shows `SAMPLE_BANK` (an example job, project and three skills, each named as an example) under a "Practice: these are examples" notice. They are ticked on screen only, never sent to the API, and never print.
- **A tool not on screen yet** (Fit to One Page) gets a picture in its card, not a fake run on the real resume.
- **Help where the work happens.** While a section's step runs, its entry form shows a writing tip (`ENTRY_TIPS` in `editor.tsx`).
- **Onboarding never scrolls sideways** (`overflow-x-clip` on its root): Scout's panel widened the page once and slid the whole screen.

## The coach mark

`CoachMark` is controlled: the screen passes the target, ring, words and buttons and decides when to move on. It dims all but the lit control (the lit box's own shadow, so every control still works), places its card beside it, steps aside while a dialog is open, and is not drawn below 64rem. A target is `data-tour` names or a selector with a fallback. **The lit box glides only from one step to the next** (350ms after the step changes) and otherwise sticks to its control every frame. **The screen holds still while a step shows**: wheel and touch scroll nothing, since a scrolled panel carried the lit box with it. Each step scrolls its own control into view as it opens.

## Still open

- On a window under about 740px tall the Header's last fields run past the foot and cannot be reached until Looks Right.
- Leadership, Awards, Certifications and custom sections have no step. Their + works the same way.
