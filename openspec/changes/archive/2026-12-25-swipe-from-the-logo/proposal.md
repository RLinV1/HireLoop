## Why

On the website's Swipe page, a mouse drag that starts on the company logo does nothing. The browser starts dragging the logo image instead and cancels the swipe.

## What Changes

- The swipe card stops the browser's own image drag, so a drag from the logo swipes the card.

## Impact

- The website's experimental Swipe page, and the Windows and Mac app, which shows the website. The Android and iPhone decks are native and do not have the bug.
