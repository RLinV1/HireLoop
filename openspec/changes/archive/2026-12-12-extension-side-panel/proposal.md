## Why

The extension's review floated over the job site as a card, and its settings
lived in a toolbar popup that closed on every click outside it. Both felt
like a popup, not part of the browser. The floating card also covered the
application's own fields.

## What Changes

- The toolbar icon and Alt+Shift+F open Chrome's own side panel
  (`chrome.sidePanel`), docked beside the page. The page shrinks to make
  room; nothing is drawn over the job site any more.
- The side panel holds what the popup held (connect, sign in, Fill this page,
  ATS score, auto-track, Connect Claude, account links) and, after a fill,
  the whole review: resume and ATS score, Needs you, written questions with
  Draft, Ask Claude and Insert, cover letter, Filled, Track this application,
  Fill again.
- The page's fields and fill hooks stay in the page's content script
  (`review.js`). The side panel gets display data and row numbers only and
  asks the page to act. Each tab keeps its own review; switching tabs
  switches the review, and an unfinished draft stays with its form.
- A design pass: job title and company as the review's heading, colored
  counts that jump to their section, one chevron style, a quiet top row,
  since Chrome's panel header already names HireLoop.

## Capabilities

### Modified Capabilities

- `extension-autofill`: the review and settings move into Chrome's side
  panel; auto-track's switch is in the side panel.

## Impact

`extension/` only: manifest (`side_panel`, `sidePanel` permission, no
`default_popup`), service worker, content scripts, side panel page, tests and
docs. No server, schema or new outbound call. The extension still never
presses Submit or Create Account.
