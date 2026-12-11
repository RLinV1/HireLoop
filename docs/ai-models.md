# AI models: Settings > AI Models

How a user picks where HireLoop's AI runs. Everything runs on the user's own
machine or their own Claude. There are no API keys to paste here (a hosted
endpoint with a key is still possible through `SCOUT_*`, see
`../scout/CLAUDE.md`).

## The two options

| | Local Model (Ollama) | My Claude (MCP) |
|---|---|---|
| What runs it | The stack's Ollama | The user's Claude Desktop or Claude Code, on their own plan |
| Covers | Every AI feature: resume reading, job keywords, ATS score, Scout, Tailor, drafted answers | Tailor Resume, and written answers and cover letters the user sends with **Ask Claude** in the extension |
| Needs | Enough memory for the model | Claude open, a personal token (`claude-mcp.md`) |
| Privacy | Nothing leaves the machine | The profile, questions and the resume being tailored go to the user's own Claude |

The page's advice, in short: with a Claude plan, use My Claude for Tailor,
answers and cover letters and keep a small local model for the rest; for a private,
hands-off setup use the local model the page suggests for the machine.
Features that run on the server (resume reading, keywords, the ATS score,
Scout) always use the local model, because the server can't call the user's
Claude. Tailor with My Claude leaves the run for Claude to pick up and waits
(`tailor_resume.md`, "Tailor with my Claude"); its keyword step still uses
the local model.

The choice is per user (`ai_preferences.writer`, `local` or `claude`). The
extension can read it from `GET /applicants/{id}/ai` to pick its default;
today it is shown and saved, and the extension's Ask Claude works either way.

## The local model

**One setting for the whole stack** (`ai_settings`, one row), because the
Ollama is the owner's machine and every account shares it. Any signed-in
applicant may change it.

- `backend/app/services/local_models.py` holds the recommended list
  (`RECOMMENDED`), talks to Ollama (`/api/tags`, `/api/version`,
  `/api/pull`) and keeps the chosen model in memory.
- `backend/app/services/models.py` builds every `LLM` with
  `local_models.apply()`: each endpoint of the `SCOUT_*` chain that is the
  stack's Ollama asks the chosen model instead of `SCOUT_MODEL`. Hosted
  endpoints are never changed. No choice means the chain is exactly what
  `SCOUT_*` says. A new choice takes effect on the next request.
- Ollama's own address is `OLLAMA_URL` (Compose sets `http://ollama:11434`),
  else the chain's first endpoint on port 11434, else
  `http://localhost:11434`.
- The `jobs` service's keyword step reads the same row, unless
  `JOBS_OLLAMA_MODEL` is set.
- A model must be installed before it can be chosen (409 otherwise).
  **Download** starts `ollama pull` through the API; the page polls progress
  every 1.5 s. Downloads live in the API's memory: a restart forgets the
  progress, and Ollama keeps what it already has. The download itself comes
  from Ollama's registry (`../selfhost/NO-PHONE-HOME.md`).
- The page reads the API machine's memory to mark models that fit and
  suggest one. On Docker Desktop that is the VM's memory, and Ollama may run
  elsewhere, so it is a hint.

### For a feature that wants a recommended model

Never hardcode a model name. Ask for a size through `models.py` and let the
stack's choice apply. To suggest a model for a use, read
`local_models.recommended_for("ats_score")` (or `"answers"`,
`"cover_letters"`, `"resume_reading"`, `"keywords"`, `"scout"`), and add the
use to a model's `good_for` tags in `RECOMMENDED` if it is new.
`default_model()` is the stack default.

### The recommended list (checked against ollama.com/library, 2026-12-10)

| Tier | Model | Download | Needs |
|---|---|---|---|
| Light | `qwen3.5:2b` | 2.7 GB | 4 GB RAM. Keywords only |
| Light | `qwen3.5:4b` (default) | 3.4 GB | 8 GB RAM, no GPU |
| Standard | `qwen3.5:9b` | 6.6 GB | 16 GB RAM or 8 GB VRAM |
| Standard | `gemma4:e4b` | 6.6 GB | 16 GB RAM or 8 GB VRAM. Natural writing |
| Strong | `gpt-oss:20b` | 14 GB | 24 GB RAM or 16 GB VRAM. Set `SCOUT_REASONING_EFFORT=low` |
| Strong | `gemma4:26b` | 17 GB | 32 GB RAM or 20 GB VRAM. Mixture of experts, fast |
| Strong | `qwen3.8:27b` | 18 GB | 32 GB Mac or 24 GB VRAM. Best all-round |

Every model here takes tools, structured output and a long context. Update
the list in `local_models.py` when a new family lands; the page shows it as
it is. Any other Ollama model can be downloaded by name from the page.

## API

`backend/app/routers/ai_settings.py`'s docstring lists the routes:
`GET/PATCH /applicants/{id}/ai`, `PUT .../ai/local-model`,
`POST/GET .../ai/pulls`. Tests: `backend/tests/test_ai_settings.py` (a fake
Ollama; nothing reaches the network).

## Still open

- The extension does not yet default to Ask Claude when the writer is
  `claude`; it only links to this page.
- No delete for an installed model (use `ollama rm`).
- No GPU detection; the page reads system memory only.
