# 2026-12-15: Docs brought up to date

Raymond: "another task is make sure documentation is up to date".

## What changed

- Every doc was read against `main` and each changed line checked in the code.
- The live site: `HIRELOOP_HOSTED=true` (set by `infra/*/host/`) means no Local AI; answers come from the user's own Claude over MCP or their own Anthropic or OpenAI key. Docs that said "self-hosted only" now say most people self-host and one shared live site runs the same stack.
- The two-week window, Date Posted, the snapshot seed, `--allow-mass-close`, list sources, `paused` status.
- CI: `docs/ci.md` lists every workflow; `docs/security-audit.md` says what CI runs and what it does not yet (CodeQL, Trivy on images and `selfhost/`).
- Screens (hidden Calendar and Not Interested, Auto Apply's tabs, Written Answers vs Answer Bank), OAuth sign-in, the extension's switch label, routes and permissions, infra deploy notes (deploy only in `RLinV1/HireLoop`, empty Turnstile site key).

## Decisions

- The README's WorkIt thanks was already there and matches `LICENSE`.
- ChatGPT is not written up as working over MCP: the connector's OAuth accepts only Claude's callbacks.
- The Android app (draft PR 137) is not on `main`, so nothing here documents it.

## Left for later (code, not docs)

- The Terms page and `openspec/config.yaml` still say there is no hosted HireLoop.
- The web app's Claude Desktop setup puts the MCP token in `args`; the extension popup uses `env`.
- ChatGPT is named in the UI but its OAuth redirect is refused.
- Date Posted facet counts date undated jobs by first import; the filter itself uses `posted_at` only.
- The bundled `backend/data/feed.json` is older than the two-week window.
- `--measure-prose` and `--measure-form` are used but not defined in `tokens.css`.
- Compose does not pass `AI_KEY_*` or `AI_*_CAP` to the API; `.env.example` lacks `CONNECTOR_LOOPBACK_REDIRECTS`, `FORWARDED_ALLOW_IPS`, `OLLAMA_VERSION`.
- The root `package.json` has no `test` script; the deploy builds leave the Turnstile site key empty.

## Checked

- Each claim was checked in the code by reading it. No tests run: docs only. Prettier ignores these docs.
