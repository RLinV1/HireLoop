## Why

Raymond asked for Google, LinkedIn and GitHub on sign-up and sign-in. LinkedIn had a button but no server settings, and GitHub had neither.

## What Changes

- /login and /signup draw a GitHub button when GitHub is on, and Settings > Security lists it.
- The Compose stack takes LinkedIn and GitHub settings, both off by default.
- The marketing pages keep their Google and LinkedIn pair.

## Impact

`selfhost/docker-compose.yml`, `selfhost/.env.example` and the web app's sign-in screens. The invite list still applies to every provider, because the API checks it before it makes the account.
