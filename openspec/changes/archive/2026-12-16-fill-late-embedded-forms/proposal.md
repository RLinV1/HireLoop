## Why

Some company careers pages load their hiring system's application form in an iframe a few seconds after the page opens. The extension looked at the frames once, when the applicant pressed Fill or the queue opened the tab, so a form that arrived later was never filled.

## What Changes

- After a fill on the top page, the extension watches for 60 seconds for an iframe of a hiring system to load, and fills it when one does. It also fills one that is already there.
- Only a frame whose host is a hiring system's is noticed or filled. Any other frame, such as an ad, is left alone.
- A hiring system's frame now waits for its page and its fields to settle before it scans, as the top page does, because a form that has just loaded is still drawing.

## Impact

- `extension/src/background.js` (a new `fillFrames` message that only a tab's own page may send), `extension/src/content/main.js` and `extension/src/content/scan.js`.
- No server change and no new permission. A frame Chrome does not let the extension enter stays as it was.
