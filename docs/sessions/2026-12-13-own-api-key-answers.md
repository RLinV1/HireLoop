# 2026-12-13: The live site's AI, and the user's own API key

## What changed

- `HIRELOOP_HOSTED` (`backend/app/config.py`) marks the live site: Local AI
  is off, its routes return 409, and a server-side draft needs the user's
  own API key.
- New `ai_keys` table (migration `b9d2f4a6c813`) and
  `backend/app/services/ai_keys.py`: an Anthropic or OpenAI key, sealed
  with AES-256-GCM under an HKDF subkey of `SITE_ACCOUNTS_KEY`, checked with
  the provider before it is saved. `PUT/DELETE /applicants/{id}/ai/key`.
- `routers/autofill.py`'s `_drafter()` picks where a draft comes from: the
  user's key (no daily cap), else the stack's model (counted), and on the
  live site nothing without a key.
- `GET /autofill/ai` adds `api_key` (the provider) and `hosted`; the panel
  drafts with the key first and its notes say so.
- Settings > AI Models: a Your Own API Key section; the Local AI parts are
  hidden on the live site.
- OpenSpec change `add-own-api-key-answers`, archived.

## Decisions and why

- Raymond (2026-12-13), on the live site: it "should only have the mcp
  server connection", with Claude or ChatGPT, and self-hosting keeps
  Ollama. He picked "1 with 3 as default": MCP only by default, with the
  user's own API key as the opt-in that fills answers on its own.
- MCP can't make the user's Claude or ChatGPT answer by itself, so on the
  live site without a key the questions still wait for Ask Claude.
- Raymond (2026-12-13): "keep it free with only the api key no paid plan".
  HireLoop never pays for a user's model; there are no credits or billing.
- Anthropic drafts with `claude-opus-5-5` and the server-side refusal
  fallback; OpenAI with `gpt-5-mini`. Both are settings.

## Not checked

- The database route tests are written but did not run here (this machine's
  pgvector has no `halfvec`).
- The settings page was not opened in a browser; ChatGPT through MCP is not
  tested and may need OAuth.
