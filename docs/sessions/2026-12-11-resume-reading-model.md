# 2026-12-11: pick the resume reading model

## What changed

- Settings > AI Models has a "Resume Reading" picker: any installed Ollama
  model (custom `ollama create` ones and `hf.co/...` GGUFs too), or the same
  as the main model. Stored in `ai_settings.reading_model` (migration
  `b8d2f6a4c913`, not applied here; the stack's `migrate` service applies it).
- `get_reading_llm()` drives upload, preview, Import Updated Resume, Import Again.
- Reading answers carry `read_model` and `read_reason`. Upload notes and the
  onboarding preview say "Read with AI (model)." or "Read by rules only,
  because ...". The AI Models page shows the last reading.
- `AI_PARSING_CAP` default 1 -> 25 (was why a second upload silently fell back
  to the rules). Exposed in Compose and `.env.example`.
- "Which should I use?" advice is general, by tier (Raymond asked: not tied to
  his laptop). The memory the API reads is the Docker VM's.
- OpenSpec change: `openspec/changes/resume-reading-model/`.

## Decisions

- Per-task override for reading only, not for every feature: that is what was
  asked, and the stack-wide model stays the default.
- No in-app Ollama address field: changing where the server sends requests
  stays an `.env` setting (`ai-models.md`, "Use an Ollama you already run").

## Left

- Raymond's PC: `selfhost/.env` has no Ollama set up; start the stack with
  `--profile local-llm` (or point at a host Ollama), then download a model on
  the page.
- The "Suggested" badge still reads the API machine's memory.

## Pick up

`docs/ai-models.md` ("Resume reading's own model"); tests in
`backend/tests/test_ai_settings.py`.
