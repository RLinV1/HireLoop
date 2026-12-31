# AI models: Settings > AI Models

How a user picks where HireLoop's AI runs. On a self-hosted stack it runs on
the user's own machine, their own Claude, or their own API key. On the live
site (`HIRELOOP_HOSTED=true`) there is no Local AI: answers come from the
user's own Claude or ChatGPT through MCP, or from their own API key ("The
live site and your own API key" below). A hosted endpoint for the whole
stack is still possible through `SCOUT_*`, see `../scout/CLAUDE.md`.

## The options

| | Local Model (Ollama) | My Claude (MCP) |
|---|---|---|
| What runs it | The stack's Ollama | The user's Claude Desktop or Claude Code, on their own plan |
| Covers | Every AI feature: resume reading, job keywords, ATS score, Scout, Tailor, drafted answers | Tailor Resume, and written answers in the extension (Fill, or **Autofill with HireLoop AI**), cover letters and interview prep |
| Needs | Enough memory for the model | Claude open, a personal token (`claude-mcp.md`) |
| Privacy | Nothing leaves the machine | The profile, questions and the resume being tailored go to the user's own Claude |

A third way covers the extension's written answers only: **Your Own API
Key**, an Anthropic or OpenAI key saved in Settings > AI Models (below). It
works on the live site too, where Local Model is off.


The page's advice, in short: with a Claude plan, use My Claude for Tailor,
answers and cover letters and keep a small local model for the rest; for a private,
hands-off setup use a local model sized by tier (Light for 8 GB of memory,
Standard for 16 GB or an 8 GB graphics card, Strong for a 24 GB card or a 32
GB Mac). The advice is general on purpose: the memory the API reads is the
Docker VM's, not the computer's, so it only drives the "Suggested" badge.
Features that run on the server (resume reading, keywords, the ATS score,
Scout) always use the local model, because the server can't call the user's
Claude. Tailor with My Claude leaves the run for Claude to pick up and waits
(`tailor_resume.md`, "Tailor with my Claude"); its keyword step still uses
the local model.

The choice is per user (`ai_preferences.writer`, `local` or `claude`). The
extension reads it from `GET /autofill/ai` when the user presses **Autofill
with HireLoop AI** on a written question, with whether each option can
answer now (`services/models.large_ready` for the local model, a live MCP
token for Claude): it drafts that one answer with the chosen writer when
that one can answer, else with the other one, else not at all
(`extension/README.md`). Nothing is drafted before the press. In the
extension the model is called "HireLoop AI"; this page and Settings name the
real service. A small model sometimes ends a draft with a "missing: ..."
line. The server moves it out of the answer into `missing`
(`services/autofill.split_missing`), so the box holds only the answer.

## The live site and your own API key

`HIRELOOP_HOSTED` (`backend/app/config.py`, off by default) marks the live
site, where nobody runs Ollama. The live deploys set it in their Compose
files (`infra/aws/host/docker-compose.aws.yml`,
`infra/gcp/host/docker-compose.gcp.yml`), for the API and the jobs service
(the jobs service gets it but doesn't read it; its keyword step follows
`ai_settings.local_enabled`, which can't be turned on there); a self-hosted
stack can set it in `selfhost/.env`. With it on:

- Local AI is off and can't be turned on: `PUT .../ai/local`,
  `.../local-model`, `.../reading-model` and `POST .../pulls` return 409, and
  `services/local_models.enabled()` is false.
- The default is MCP only: the user connects their own Claude or ChatGPT
  (`claude-mcp.md`) and asks it to answer, as with the extension's Claude path. The server
  can't make that model answer by itself, so nothing is drafted on its own.
- Tailor My Resume and Write Cover Letter always wait for that Claude or
  ChatGPT (`services/ai_writer.py`): the writer choice is hidden there and
  its default, `local`, has no model. Tailor's keyword step reads the skill
  catalog's names from the posting (`keywords.ensure`). The user's own API key
  does not write these two yet.
- `POST /autofill/draft` answers only with the user's own API key, and
  returns 409 without one. Settings > AI Models hides the Local AI parts and
  shows the two ways in.

**Your own API key** (any stack, live or self-hosted). Settings > AI Models >
Your Own API Key takes an Anthropic or OpenAI key. `PUT .../ai/key` checks
its shape (`sk-ant-` for Anthropic, `sk-` for OpenAI), then checks it with the
provider by listing models, then saves it; `DELETE .../ai/key` removes it.
The key is sealed with AES-256-GCM under a subkey of `SITE_ACCOUNTS_KEY`
(HKDF, its own label, bound to the applicant and provider), in `ai_keys`
(`models/ai_settings.py`). It is never logged or sent back: the API shows the
provider, the last four characters and the model it drafts with.

With a key, the extension drafts written questions with it: every empty one
when it fills a page (**Answer Written Questions Automatically**, on by
default in the extension's Settings), or one for each press of **Autofill
with HireLoop AI**. The key goes ahead of Local AI or Claude, and counts nothing against
`AI_AUTOFILL_CAP`: each answer is billed to the user's account with the
provider. The models are `AI_KEY_ANTHROPIC_MODEL` (default `claude-opus-5-5`,
with the provider's server-side fallback when it declines) and
`AI_KEY_OPENAI_MODEL` (default `gpt-5-mini`); `selfhost/docker-compose.yml`
doesn't pass these two to the `api` service, so to change one, add it to that
service's environment. Identity details are removed
before the question goes out, as for any model. The code is
`services/ai_keys.py`; `routers/autofill.py`'s `pick_drafter()` picks where a
draft comes from. HireLoop stays free: it never pays for a user's model.

Back up `SITE_ACCOUNTS_KEY` with the database: a lost or changed key leaves
saved API keys unreadable (the draft says so and asks for the key again).

## Interview prep

`POST /applicants/{id}/applications/{job_id}/interview-prep`
(`services/interview_prep.py`) writes the prep page of an application in
Interviewing. The user's own API key writes it, else the stack's model
(counted with drafted answers), else, with My Claude picked or on the live
site, their Claude does over MCP (`get_interviews`, `save_interview_prep`).

The model never writes about the user. It gets the experience bank with a
handle on each entry and bullet and answers with handles, and HireLoop shows
the bank's own text. An unknown handle is dropped, a quote is shown only when
the posting holds it, and a question that names a number or a name found in
neither the posting nor the bank is dropped (`auto_apply/truth.py`). Keep it
that way: a story in the model's words could claim what the user never did.
`job_applications.interview_prep` keeps ids, not text, so an edited
experience shows as it is now.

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

### Local AI is off until turned on

A self-hosted stack's `ollama` service starts only with the `local-ai` Compose
profile (`COMPOSE_PROFILES=local-ai` in `selfhost/.env`, or
`up -d ollama`), and the live hosts never start it. Even when it runs, no
feature asks it until a user presses **Turn On Local AI** on this page
(Raymond's call, 2026-12-12: nothing local by default). The switch is one
setting for the stack (`ai_settings.local_enabled`, `PUT .../ai/local`).

- Off (the default): `local_models.apply()` drops every Ollama endpoint
  from the chain; a hosted endpoint, if any, still answers. An empty chain
  is `LLM.offline()`, which answers "offline" at once, so resume reading
  falls back to the rules and other features say the AI is offline, as when
  no model answers. The `jobs` keyword step is skipped. The page shows only
  the switch, with what it does and the suggested model's size.
- On: the page shows the model list, downloads and Resume Reading, and a
  **Turn Off Local AI** button.
- A stack that had already picked a model (`ollama_model` set) was turned on
  by the migration, so an install that used Ollama keeps working.
- The API can't start or stop a container (it has no Docker access, on
  purpose), so the switch is a setting, and with Ollama not running the page
  shows the command that starts it.

### When there is nothing to pick

Every choice needs an installed model, and a model needs a running Ollama.
With Local AI on, the page says which is missing (`pickerState` in
`suggest.ts`) instead of only greying out the controls:

- **Ollama does not answer.** For the stack's own `ollama` service it shows
  `docker compose -f selfhost/docker-compose.yml up -d ollama`. For an
  Ollama elsewhere (`OLLAMA_URL`) it says to start that one.
- **Ollama answers with nothing installed.** It offers the suggested model
  with one **Download** button.

Before 2026-12-12 the service sat in a `local-llm` Compose profile and the
page greyed out every choice with no reason given, so the service was made to
always run. Since 2026-12-30 it is behind a profile again (`local-ai`): its
image is several GB, Local AI is off by default, and the page now gives the
reason and the command.

### Resume reading's own model

Resume reading may use a different model from everything else
(`ai_settings.reading_model`, "Resume Reading" on the page): any model
Ollama has installed, including one the user made with `ollama create` or a
GGUF pulled from Hugging Face (`hf.co/user/repo:tag`). Null reads with the
stack's model. `PUT .../ai/reading-model` checks the model is installed,
like `local-model`. `models.get_reading_llm()` builds the chain with it, and
the four reading routes (upload, preview, Import Updated Resume, Import
Again) take that dependency.

Who read a resume is always shown. Upload, preview and import answers carry
`read_by`, `read_model` and `read_reason` (`PARSER_REASONS`), and the notes
say "Read with AI (qwen3.5:4b)." or "Read by rules only, because no AI model
answered." The page shows the user's newest reading from the reading log
(`last_reading`). At `AI_PARSING_CAP` readings a day (25) the rules read.

Model names: `local_models.MODEL_NAME` takes any name Ollama takes (upper
case, up to three `/` parts, a tag) and refuses URLs, paths and spaces.

### Use an Ollama you already run

Ollama installed on the host (not the stack's `ollama` container): set in
`selfhost/.env`

```
SCOUT_BASE_URL=http://host.docker.internal:11434/v1
OLLAMA_URL=http://host.docker.internal:11434
```

and restart the stack. Docker Desktop (Windows, macOS) resolves
`host.docker.internal`; on Linux add `extra_hosts: host-gateway` or use the
host's address.

Give that Ollama 16,384 tokens too: start it with
`OLLAMA_CONTEXT_LENGTH=16384` (or set the context length in the Ollama
app's settings). See "The context window" below.

### The context window

Ollama gives a model a fixed number of tokens, prompt and reply together,
and below 24 GB of graphics memory its default is 4,096. That is too few:
Tailor sends up to 5,000 tokens and allows a 3,000-token reply, and a
two-page resume's reading needs about as much. On 2026-12-12 a
7,000-character resume on qwen3.5:4b hit the limit, its reply was cut off
(`ReplyCutOff`) and the rules read it instead; with 16,384 tokens the same
reading kept all 18 entries. The OpenAI-compatible API the app calls cannot
set it per request, so the stack's `ollama` service sets
`OLLAMA_CONTEXT_LENGTH` (default 16384, `selfhost/.env`).
`backend/tests/test_ollama_context.py` fails if that default drops below
Tailor's or the longest resume reading's need.

### How long a resume reading may take

A hosted model gets 10 to 40 s to read an upload before the rules' reading
is saved (`backend/app/utils/CLAUDE.md`). A reading whose first model is
the stack's Ollama gets twelve times that unless `RESUME_MODEL_WAIT_SCALE`
is set above 1: qwen3.5:4b on a 4-core CPU took about a minute on a one-page resume.

### Checking a real model

`backend/tests/test_ollama_live.py` runs resume reading, Tailor and a cover
letter through their routes against a real Ollama model. It is skipped unless
`OLLAMA_LIVE_MODEL` names an installed model:

```
OLLAMA_LIVE_MODEL=qwen3.5:4b OLLAMA_LIVE_OUT=live.json uv run pytest tests/test_ollama_live.py
```

`OLLAMA_LIVE_OUT` keeps what each step read and wrote, to check the wording.
On a 4-core CPU with qwen3.5:4b (2026-12-12) it took about 2.5 minutes:
reading 54 s, keywords 24 s, Tailor 36 s, the letter 38 s.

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
`GET/PATCH /applicants/{id}/ai`, `PUT .../ai/local`, `PUT .../ai/local-model`,
`PUT .../ai/reading-model`, `POST/GET .../ai/pulls`, `PUT/DELETE .../ai/key`. Tests: `backend/tests/test_ai_settings.py` (a fake
Ollama; nothing reaches the network).

## Still open

- Own API keys draft written answers only. Tailor, cover letters and the
  server-side features still use Local AI or Claude.
- ChatGPT signs in over OAuth (`claude-mcp.md`, "ChatGPT"). It is tested with
  the MCP SDK's own client; a real ChatGPT sign-in has not been run yet.
- A small local model on CPU is slow: qwen3.5:4b takes about a minute per
  answer. The button shows "HireLoop AI is writing..." until it is done.
- No delete for an installed model (use `ollama rm`).
- No GPU detection; the page reads system memory only.
