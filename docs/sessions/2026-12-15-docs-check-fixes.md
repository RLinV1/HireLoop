# 2026-12-15: fixes for the docs check findings

The docs check (PR #144) found five code problems. This session fixed them in
one PR (`fix/docs-check-findings`).

## What changed

- **ChatGPT can sign in.** `app/connector/oauth.py` registers ChatGPT's stable
  callback (`https://chatgpt.com/connector_platform_oauth_redirect`) and its
  per-connection one (`https://chatgpt.com/connector/oauth/<id>`, id of
  letters, digits, `_` and `-`, up to 128). Matching is whole-string, so look-alikes
  (query, fragment, extra path, other host, port, userinfo) are refused. The
  consent page names ChatGPT for chatgpt.com (`connect/claude/assistant.ts`).
  Settings > AI Models on the live site now tells Claude and ChatGPT users to
  add the server URL as a custom connector and sign in, with no token.
- **Token out of argv.** Claude Desktop's config in Settings > AI Models
  (`settings/ai/mcp-setup.ts`) passes `HIRELOOP_TOKEN` in `env` and only names
  the variable in `docker exec -e`. The extension popup already did this.
  The Claude Code command (web app and extension popup) holds no token: it
  reads one with `read -rs`, passes it from a shell variable and unsets it,
  so the token stays out of shell history. Both screens show the token in its
  own copy box. Tried in bash against a stub `claude`; zsh not run here.
- **Date Posted.** The filter now uses `dated_since`, the same rule as the
  window and the facet counts (`posted_at`, else first import).
- **Bundled feed.** `backend/data/feed.json` is the newest 1,500 dated postings
  of the 2026-12-15 `job-postings` snapshot. Undated postings are left out: a
  stack dates them by its own import, so they would show as new however old.
  The role resolver coverage test now reads a fixed title list
  (`tests/data/feed_titles_2026-10-11.txt`) so a feed refresh can't move it.
- **Hosting line.** Terms, Privacy and `openspec/config.yaml` say most people
  self-host and one shared copy runs as a live site.

## Decisions

- ChatGPT's callback with the id is allowed as a pattern because our server
  sends no `iss` in the redirect, so ChatGPT uses the per-connection form.
- Only the hosting fact changed on the legal pages. Privacy still says "The
  HireLoop authors never receive your data", which isn't true of the live
  site; the owner decides that wording.
- Docs that PR #144 also edits were left alone (root `CLAUDE.md`,
  `docs/ai-models.md`, `docs/security-audit.md`, `docs/job-pipeline.md`, the
  "Other MCP clients" part of `docs/claude-mcp.md`).

## Left

- After #144 and this PR both merge: drop "ChatGPT can't sign in" from
  `docs/ai-models.md` and `docs/claude-mcp.md` (Other MCP clients), update the
  Claude-only callback lines in `docs/security-audit.md`, and note in
  `docs/job-pipeline.md` that Date Posted dates undated jobs by first import.
- Not run here: a real ChatGPT sign-in, the Postgres tests (CI runs them),
  frontend typecheck and lint (no `node_modules` here).
- The OpenSpec change was written and archived by hand (no CLI installed).

## Pick up

Run a real ChatGPT developer-mode connector against a public HTTPS API and
check the consent page and tool calls.
