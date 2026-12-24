## Why

A queued job on BambooHR, Paylocity, Jobvite, UKG, Dayforce, SuccessFactors, Avature or SmartRecruiters often opens the job description. Nothing fills and the tab only says Needs you. A page that never loads (iCIMS, offline since 2026-12-17) ended as "Couldn't fill this form".

## What Changes

- A queued Paylocity or Jobvite posting opens on its application page.
- A queue tab on a page with no application form opens that page's one plain Apply link, in the same tab, once, on the page's own site or a known hiring system. It never presses a button.
- A waiting tab says why (press Apply, a check that you are a person, the site is not answering), in the toolbar badge title, the side panel and the web app's Auto Apply page.
- A form that appears after the applicant presses Apply is filled, after a page load or a redraw.
- A page that never loads keeps the job queued instead of failing it.

## Capabilities

### Modified Capabilities

- `extension-autofill`: Auto Apply gets past a job description page and says why a tab waits.

## Impact

`extension/src/queue.js`, `extension/src/content/apply-link.js` (new), `main.js`, the side panel, and the web app's Auto Apply table. No server change. An older web app ignores the reason; an older extension sends none.
