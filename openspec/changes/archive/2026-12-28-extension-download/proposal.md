## Why

"Add to Chrome" led to a setup page with no download on it, and Home said the extension was installed to anyone who pressed "I Already Have One", without asking the browser.

## What Changes

- `/extension-setup` explains how to load the zip in Developer mode, with the newest GitHub release's zip at the bottom.
- Home asks the extension before it says it is connected, and offers the setup page when it does not answer.
- Onboarding's Extension step links to the setup page in place of "Ask the HireLoop team".

## Impact

Website pages only. The extension and the API do not change. No new outbound call: the page reads the update check the app already makes.
