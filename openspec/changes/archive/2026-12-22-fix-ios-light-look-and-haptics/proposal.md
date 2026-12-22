## Why

With the iPhone in dark mode, system text turned white on the iOS app's
light cards and panels, so titles like "Your matches" were hard to read.
Swipes also gave no feel on the phone.

## What Changes

- The iOS app always uses the web app's light look (as the Android app
  does), in the app and its Info.plist.
- A light tap on each swipe, and a warning buzz when the server can't be
  reached.

Type and scope: `fix(ios)`. No requirement changes (`skip_specs`).
