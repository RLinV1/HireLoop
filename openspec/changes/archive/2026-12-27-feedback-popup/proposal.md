## Why

Send Feedback opened a page of its own, which took people away from the page they wanted
to write about. The user asked for a popup instead of a route.

## What Changes

- Send Feedback in the account menu and on Help opens the form in a popup over the page.
- After sending, the popup thanks the person and offers Close and Send More.
- The `/feedback` page is removed. Its address forwards to Help with the popup open.

## Capabilities

### New Capabilities

### Modified Capabilities

- `feedback`: the form is a popup, not a page.

## Impact

`frontend/` only: the account menu, Help, the top bar's titles and one redirect. The API's
`POST /feedback` is unchanged.
