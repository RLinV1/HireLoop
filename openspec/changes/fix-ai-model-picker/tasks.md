## 1. Local AI switch

- [x] 1.1 Migration `c3e8a1f5d702`: `ai_settings.local_enabled`, off; on where a model was picked
- [x] 1.2 `local_models.enabled()`, `apply()` drops Ollama while off; `LLM.offline()` for an empty chain
- [x] 1.3 `PUT /applicants/{id}/ai/local`; `local.enabled` in the read
- [x] 1.4 `jobs` keyword step skipped while off
- [x] 1.5 Backend tests

## 2. Compose

- [x] 2.1 `ollama` leaves the `local-llm` profile; harnesses and docs drop `--profile local-llm`

## 3. AI Models page

- [x] 3.1 `pickerState` in `suggest.ts`, with tests
- [x] 3.2 Turn On / Turn Off Local AI, Ollama-not-running help, no-model Download offer

## 4. Docs

- [x] 4.1 `docs/ai-models.md`, `backend/CLAUDE.md`, `scout/CLAUDE.md`, `selfhost/README.md`, `.env.example`, `NO-PHONE-HOME.md`, `docs/architecture.md`, `frontend/docs/screens.md`
- [x] 4.2 Session note in `docs/sessions/`
