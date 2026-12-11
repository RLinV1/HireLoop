# 2026-12-11: Workday autofill, on a mock Workday flow

Raymond asked to keep going on auto-apply. Greenhouse fills worked live;
Workday was untested because this sandbox can't reach Workday sites.

## What changed
- **Mock flow** `extension/test/fixtures/workday-apply.html`: a six-step
  "Apply Manually" flow built from how Workday's pages behave (ids
  `<section>--<field>` and `<section>-<n>--<field>`, automation ids, listbox
  buttons with popups at the end of the body, prompts that search on Enter
  with nested categories and pills, Work Experience / Education / Websites
  panels added with **Add** after a delay, Month/Day/Year spin buttons, a
  hidden file input, a loading pause between steps, footer buttons under a
  `click_filter` div). `window.__workday.presses` counts footer presses.
- **`extension/src/content/workday.js`** (injected after `account.js`): one
  panel per bank entry (jobs newest first, schools), titles, companies,
  locations, "I currently work here", start/end month and year, bullets as
  the role description; school, field of study and skills prompts (type,
  Enter if the list doesn't filter, open a category if that's what matched,
  exact skills only, max 15); GitHub/website under Websites; the
  self-identification signature date gets today (marked "check"); the
  disability question asked as separate checkboxes. Panels Workday already
  filled (its own resume parse) are left alone. The general fill skips every
  element this module handled (`main.js`).
- **Step following**: on Workday, after the first Fill, `followSteps`
  watches the active step's name and runs the fill when the applicant
  reaches the next step. Closing the panel stops it.
- **Never submit**: the one key sent is Enter into a Workday prompt's search
  box outside any form (`searchEnter`, guarded); `never-submit.test.js` now
  checks that guard and still bans Enter everywhere else. The only button
  pressed on purpose is a section's Add, through `safeClick`.
- **Real check for Raymond's computer**: `npm run test:workday-live -- <URL>`
  (`extension/test/browser/workday-live.mjs`). Headed Chromium, extension
  signed in to his stack; he applies by hand, the script never touches the
  site, and saves per-step screenshots, field shapes (no values) and
  `report.txt`.

## Results
- `npm test` (extension): 90 pass. New `test/workday.test.js` walks all six
  steps in jsdom, plus resume-parse panels kept, no extra panels on a second
  fill, and step following.
- `test/browser/run.mjs` in real Chromium (stand-in API): the whole flow,
  next steps filled with no second Fill, `presses` equals the test's own five
  presses, never submitted.

## Open
- `test:e2e` (`real.mjs`) and `test:personas` need a running stack and were
  not run here. `real.mjs`'s Workday check now expects the signature date
  filled; both press Fill on each step while the extension also follows the
  steps, which a second run treats as a no-op or "kept". Run both once on a
  stack.
- Not yet run on a real Workday tenant. The mock is from public knowledge of
  Workday's DOM; the first live run's `.json` shapes should be used to
  correct it (ids, how the date spin buttons take typing, where prompt
  options live, whether the prompt search needs Enter).
- Left for the applicant on Workday: how they heard, phone device type,
  previously worked here, terms, and Workday's own "Autofill with Resume" /
  "Use My Last Application" choice.

## Windows fix (same day)
The first stack start on Raymond's Windows PC failed: the `extra_ca` build
secret defaulted to `/dev/null`, which Windows doesn't have ("failed to stat
/dev/null"). It now defaults to the empty `selfhost/no-extra-ca.pem`.
Two more Windows failures on the same start, fixed in PR 24: api, jobs and
migrate built one image tag at once and collided ("image hireloop-api:local
already exists"), so only migrate builds it now (api and jobs have
`pull_policy: never`); and the storage healthcheck's `localhost` resolved to
IPv6 `::1` while storage listens on IPv4, so every container healthcheck
calls `127.0.0.1`.

## Live eBay run and follow-ups (afternoon)
- First live Workday run (eBay, Raymond's PC) reached Create Account only.
  Email and both passwords filled; Create Account not pressed. **Bug found:
  the helper filled Workday's bot trap** ("Enter website. This input is for
  robots only, do not enter if you're human.", automation id `beecatcher`).
  `matcher.js` now has `BOT_TRAP`: such a field is "never".
- `workday-live.mjs` found the tab with `chrome.tabs.query({url})`, which a
  Workday URL with a query doesn't match ("reading 'id'"); it now matches by
  prefix.
- Look, at Raymond's ask ("more like Simplify", HireLoop's own violet): the
  review panel has a violet header with the mark and the job, three counts
  (Filled / Needs you / Questions) with a progress bar, card sections, and
  Fill again as the one full-width action at the foot. The popup, opened as
  a tab, is a centered card with the logo.
- Password Manager is its own sidebar row, **Passwords** (`/passwords`);
  `/auto-apply/info/passwords` forwards there. Its row actions are icon
  buttons (show, copy, change, remove) with words as labels and tooltips.
- Not yet: a full live Workday run through Review.
