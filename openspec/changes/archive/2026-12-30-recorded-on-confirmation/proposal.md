# Show Application Submitted once HireLoop recorded it

## Why

After a submit, the only sign that HireLoop recorded it was a small mark on the toolbar icon. A Rippling tab also stayed open: its form is at `/apply?step=application`, and its confirmation adds `jobId` to the address, which HireLoop took for another job.

## What Changes

- Once the server has recorded a submit, an Application Submitted pop-up opens over the page. It names the job and links to it in the Tracker. In an Auto Apply tab that is about to close, it says so.
- A submitted Auto Apply tab closes after two seconds, not four. Any other tab in the HireLoop tab group closes too.
- Rippling's `step=confirmation` address counts as a confirmation, so its tab closes.

## Impact

`extension/src/background.js` and `extension/src/content/submitted.js`. The pop-up is a second exception to drawing nothing over a page, which Raymond asked for.
