## Why

A new install asked for a self-hosted API address and offered
`http://localhost:8000`. Most people who add the extension from the Chrome Web
Store have an account on the live site and no server.

## What Changes

- A new install offers the live site, gethireloop.me, with one Connect button.
- A self-hosted server's address moves under Settings in the panel.
- Connect asks Chrome for the site and its API together, so the website can see
  that the extension is installed.
- The store listing, manifest description and privacy policy say so.

## Capabilities

### New Capabilities

### Modified Capabilities

- `extension-autofill`: which server the extension connects to.

## Impact

`extension/src/popup/`, `extension/src/shared/server.js`, `extension/store/`,
`extension/PRIVACY.md`. A saved server address is kept as it is.
