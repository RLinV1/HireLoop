# 2026-12-12: AI model picker, Local AI switch

## What changed

- **Cause found on Raymond's PC:** Settings > AI Models let him pick nothing
  because the stack had no `ollama` container. It sat in the `local-llm`
  Compose profile, his `.env` had no `COMPOSE_PROFILES`, and the API still
  pointed at `http://ollama:11434` ("Name or service not known"). No Ollama,
  no installed models, so every control was disabled with no reason given.
- **Local AI switch, off by default** (`ai_settings.local_enabled`, migration
  `c3e8a1f5d702`, `PUT /applicants/{id}/ai/local`). Off, `apply()` drops
  Ollama from every chain, an empty chain is `LLM.offline()`, and the `jobs`
  keyword step is skipped. The migration turns it on where a model was
  already picked.
- The `ollama` service left the `local-llm` profile and always runs, idle.
- The page shows only **Turn On Local AI** while off; on, it shows the list,
  **Turn Off Local AI**, and why nothing can be picked (Ollama down, with the
  start command; or no model, with one Download button).

## Decisions

- Raymond (2026-12-12): "by default turn it off unless i press a button to
  turn it on". The API has no Docker access (on purpose), so the button
  can't start a container. The switch is a setting and Ollama always runs
  idle. Cost: the `ollama` image downloads with the stack, and an idle
  process runs. Stop it with `docker compose ... stop ollama` if unused.
- An earlier draft started Ollama by default through `COMPOSE_PROFILES`;
  dropped for the switch above.

## Left

- Raymond's stack: after this merges, rebuild (`up -d --build`), open
  Settings > AI Models, press Turn On Local AI, and download a model.
- No browser test covers the page; `suggest.test.ts` covers `pickerState`.

## Pick up

`docs/ai-models.md` ("Local AI is off until turned on"), `backend/CLAUDE.md`
(the switch), `local_models.py`.
