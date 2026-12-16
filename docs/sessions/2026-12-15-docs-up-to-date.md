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
- ChatGPT over MCP: pull request 146 let it sign in, so the docs say it can, and that a real ChatGPT sign-in has not been run yet.
- The Android app (draft PR 137) is not on `main`, so nothing here documents it.

## Left for later (code, not docs)

- The Terms page and `openspec/config.yaml` still say there is no hosted HireLoop.
- Pull request 146 moved the web app's Claude Desktop token from `args` to `env`, as in the extension popup.
- ChatGPT is named in the UI but its OAuth redirect is refused.
- Date Posted facet counts date undated jobs by first import; the filter itself uses `posted_at` only.
- The bundled `backend/data/feed.json` is older than the two-week window.
- `--measure-prose` and `--measure-form` are used but not defined in `tokens.css`.
- Compose does not pass `AI_KEY_*` or `AI_*_CAP` to the API; `.env.example` lacks `CONNECTOR_LOOPBACK_REDIRECTS`, `FORWARDED_ALLOW_IPS`, `OLLAMA_VERSION`.
- The root `package.json` has no `test` script; the deploy builds leave the Turnstile site key empty.

## Checked

- Each claim was checked in the code by reading it. No tests run: docs only. Prettier ignores these docs.
