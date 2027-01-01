## Why
Fill Verification Codes From Gmail was a checkbox in the extension and a switch in HireLoop. Google's permission lives in HireLoop, so the checkbox could only send people there. Raymond wants the setting in HireLoop alone.

## What Changes
- The extension's Settings no longer has the checkbox, and the extension no longer changes the setting.
- With the setting off, the envelope says to turn it on in HireLoop and has a button that opens that page.

## Impact
`extension/src/popup/` and `extension/src/background.js`. `/settings/notifications?turn_on=codes` stays for extensions already installed.
