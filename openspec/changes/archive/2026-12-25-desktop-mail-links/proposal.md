## Why

An email link on the website did nothing in the desktop app: links that leave the site opened only when they were http or https (#355).

## What Changes

- A `mailto:` link opens in the system's mail app. Every other scheme stays blocked, and so does an email link that names a file to attach.

## Impact

- `desktop/` only.
