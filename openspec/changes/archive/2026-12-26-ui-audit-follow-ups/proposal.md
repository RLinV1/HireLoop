## Why

An audit of the website and extension screens (2026-12-26) left five small
problems: Swipe's facts needed scrolling on a small phone, a quick flick did
nothing, the extension had small buttons and no dark theme, Home's activity
chart told screen readers it was a picture, and a tab row hid tabs with no hint.
Raymond asked for all five.

## What Changes

- Swipe's card puts the title beside the logo on a phone, and a quick flick
  swipes it.
- The extension follows the computer's light or dark theme, and its fold and
  close buttons are 44px.
- The phone apps swipe on a flick too, and their cards state experience and visa.
- The activity chart says it is a chart worked with the keyboard.
- A row of tabs fades at an end with more tabs past it.

## Capabilities

### Modified Capabilities

- `website-swipe`: flicks, and facts that fit a small phone.
- `website-accessibility`: the activity chart and the tab row.
- `android-app`, `ios-app`: flicks, and experience and visa on the card.
- `extension-autofill`: dark theme and button sizes.

## Impact

`frontend/`, `extension/`, `android/` and `ios/`. No API or database change.
