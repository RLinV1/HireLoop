## Why

Raymond wants the live site to offer only the MCP connection, so a user's own Claude or ChatGPT writes answers there, while self-hosted stacks keep Ollama. He chose MCP only as the default, with the user's own Anthropic or OpenAI API key as an opt-in so answers fill in on their own. A paid plan with HireLoop credits may come later, so the choice of where a draft comes from has to leave room for a third source.

## What Changes

- New setting `HIRELOOP_HOSTED` (off by default) for the live site. With it on, Local AI is off and can't be turned on (its routes return 409), and `POST /autofill/draft` answers only with the user's own key.
- Settings > AI Models takes the user's own Anthropic or OpenAI key: `PUT /applicants/{id}/ai/key` checks its shape and checks it with the provider, then stores it sealed with AES-256-GCM under a subkey of `SITE_ACCOUNTS_KEY`; `DELETE` removes it. The key is never logged or sent back; the API shows the provider, its last four characters and the model.
- With a key saved, auto-draft drafts every written question with it, ahead of Local AI or Claude, and counts nothing against the daily cap. Anthropic drafts with `claude-opus-5-5` and server-side fallbacks; OpenAI with `gpt-5-mini`.
- `GET /autofill/ai` reports the saved key's provider and whether the site is hosted; the panel's notes name the key and, on the live site, point to Claude, ChatGPT or a key.
- The settings page hides the Local AI parts on the live site and adds a Your Own API Key section.

## Impact

- Backend: `config.py`, `models/ai_settings.py` (new `ai_keys` table and migration), `services/ai_keys.py`, `services/local_models.py`, `routers/ai_settings.py`, `routers/autofill.py`, schemas, tests; new dependency `anthropic`.
- Extension: `src/content/panel.js`, `test/auto-draft.test.js`.
- Frontend: `lib/ai-actions.ts`, Settings > AI Models card.
- Docs: `docs/ai-models.md`, `docs/claude-mcp.md`, `extension/README.md`, `extension/PRIVACY.md`, `selfhost/.env.example`.
- Billing for HireLoop credits is out of scope; `routers/autofill.py`'s `_drafter()` is where that source would go.
