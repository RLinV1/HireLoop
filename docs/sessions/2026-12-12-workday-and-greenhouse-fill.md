# 2026-12-12: Workday and Greenhouse fill fixes

## What changed

- `extension/src/content/options.js`: options with exactly the same words
  are one answer; the first is picked. A new month picker (by name, or by
  number in a list of twelve numbers) serves `graduation_month`.
- `extension/src/content/workday.js`: after Enter in a prompt, wait for the
  search results to replace the list on screen before choosing.
- `extension/src/content/scan.js`: each field records `section`, the heading
  of the form section it sits in (fieldset legend, named group, nearest
  heading, or a short line of text such as Greenhouse's "Education").
- `extension/src/content/matcher.js`, `profile.js`: "End date month" and
  "End date year" under an Education heading map to new facts
  `graduation_month` and `graduation_year`.
- Tests: Workday tie flow, options, matcher, and `greenhouse-react.test.js`,
  which bundles the React Greenhouse copy and fills it in jsdom.
- OpenSpec change `fix-workday-and-greenhouse-fill`, archived.

## Decisions and why

- Raymond (2026-12-12): "Just pick the first one if it's the same thing."
  Only options whose words are identical count; different wordings that
  both match are still a tie, so the never-guess rule holds.
- Live findings, read in a cloud browser without filling or sending
  anything:
  - Adobe's Workday (2027 University Graduate - Software Engineer): How Did
    You Hear About Us? keeps its six categories while you type; Enter shows
    "Search Results (2)", both "LinkedIn". The button is "Next", and the
    progress bar shows dots only ("step 1 of 6").
  - Greenhouse (ID.me new grad posting): the Education block is titled by a
    plain paragraph, and "End date year*" is a number box. Mach Industries'
    posting has no end date at all.
- A typed month box is left alone: its format is unknown.
- Location and School on the React Greenhouse copy are left because the
  copy's short lists don't hold Stony Brook; with Stony Brook added they
  fill, and "Stony Brook University" wins over "Stony Brook School of Art".

## What is left

- The extension itself was not loaded in a browser here (no Chromium in the
  sandbox, and the sandbox can't reach Workday or Greenhouse). Raymond chose
  not to run it on his PC for now.
- `npm run test:workday-live` and the browser suites still need a run on a
  machine with Chromium.
- Workday's step name falls back on nothing when the page has only the h3
  heading (Adobe); the fill doesn't depend on it.

## How to pick up

`cd extension && npm ci && npm test` (118 tests). To check a live Workday by
hand: `npm run test:workday-live -- <posting URL>`.
