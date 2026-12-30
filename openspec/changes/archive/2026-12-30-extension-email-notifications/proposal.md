# Connect email notifications from the extension's Settings

## Why

HireLoop can email people when a job is submitted or needs them, but the extension never said so. Raymond asked to connect it from the extension.

## What Changes

- The extension's Settings get an Email Notifications card after Connect Your AI. It shows whether the emails are on and has one button that opens Settings > Notifications on the website.
- The connection still finishes on the website. Google's sign-in is checked against the website session, and an app password never passes through the extension.
- On a server that sends the emails from its own address, such as the live site, the card says so instead of asking for Gmail.

## Impact

- `extension/src/popup/`, `extension/src/background.js`.
- No backend change, no schema change, no new permission.
