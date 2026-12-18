## Context

Chrome opens a side panel only inside the user's click. Reading the setting first (`await chrome.storage.local.get`) loses the click, and a service worker that was asleep has no copy in memory.

## Decisions

- **The panel on the page is the same `popup.html` in an iframe**, in a closed shadow root. One panel to maintain, and page scripts can't read it because it has the extension's origin.
- **Choosing the place without losing the click.** On-page mode turns Chrome's side panel off (`sidePanel.setOptions({ enabled: false })`). The click always calls `sidePanel.open` first; when that fails, the worker reads the setting and draws on the page. Side panel mode runs the same call as before.
- **A changing address.** `use_dynamic_url` stops a page from finding out that HireLoop is installed. `chrome.runtime.getURL` in a content script then returns the changing address, so `review.js` compares a sender with the fixed `chrome-extension://<id>/` address.
- **A framed panel is refused by default.** The worker keeps the tabs where it put the panel (`pagePanels` in session storage) and answers a framed panel only there.
- **Folding hides the iframe** instead of removing it, since a closed review port ends the review.

## Alternatives

- Drawing the review straight into the page with `panel.js`: a second copy of connect, sign-in and Settings, running next to page scripts.
- An icon on every site: needs an always-on content script.
