## Why

A submitted Auto Apply tab on Rippling stayed open on "You have successfully applied". The extension closes a tab only if its address is the one it had at the submit, and a form may change the part after the `?` as it shows its thank-you.

## What Changes

- A submitted queue tab closes when only the part after the `?` changed, unless that part names another job.

## Capabilities

### Modified Capabilities

- `extension-autofill`: when a submitted queue tab closes.

## Impact

`extension/src/queue.js`.
