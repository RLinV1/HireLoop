## Why

Users want to pick which local AI model reads their resumes, including a
model they made themselves. Resume reading used the one stack-wide model,
model names with upper case or a Hugging Face path were refused, and an
upload that fell back to the rules did not say so. A daily cap of one AI
reading (a hosted free tier's limit) made the second upload of the day fall
back to the rules silently. The AI Models page's advice also named one
computer's memory instead of giving general guidance.

## What Changes

- Settings > AI Models gets a "Resume Reading" picker: any installed Ollama
  model (custom ones too), or "Same as the main model".
- New `ai_settings.reading_model` column (migration `b8d2f6a4c913`) and
  `PUT /applicants/{id}/ai/reading-model`.
- The four reading routes use `get_reading_llm()`.
- Upload, preview and import answers carry `read_model` and `read_reason`;
  the notes say "Read with AI (model)." or "Read by rules only, because ...".
  The AI Models page shows the user's last reading.
- Model names: any name Ollama takes (upper case, `hf.co/user/repo:tag`).
- `AI_PARSING_CAP` default 1 -> 25, set in Compose and `.env.example`.
- "Which should I use?" advice is general, by hardware tier.
- Docs: how to point the stack at an Ollama already on the host.

## Impact

- Backend: `app/models/ai_settings.py`, `services/local_models.py`,
  `services/models.py`, `routers/ai_settings.py`, `routers/resumes.py`,
  `routers/bank.py`, `schemas/`, `config.py`, one migration.
- Frontend: `settings/ai/ai-card.tsx`, `lib/import-summary.ts`, onboarding's
  resume preview.
- Selfhost: `docker-compose.yml`, `.env.example`.
