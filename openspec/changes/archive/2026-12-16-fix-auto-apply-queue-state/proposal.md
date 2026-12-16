## Why

An audit of Auto Apply's queue in the extension (`src/queue.js`) found three gaps:

- A tab's Ready or Needs you mark came from whichever frame reported last. On a careers page that embeds the hiring system's form in a frame, the top page's own small form could report Ready after the form frame reported gaps, and the tab and the server then said Ready while required fields were still empty.
- A queue tab filled every page it loaded while it was open. With Auto Apply's `https://*/*` permission, a link the applicant followed in that tab to another site got their details typed into that site's forms.
- Signing out left the queue's tabs and its Tab Closed list in session storage, with their badges. The next person to sign in on that browser had the earlier person's tabs refilled with their own data and saw the earlier person's closed jobs on the Auto Apply page.

## What Changes

- Each frame's fill report is kept on the tab (`frames`, keyed by Chrome's frame id), and the tab's state comes from all of them: Needs you when any frame needs the applicant. A new page in the tab starts the reports afresh.
- A queue tab fills only the form's own site, a hiring system's site (the worker's `HIRING_HOSTS`, now `isHiringHost`), and the page the posting's address first lands on, with each such site added to the tab's `sites`. A site is the host's last two labels (three under a country code's `co`, `com` and the like), a rough rule chosen over shipping the public suffix list.
- Sign-out (and any session clear) removes `queueTabs` and `queueClosed` and clears those tabs' badges.

## Impact

- `extension/src/queue.js`, `extension/src/background.js`, `extension/test/queue.test.js`, `extension/test/helpers.js`, `extension/README.md`.
- No server change. A tab already open when this ships has no `sites` list; it falls back to its form's own site.
