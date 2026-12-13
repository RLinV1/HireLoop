## Why

Raymond asked whether HireLoop's AI features work on a local Ollama model, so the three features were run end to end on a real `qwen3.5:4b`. All three answered, but two things broke: a resume reading on a CPU timed out after about 10 seconds and fell back to the rules, and a long resume overran Ollama's default 4,096-token context and came back cut off. Raymond also said the cover letter the model wrote was "way too short" and should look professional, like the templates online, and asked to "allow users to set a limit on how many words".

## What Changes

- The stack's Ollama runs with `OLLAMA_CONTEXT_LENGTH` 16,384, so the biggest reading and Tailor prompts fit.
- With `RESUME_MODEL_WAIT_SCALE` unset, a resume reading on the stack's Ollama waits twelve times as long (2 to 8 minutes); a hosted model keeps 1. A set value still wins for every model.
- A local cover letter is laid out like a career office's template: name and contact line, date, the employer, "Dear Hiring Manager,", the body, "Sincerely," and the name. The model writes only the body, 300 to 400 words in four full paragraphs, and a body under 250 words is asked for once more.
- The Write a Cover Letter dialog takes an optional word limit (100 to 800, `max_words`) for the local model; the body then runs from three quarters of the limit up to it, and a body more than a tenth over it is asked for once more.
- An opt-in live test (`OLLAMA_LIVE_MODEL`) runs reading, Tailor and a letter against a real model.

## Impact

- `backend/app/config.py`, `services/bank_import.py`, `services/local_models.py`, `services/cover_letters.py`, `services/letter_writer.py`, `schemas/cover_letters.py`, the frontend's Write a Cover Letter dialog, `auto_apply/type_guides/cover-letter.md`, `scout/workit_scout/llm.py`.
- `selfhost/docker-compose.yml`, `selfhost/.env.example`, `selfhost/README.md`, `docs/ai-models.md`, `docs/cover_letters.md`.
- Tests: `test_bank_import.py`, `test_cover_letters*.py`, new `test_ollama_context.py`, `test_ollama_live.py`.
