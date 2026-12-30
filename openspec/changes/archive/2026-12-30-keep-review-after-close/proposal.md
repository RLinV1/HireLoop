# Keep the review when the panel closes

## Why

Closing the extension's panel on a job page threw away what it had filled. Opening it again showed an empty panel, as if nothing had been filled.

## What Changes

- The page keeps its review, marks and answer buttons when the panel closes, and the panel shows them when it opens again.
- Filling the next Workday step still stops while the panel is closed, and resumes when it opens.
- Signing out now ends every review itself. Before, that relied on the panel closing it.

## Impact

- `extension/src/content/review.js`, `extension/src/content/main.js`, `extension/src/background.js`.
