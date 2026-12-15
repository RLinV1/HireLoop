## Why

On 2026-12-15 Raymond asked to "make sure documentation is up to date". Many docs still described an older HireLoop: self-hosted only, no live site, no own API key, no two-week job window, older screens and CI.

## What Changes

- Docs only. Each changed statement was checked against the code on `main`.
- The live site (`HIRELOOP_HOSTED=true`, set by `infra/*/host/`): no Local AI there; answers come from the user's own Claude over MCP or their own Anthropic or OpenAI key.
- The two-week Jobs window, Date Posted, the snapshot seed and `--allow-mass-close`.
- CI and security docs say what `.github/workflows/ci.yml` runs today.
- Screens, auth, extension, self-host, infra and folder `CLAUDE.md` files brought in line with the code.
- No code, config or behaviour change (one comment in `selfhost/docker-compose.yml`).

## Impact

- `README.md`, `CLAUDE.md`, `CONTRIBUTING.md`, `GLOSSARY.md`, `docs/`, `selfhost/`, `infra/`, `scraper/`, `scout/`, `backend/` and `frontend/` `CLAUDE.md` files and docs, `extension/README.md`, `extension/PRIVACY.md`, `extension/store/LISTING.md`.
