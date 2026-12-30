## Why

On a real application (2026-12-30) the review listed Location as filled with "New York, NY, USA", while the box was empty and the page said "This field is required". The fill trusted the option it pressed and never looked at the box again.

## What Changes

- After a fill, every box HireLoop filled is read again.
- A search list the page emptied is picked once more. If it stays empty, the review lists it as needing the person, outlined red.
- A text box that stays empty after it was filled again is listed the same way.
- A pick the page shows beside its emptied search box still counts as filled.

## Impact

Extension only: `extension/src/content/fill.js`. Auto Apply no longer counts such a form as finished.
