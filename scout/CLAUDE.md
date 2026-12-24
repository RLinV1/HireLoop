# CLAUDE.md — Scout

Scout is HireLoop's job-search assistant: a chat panel beside the Jobs page.
This folder is its brain: a plain Python package, `workit_scout` (the package
keeps its upstream name), that the API installs. The route is
`backend/app/routers/scout.py`, the wire format is `workit_scout/schemas.py`,
and the panel is `frontend/src/components/scout/`.

The same model seam serves every model feature in the API: Scout's chat,
Tailor, the keyword step, resume reading, Intake and the editor assistant.
They all call `workit_scout.llm.LLM`. One draft path goes around it: a
written answer drafted with a user's own Anthropic key uses
`backend/app/services/ai_keys.py`'s `ClaudeDrafter`, which calls Anthropic's
SDK directly and runs `Identity.remove` on every message itself. A user's own
OpenAI key goes through `LLM` as usual.

## Why it is a package of its own

So the brain can be read and reused apart from the API. The price is one rule:
**this package never imports the backend** (`app.*`). It has no database, no
settings loader of its own beyond `SCOUT_*`, and no HTTP server. The API's
router authenticates, checks the user's daily uses
(`backend/app/services/usage.py`), then hands Scout a model, the user's
identity fields and a conversation. `backend/CLAUDE.md` ("Where this folder
sits") lists it as one of the two sibling packages the API installs.

There is no venv here. The backend installs the package, so run everything
from `backend/`:

```
uv run pytest ../scout/tests      Scout's own tests (no network, no model)
uv run ruff check ../scout        lint
```

An edit here is picked up by the next `uv run` (`cache-keys` in
`pyproject.toml` make uv rebuild the package). It is a copy, not an editable
install, on purpose: an editable install uses a `.pth` file, and Python skips
any `.pth` that macOS flags hidden, which happens under `.venv` on some
machines. The import then fails with no error at install time.

| file | owns |
|---|---|
| `settings.py` | `SCOUT_*`: the endpoint chains, the default and one per size |
| `llm.py` | the one place `openai` is imported: the chain, streamed and structured calls, identity removal on every call |
| `prompt.py` | the frozen system prompt and the facts block after it |
| `agent.py` | one turn: prompt and conversation in, events out |
| `schemas.py` | the wire format (`ChatRequest`, `ScoutEvent`) and the facts types |
| `facts.py` | the experience bank and a job row as Scout's facts; the privacy boundary |
| `identity.py` | identity removal: `remove_identity`, run on all text bound for a model |
| `testing.py` | `ScriptedLLM`, the fake model both test suites use |

## Which model, where

The model is configuration, never code. `llm.py` talks to any
**OpenAI-compatible** endpoint. A self-hoster picks one of two setups for
the stack's own model (A or B below). Separately, each user can save their
own Anthropic or OpenAI key in Settings > AI Models, which drafts their written answers
first (C). The live site (`HIRELOOP_HOSTED=true`) runs no model of its own,
so only C and the user's own Claude over MCP work there
(`../docs/ai-models.md`).

**A. A hosted model with an API key.** Set these in `selfhost/.env` (or the
root `.env` when running locally):

```
SCOUT_BASE_URL=https://api.groq.com/openai/v1
SCOUT_MODEL=openai/gpt-oss-120b
SCOUT_API_KEY=<your key>
SCOUT_REASONING_EFFORT=low
```

`selfhost/.env.example` lists base URLs for Groq, OpenAI and Gemini. Any other
OpenAI-compatible service works the same way.

**B. Local Ollama, nothing leaves the machine.** Leave the four variables
empty. The compose file then points at the bundled Ollama
(`http://ollama:11434/v1`, model `qwen3.5:4b`; the API sends effort `none`). It runs with
the stack, but the API asks it only after a user presses Turn On Local AI in
Settings > AI Models (`local_models.enabled()`; off, `apply()` drops Ollama
from the chain and an empty chain is `LLM.offline()`). Pull the model once:

```
docker compose -f selfhost/docker-compose.yml exec ollama ollama pull qwen3.5:4b
```

The `ollama` service sets `OLLAMA_CONTEXT_LENGTH` (16384): Ollama's own
4,096-token default cuts off a Tailor run or a long resume's reading
(`../docs/ai-models.md`, "The context window"). An Ollama run by hand needs
the same.

The web app's **Settings > AI Models** lists recommended models by hardware,
downloads them into Ollama and switches the stack to one with no restart. The
API swaps the model on the chain's Ollama endpoints only
(`backend/app/services/local_models.py`); this package never sees the
setting.

**C. Each user's own API key.** Settings > AI Models holds an Anthropic or OpenAI
key per user, sealed under `SITE_ACCOUNTS_KEY` (`backend/app/services/ai_keys.py`).
It drafts that user's written answers ahead of A or B and is not counted
against the daily cap. It needs no `SCOUT_*` setting.

Running the backend directly (no Docker) with no `SCOUT_*` set uses the
defaults in `settings.py`: Ollama at `http://localhost:11434/v1`, `qwen3.5:4b`.
Use `qwen3.5:9b` on a machine with 16 GB or more: it is clearly better at
tool calls. With no model reachable, Scout answers "offline".

### The endpoint chain

For more than one model, set `SCOUT_ENDPOINTS`: a JSON list tried in order,
each item `{"base_url", "model", "api_key"?, "reasoning_effort"?, "temperature"?}`. Unset, the
chain is the one endpoint the four variables above name.

A feature asks for a **size**, never a model by name: `large` for writing and
judgment (`SCOUT_ENDPOINTS_LARGE`), `small` for plain extraction at volume
(`SCOUT_ENDPOINTS_SMALL`), or the default chain. `ScoutSettings.chain(size)` is
the size's own chain followed by the default chain, with an endpoint in both
tried once. A size left unset is the default chain alone. A model name in code
would turn a retired model into a code change; a size turns it into an env
change. Which feature uses which size is the API's choice
(`backend/app/services/models.py`).

`SCOUT_ENDPOINTS_SEARCH` is a chain of its own, same format, for models that
search the web live by themselves (Groq's `groq/compound`, Perplexity's
`sonar`). Only Possible connections' web search uses it
(`docs/connections.md`). `ScoutSettings.search_chain()` is that list alone:
it never falls back to the default chain, and unset turns the search off.

`reasoning_effort` is per endpoint because providers disagree. Ollama's Qwen
takes `none` (thinking off, so replies start at once). Gemini and GPT-5 reject
`none` and want `minimal`. It is sent only when set, and
`SCOUT_REASONING_EFFORT` is unset by default: it once defaulted to `none` for
every endpoint, so a hosted model named by the four variables alone got a
value it rejects. The API gives the stack's own Ollama `none` when no effort
is set (`backend/app/services/local_models.py`, `OLLAMA_EFFORT`). **Never send
`tool_choice`**: Ollama does not support it, and a test checks the request body.

`temperature` is per endpoint too, sent only when set, with a presence penalty
of 1.5. The API gives the stack's own Ollama 0.2 (`OLLAMA_TEMPERATURE`). The
Qwen 3.5 models ship with temperature 1 (`ollama show --parameters`), which
pushes a small model away from the facts it was given. Keep the penalty: at 0
a letter ran to its length limit and failed (1 of 15 letters, 2026-12-24;
none at 1.5). A hosted model keeps its provider's defaults, since some
reject the parameter.

## Replies

- **Short.** The prompt asks for under 80 words, one answer sentence and at
  most three bullets. A looser instruction produced 150-word replies on a small
  hosted model. `agent.MAX_REPLY_CHARS` (2400) is only a backstop for a reply
  that ignores the prompt. Length is enforced here, not requested from the
  provider, because providers name that parameter differently.
- **Formatting is `**bold**` and `- ` bullets, nothing else.** The panel's
  `reply-text.tsx` renders exactly those. Widen the prompt's list and that
  component together.
- **Grounding.** The prompt forbids any claim about the user that their bank
  does not state and any claim about the job that the posting does not state.
  Invented skills are the usual failure of résumé assistants. Read the prompt
  when you change it; no test checks its wording, on purpose.
- **Keep the prompt one frozen string** (`prompt.py`). Per-request context goes
  in messages after it, so providers can cache the prefix.

## Daily uses

Uses are counted in the database (`backend/app/services/usage.py`, `AI_*` caps, see `backend/CLAUDE.md`), only when the call succeeds. Scout's turn counts only when it ends with no `error` event. Raise the caps in `.env` as needed.

## Structured output

`LLM.complete_json(messages, Schema, identity=...)` is the non-streaming call
for every feature that needs data. It sends `response_format` with the Pydantic
schema's JSON schema (not strict, since providers disagree on which schemas
strict mode takes) and checks the reply with `Schema.model_validate_json`.

- A reply that fails the check raises `InvalidReply`. It is not repaired and
  not retried down the chain; the caller decides whether to ask again, and it
  does not count as a use.
- `max_tokens=` caps the reply, reasoning included, and is sent only when
  given. A reply stopped at the cap raises `ReplyCutOff` (an `InvalidReply`).
- `wait=` gives each endpoint that many seconds before the next is asked.
  Unset, an endpoint is waited for as long as the client allows.
- `answered=` takes an empty `Answered` and fills it with the model that
  replied and its tokens (`Spent`) before the check, so a caller that logs its
  calls has them even when the reply fails the schema.
- `LLM.complete_schema(...)` is the same call for a schema given as JSON data.
  An answer that is not JSON, fails the schema or is cut off moves down the
  chain, and so does a 400 or 422. The validator has an empty
  `referencing.Registry` so a remote `$ref` is never fetched. Only inherited
  routes use it (`/apply-app`, inert in HireLoop), plus a test script.

## How a failure behaves

- **A 5xx is asked again** (`LLM.BUSY_PAUSES`): after one second, then two more,
  before the chain moves on. Hosted free tiers answer 503 "high demand" often,
  and the same request a second later usually works. The SDK's own retries stay
  off (`max_retries=0`) because they would retry a 429 too.
- **A 429 is not asked again** (a daily quota does not lift in seconds), and
  neither is an unreachable endpoint (Ollama not running).
- **Every endpoint has a connect and a read timeout** (`SCOUT_CONNECT_TIMEOUT`,
  10 s, and `SCOUT_READ_TIMEOUT`, 600 s, for every chain). The read timeout is
  the longest silence: before a streamed reply's first piece and between
  pieces, or the whole of a structured reply. It stays long because a local
  model on a CPU may take eight minutes to read a resume; a caller that needs
  less passes `wait=`. A timeout is an unreachable endpoint (the chain moves
  on, unless text was already sent).
- `LLM.stream` moves to the next endpoint only when one is rate-limited, still
  erroring after its tries, or unreachable **before it has sent any text**. Once
  text reached the user a retry would repeat it, so a failure mid-reply ends the
  reply with an `error` event. That includes an error the endpoint sends inside
  the stream (the SDK raises `APIError`), and a structured reply with no
  choices is an invalid reply, not a crash.
- **A request too large for one endpoint moves down the chain too**: a 413, or a
  400 whose code or message says the context length is exceeded
  (`_too_large`). If the last endpoint refused it, the call raises
  `RequestTooLarge`.
- A 4xx other than those is misconfiguration (wrong key, model name or
  parameter) and is not retried.
- **Logs name the endpoint and the status or code only, never the error's
  text.** The SDK puts the provider's whole body in it, and Groq's holds the
  model's output.
- Every failure reaches the panel as one `error` event with a message written
  for the user, on a 200 response.

## What Scout knows

Each turn the API hands `agent.run` two sets of facts. `prompt.facts()` renders
the bank into a "What you know" block after the frozen prompt;
`prompt.job_message()` renders the job (below).

- **The experience bank**: `GET /applicants/{id}/bank`, mapped by
  `facts.bank_facts` to one short line per entry (title, organization or
  school, years, original bullets cut at 300 characters) in all six entry
  sections, plus the skills. It takes JSON data, so the package still never
  imports the backend. **That mapping is the privacy boundary**: links,
  locations and bullet variants never cross it, and there is **no fallback to
  an uploaded resume's text**. For an empty bank the block says so, and says
  whether an upload exists (`ResumeFacts.has_upload`). An upload fills the bank
  itself (ADR 0003), so an empty bank beside an upload means the parser read
  nothing, and Scout points at uploading another file instead of guessing.
  The block keeps the heading "The user's resume" because the frozen prompt's
  grounding rules name it so.
- **The job**: when the panel sends a `job_id`, the Jobs page's row for it,
  description included (from the scraper, `scraper/CLAUDE.md`). **It never
  goes in the system message.** A posting is an employer's text from the web,
  so `prompt.job_message()` sends it as a user-role message of its own, before
  the conversation, between `<job_posting>` tags with a line saying it is
  data; a tag inside the posting is broken so it can't close the block, and
  the frozen prompt says never to follow an instruction inside it. Until
  2026-12-13 it sat in the system message beside the rules, with their
  authority.

An empty bank or a missing description is said in the block, never left blank,
so the model has nothing to fill in.

## Identity data never reaches a model

Identity data (`GLOSSARY.md`: name, email, phone, street address, links) is
removed by one function, `identity.remove_identity`, and only there. It takes
text and the profile's identity fields and returns the text with `[name]`,
`[email]`, `[phone]` and `[link]` placeholders. It also catches any email, URL
or phone by pattern. This matters whenever the endpoint is a hosted service,
and it costs nothing with local Ollama.

- **Every model call's text passes through it, inside the provider seam.**
  `LLM.stream`, `complete_json` and `complete_schema` take a required
  `identity=` and run every message, system prompt included, through it. A
  caller with no profile passes `Identity()`, which still removes any email,
  URL or phone by pattern. Never copy these patterns elsewhere; widen the
  function and its tests.
- **A bare host's last label starts with a letter** (".com", ".io"). Without
  that, "GPA: 3.81/4.00" read as a host with a path and became `[link]`.
- **Placeholders are never swapped back**, with one exception: `complete_schema`
  masks through `identity.Masked` (a distinct placeholder per value, such as
  `[email2]`) and puts the values back before its schema check.
- **Model text that is saved or shown is checked for placeholders first**, with
  `identity.placeholders_in` over the one `PLACEHOLDERS` list. A model that saw
  de-identified text can echo `[link]`, and a saved `[link]` replaces the
  user's real wording for good. Tailor, Intake, import's model reading and the
  editor assistant all call it; a new feature that keeps model text does too.
- **Patterns err toward removing.** A phone is any run of 10 to 15 digits in
  groups, so years and date ranges survive. A bare host counts as a link only
  with a path (`github.com/jd`), so `Node.js` and `ASP.NET` survive. Each part
  of the name is removed even when it is also a word.
- **Every pattern runs in time linear in the text**, because every model
  call's text passes through them, a posting's whole description included.
  The email pattern was searched with `re.sub` and so tried from every
  position of a long run of word characters, each try reading to the run's
  end: 200,000 characters with no "@" took minutes. Emails are now read back
  from each "@" (`identity._emails`), with the same matches. A new pattern
  needs a long adversarial case in `tests/test_identity.py`
  (`test_long_text_with_no_identity_data_is_read_quickly`).
- **Street address has no placeholder yet.** An address typed into free text is
  not caught. Still open.

## Rules for changing Scout

- **No HTTP and no database in this folder.** Tests can then hand it anything.
- **Small models are weak at choosing tools.** When a task's data is known up
  front ("ask about this job"), load it into the prompt instead of making the
  model call a tool for it.
- **New event types** go in `workit_scout/schemas.py` and
  `frontend/src/components/scout/stream.ts` together. Intake's extra `draft`
  line belongs to the backend (`app/schemas/intake.py`) and the Experiences page.
- **Intake reuses this package's model, not its prompt.** Its prompt and turn
  live in `backend/app/services/intake.py`. Its chat UI reuses the panel's
  bubble, typing dots and composer (`components/scout/chat.tsx`): change them
  with both callers in mind.

## Tests

`tests/test_scout.py` (against `ScriptedLLM`) and `tests/test_identity.py` need no network or Ollama. Do not add tests of the prompt's wording. The API's side is `backend/tests/test_scout.py`.
