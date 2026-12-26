# 2026-12-22 to 2026-12-25: auto apply, scraper, companies and the shorter sidebar

A long round of work, one pull request per change. Each pull request's
OpenSpec change has the details; this note records what they don't.

## Decisions

- Raymond said to leave the Rippling scraper out. Branch
  `fix/scrape-rippling-api` was never pushed.
- The built-in local model stays `qwen3.5:2b`, and Docker keeps its 6 GB
  limit: his computer has 16 GB. Run one heavy job at a time on it; GitHub
  runs the big test suites.
- Terms, privacy policy and data processing boxes are always ticked, with no
  setting. A box about the applicant (background checks, past employers, the
  right to work), an opt-in or a refusal is left to them. When the wording is
  unclear, the box stays unticked.
- Submit for Me and Create Accounts for Me are account-wide settings, on by
  default. Neither is ever used on a page with a CAPTCHA.
- A filter with every option picked shows every job, and any other pick is
  strict.

## Learned the hard way

- Chrome keeps an unpacked extension's old service worker running after its
  files change, while pages get the new files. That mix caused the sign-up box
  errors, so the extension now restarts itself (pull request 376).
- Chrome can report a page complete both by event and by `tabs.get`. The queue
  filled such a page twice, and the second fill could land on top of Submit
  for Me's press. The browser test failed once this way, though nobody proved
  that was the cause (pull request 384).
- Two pull requests can each pass with one Alembic head and still leave `main`
  with two, because GitHub doesn't require a branch to be up to date. Merge
  migrations one at a time.

## Left

- Not yet seen in a real browser: the shorter sidebar, the one-screen Home,
  the split view tabs, Start Applying, the Apply Now dialog, Similar Jobs, the
  extension's restart, and the Create Account press on a real Workday page.
  Raymond asked to hold off on rebuilding his stack for now.
- After the rebuild, delete the local test account through the app.
- The Android and iPhone apps have no Create Accounts for Me switch.
- Jobright's direct links resolved for none of the postings in the last run.
- Raymond saw pages shake with the extension off and set it aside.
