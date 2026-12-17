## Why

Auto Apply opened a queued job on its posting address. On Lever, Ashby, Rippling, Workable, Oracle and iCIMS the posting page has no form: the form is one page further. The extension filled nothing there, and the tab showed nothing useful.

## What Changes

- `formUrl` in `extension/src/queue.js` now opens the page that holds the form: Lever `/apply`, Ashby `/application`, Rippling `/apply`, Workable `/apply/`, Oracle `/apply/email`, iCIMS `/login` (in place of the trailing `/job`).
- It does this only for a hiring system's own host and a posting-shaped path. An address that already is the form page, a company page, and a look-alike host open as given.
- A query string stays on the address.

## Impact

- Queued jobs on these hiring systems open on the form, so the fill runs.
- No server change. The job's stored address is not changed; only the address the tab opens.
