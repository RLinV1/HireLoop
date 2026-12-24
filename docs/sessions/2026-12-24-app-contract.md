# One shared list of filters

## Changed

- `shared/app-contract.json`, `shared/sync.mjs`, `GET /app-contract`, and the website reading its filters from the list.

## Decisions

- One master file with checked copies, not an import across folders: the API and web images are built from separate folders.
- The check runs in the Frontend job because that job is already required.
- Colors stay in each part's theme file.

## Left

- `shared/parity-cases.json`, then move Android and iPhone onto the route once their open pull requests land.
