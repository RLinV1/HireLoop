# 2026-12-12: Ollama on a real model, and full-length cover letters

## What changed

- **Real-model check.** Resume reading, Tailor and a local cover letter ran
  end to end on `qwen3.5:4b` (Ollama 0.40.22, 4-core CPU, real Postgres). All
  three answer. The new opt-in test `backend/tests/test_ollama_live.py` runs
  them again when `OLLAMA_LIVE_MODEL` is set; the rest of the suite still uses
  `ScriptedLLM`.
- **Reading wait.** With `RESUME_MODEL_WAIT_SCALE` unset, a reading on the
  stack's Ollama waits twelve times longer (`bank_import.LOCAL_WAIT_SCALE`);
  at the old scale of 1 the model was cut off after about 10 seconds and the
  rules read the resume. A set value still wins for every model.
- **Context window.** The stack's Ollama runs with `OLLAMA_CONTEXT_LENGTH`
  16,384. At Ollama's default 4,096, a 16-role resume came back cut off; at
  16,384 it read all 18 entries. `test_ollama_context.py` keeps the default
  above the biggest prompts.
- **Cover letters.** Raymond: "This cover letter is way too short", "it should
  look professional and look online for cover letter templates". Career
  offices' templates (Grammarly, Coursera, University of Minnesota) agree on a
  header with contact details, the date, the employer, "Dear Hiring Manager,",
  three to five paragraphs on one page, and "Sincerely," with the name. The
  local letter now has that frame (`cover_letters.framed`), the model writes
  only a 300 to 400 word body, and a body under 250 words is asked for once
  more. The cover-letter guide's word ranges went up to match.
- **Word limit.** Raymond: "also allow users to set a limit on how many words".
  The Write dialog's optional Word Limit (100 to 800) goes to the local model
  as `max_words`. On qwen3.5:4b a limit of 150 gave a 111-word body.

## Decisions

- The `ollama` service still always runs (Raymond's earlier call today).
  `--scale ollama=0` starts the stack without it.

## Left

- The 4B model still lists more than three technologies in one sentence at
  times, against the guide's rule 5.
