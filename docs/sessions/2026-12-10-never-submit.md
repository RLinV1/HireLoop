# 2026-12-10: A real person always presses Submit

## What changed

- `extension/src/content/fill.js`: every click the helper makes goes
  through `safeClick`. It refuses a control that sends or moves a form on
  (`isSubmitControl`: a submit or image input, a submit-type button inside a
  form, including a button with no `type`, or a button, link or
  `role=button` whose words or `data-automation-id` say submit, apply, send,
  create account, sign up/in, log in, register, next, continue, finish,
  done, save or review). It also cancels, for the length of its click, any
  form submission the page's own scripts start. Option, radio, checkbox,
  combobox and `aria-haspopup` controls are never treated as submit
  buttons, unless they are a submit-type button in a form.
- A dropdown whose opener is such a button is now left for the person
  ("needs"), instead of being clicked.
- `extension/test/never-submit.test.js`: src/ has exactly one `.click()`
  (inside `safeClick`, after the check), no `form.submit()`,
  `requestSubmit()`, synthetic submit events or synthetic Enter keys; unit
  checks for `isSubmitControl`, `safeClick` and the dropdown case.
- `extension/test/browser/live.mjs`: fills one live job page on a running
  stack, never presses anything, blocks every non-GET request to the job
  site, prints the fields and the panel.
- Docs: `extension/README.md` (privacy and safety rules, Test), root
  `CLAUDE.md` extension line.

## Why

Raymond asked that a real person always presses Submit. Before this, the
helper never called submit, but its dropdown and option clicks could hit a
typeless `<button>` inside a form, which a browser treats as a submit
button.

## Real-site testing so far

- Greenhouse, live Discord posting (job-boards.greenhouse.io): 10 fields
  filled (names, email, phone, city, resume attached, school, discipline,
  LinkedIn, website), 20 left for the person, 0 requests sent to the site.
  The page's scripts and styles come from `job-boards.cdn.greenhouse.io` and
  `s2-recruiting.cdn.greenhouse.io`, which the cloud sandbox blocks, so the
  react-select dropdowns (country, degree, yes/no questions, EEO) could not
  open. Allowing those two hosts (environment network settings) is needed
  to test them.
- Workday: NVIDIA's site answers 429 to the sandbox and fetching it was
  refused, so Workday's Create Account page is still untested on the real
  site. Run `live.mjs` on Raymond's own machine for it.

## Left

- Retest Greenhouse dropdowns once the CDN hosts are allowed.
- Real Workday Create Account page on Raymond's machine.
