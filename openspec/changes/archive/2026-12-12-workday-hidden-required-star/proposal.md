## Why

On eBay's live Workday My Information step, "How Did You Hear About Us?" is required, but the extension listed it among "Optional fields left blank" instead of flagging it. Workday marks it required with a star the page hides from screen readers (`aria-hidden`), and the extension dropped aria-hidden text before checking for a star.

## What Changes

- A field counts as required when one of its labels holds a star (`*` or `✱`) or an `abbr` titled "required", even if that star is hidden from screen readers.
- Such a field the saved data doesn't answer is flagged "needs you", not listed as optional.

## Impact

- `extension/src/content/scan.js`, `extension/test/fill.test.js`.
