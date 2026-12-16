## Why

The docs check (PR #144) found five problems in the code. Raymond asked to fix them all: "Fix it so chatgpt works and fix the security issues", then "Fix all the problems you found".

- ChatGPT could not connect. Settings > AI Models offers ChatGPT through MCP, but the connector's OAuth server registered only Claude's callbacks, so ChatGPT's sign-in was refused (`invalid_redirect_uri`).
- The web app's Claude Desktop setup put the personal MCP token in the `docker exec` arguments (`-e HIRELOOP_TOKEN=hl_...`), where `ps` and process logs can read it. The extension popup already passed it by `env`.
- The Claude Code command in the web app and the extension popup carried the token in `--header`, so it was saved in the student's shell history.
- Date Posted's counts dated a job with no posting date by its first import, but the filter itself read `posted_at` only, so a choice listed fewer jobs than its count said.
- The image's fallback job list (`backend/data/feed.json`, 2026-10 postings) was older than the two week window, so a stack seeded from it showed an empty Jobs page.
- The Terms page, the Privacy page and `openspec/config.yaml` said there is no hosted HireLoop, while the same code runs a live site.

## What Changes

- The connector registers ChatGPT's two callbacks (`https://chatgpt.com/connector_platform_oauth_redirect` and `https://chatgpt.com/connector/oauth/<id>`), matched as whole strings, and nothing that only looks like them. The consent page names ChatGPT when the code goes back to chatgpt.com. Settings > AI Models on the live site tells Claude and ChatGPT users to add the server URL as a custom connector and sign in, with no token.
- Claude Desktop's config from Settings > AI Models passes the token in the entry's `env`, with a bare `-e HIRELOOP_TOKEN` in `args`.
- The Claude Code command holds no token: it reads one with `read -rs`, passes it from a shell variable and unsets it. The web app and the popup show the token in its own copy box.
- Date Posted's filter dates a job as its count does: `posted_at`, else `created_at` (`dated_since`).
- `backend/data/feed.json` holds the newest 1,500 dated postings of the 2026-12-15 snapshot. The role resolver's coverage test reads a fixed list of the old feed's titles instead of the bundled file.
- The Terms and Privacy pages' first paragraph and `openspec/config.yaml` say most people self-host and one shared copy runs as a live website. No other legal wording changes.

Out of scope: other items the docs check listed (compose `AI_KEY_*`, CSS measures, Turnstile key, root `test` script).

Pull request: `fix(connector): let ChatGPT sign in and keep the MCP token out of argv`.

## Impact

- `backend/app/connector/oauth.py`, `backend/app/queries/jobs/filters.py`, `backend/data/feed.json`, tests (`test_connector.py`, `test_security_connector_oauth.py`, `test_date_posted.py`, `test_role_resolver.py`, `tests/data/feed_titles_2026-10-11.txt`).
- `extension/src/popup/` (`popup.js`, `popup.html`, `test/popup-token.test.js`)
- `frontend/src/app/connect/claude/` (`assistant.ts`), `frontend/src/app/(seeker)/settings/ai/` (`mcp-setup.ts`), the Terms and Privacy pages, `legal-page.tsx`.
- `backend/CLAUDE.md`, `docs/claude-mcp.md`, `scraper/CLAUDE.md`, `openspec/config.yaml`.
