## 1. Backend

- [x] 1.1 `ai_settings.reading_model` column and migration
- [x] 1.2 `local_models.reading_model()`, loaded with the stack's choice
- [x] 1.3 `get_reading_llm()` for upload, preview, Import Updated Resume, Import Again
- [x] 1.4 `PUT .../ai/reading-model`, `reading_model`, `reading_active_model`, `last_reading`
- [x] 1.5 `read_model` and `read_reason` on reading answers
- [x] 1.6 Model names Ollama takes, case-insensitive match
- [x] 1.7 `AI_PARSING_CAP` default 25

## 2. Frontend

- [x] 2.1 Resume Reading picker and last reading on Settings > AI Models
- [x] 2.2 Upload, import and preview notes say AI (model) or rules (why)
- [x] 2.3 General hardware-tier advice

## 3. Checks

- [x] 3.1 Backend tests (`tests/test_ai_settings.py`, model sizes, bank import, reading log)
- [x] 3.2 Frontend tests, typecheck, lint
- [x] 3.3 Migration checked offline with `--sql`
