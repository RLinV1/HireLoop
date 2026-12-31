## Why

The website still had a mode for the desktop window of WorkIt's own app, turned on by a `WorkItAutoApply` user agent. No HireLoop app sends it, so about 850 lines ran for nobody.

## What Changes

- Remove the mode, its messages, its development page and its tests.
- The Auto Apply button, the queue, the shell and Application Info lose their unused branches.

## Impact

No change for users. HireLoop's desktop, Android and iPhone apps never used the mode; the session hand-over they use (`app-session`) stays.
