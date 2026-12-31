# Keep the panel's Email Notifications line current

## Why

Raymond connected Gmail and turned on Fill Verification Codes From Gmail, and the panel still said "Off" with no reason. The panel also read the state again only when he clicked into it, so a switch turned on in the website beside it looked ignored.

## What Changes

- While Settings is open, the panel reads the state every 5 seconds, after the last answer arrived.
- When the server sends the emails, every email is off and a Gmail is connected, the card says the Gmail is only for verification codes.
- Turn On Emails turns on all three kinds in the panel, and Connect Gmail opens the connect page in a small window. Raymond did not want to be sent to the website.

## Impact

Extension only. No migration.
