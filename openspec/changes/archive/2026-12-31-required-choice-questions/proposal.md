## Why

On a Workday form, "Have you previously worked for this organization?" has a red star, but the side panel listed it under "Optional fields left blank". The star is hidden from screen readers, and the extension looked for such a star only on each choice's own label (Yes, No), never on the question above them. Any required radio or checkbox question marked this way was called optional.

## What Changes

- A radio or checkbox question is required when its question carries a star, hidden or not, or when the group is marked `aria-required`.
- Such a question with no saved answer is listed under "Needs you".

## Capabilities

### Modified Capabilities

- `extension-autofill`: a hidden star on a question with choices counts.

## Impact

`extension/src/content/scan.js`. No server, website, app or database change.
