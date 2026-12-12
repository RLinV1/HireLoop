## Why

Settings > AI Models would not let a user pick a model, and did not say why.
The stack's `ollama` service sat in the `local-llm` Compose profile, so a
plain `docker compose up` left it out while the API still pointed at
`http://ollama:11434`. With no Ollama there were no installed models, so
every Use button, the Resume Reading field and every Download button were
disabled. Raymond wants local AI off by default, turned on with a button.

## What Changes

- **Local AI switch**, off by default (`ai_settings.local_enabled`,
  migration `c3e8a1f5d702`, `PUT /applicants/{id}/ai/local`). Off, no AI
  feature asks the stack's Ollama: `local_models.apply()` drops its
  endpoints, an empty chain is the new `LLM.offline()` (answers "offline" at
  once), and the `jobs` keyword step is skipped. A stack that had already
  picked a model is turned on by the migration.
- The `ollama` service leaves the `local-llm` profile and always runs, idle
  and with no model: the API can't start a container, so the switch is a
  setting.
- **AI Models page**: while off, only a **Turn On Local AI** button with
  what it does. On, the model list as before, a **Turn Off Local AI**
  button, and a plain reason when nothing can be picked: Ollama not running
  (with the command to start it) or no model installed (with one Download
  button for the suggested model).
- Docs and harnesses that passed `--profile local-llm` drop it;
  `extension/test/browser/ollama.mjs` turns the switch on.

## Impact

- Backend: `local_models`, `models`, `routers/ai_settings`, `schemas`,
  `models/ai_settings`, `scripts/job_refresh`, a migration. Scout: `LLM.offline()`.
- Frontend: `(seeker)/settings/ai/ai-card.tsx`, `suggest.ts` (+ test),
  `lib/ai-actions.ts`.
- Self-host: `docker-compose.yml`, `.env.example`, READMEs. The
  `ollama` image now downloads with the stack.
