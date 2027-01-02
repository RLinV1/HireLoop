# Connect Claude to HireLoop (MCP server)

HireLoop runs an MCP server inside its API, at `<API>/mcp` (by default
`http://localhost:8000/mcp`). Your own Claude app connects to it on your own
Claude plan. **No Anthropic API key is needed**, and HireLoop calls no model
for this: your Claude does the writing, and HireLoop only hands it your data
and keeps what it writes. Ollama stays the built-in option for the
extension's **Autofill with HireLoop AI** button. With **My Claude** as the
writer in Settings > AI Models and Claude connected, a fill sends all the
form's empty written questions to your Claude at once (or one, when you press
that button), and types each answer into its empty box as Claude saves it (`extension/README.md`). An own
API key saved in Settings > AI Models is used first. The live site
(`HIRELOOP_HOSTED`) has no stack model.

## What Claude can do

| Tool | Kind | What it does |
| --- | --- | --- |
| `get_my_profile` | read | Your name, contact details, links, saved Application answers, experience bank (each entry with dates and bullets, then skills) and uploaded resumes. |
| `get_pending_questions` | read | The writing rules, and the forms you sent from the extension (all of a form's empty written questions when you fill it, or one per press of **Autofill with HireLoop AI**) that still wait: the job, the job page's text, and each written question with its id and length limit. Each form carries the resume it attaches. Forms older than 24 hours drop off. `wait_seconds` (at most 45) holds the call until a form arrives. |
| `save_question_answers` | write | Answers to one form's questions, by question id. Each is cleaned and checked ("How answers are kept natural" below). |
| `save_cover_letter` | write | A cover letter for that form's job. It is also saved to the Cover Letters page. |
| `get_pending_tailoring` | read | Tailor runs you started on the Jobs page with My Claude as your writer: the instructions, the posting and your resume's bullets by handle. Runs older than 24 hours drop off. |
| `save_tailored_resume` | write | Claude's rewordings and skill placements for one run. HireLoop checks each against your resume (the truth rule), drops any that adds a fact or loses a number, and saves the job's tailored resume. |
| `get_interviews` | read | Your applications in Interviewing: each job's posting, your experience by handle, and how to prepare. |
| `save_interview_prep` | write | Likely questions for one of them, each with the handles of your experiences that answer it. HireLoop shows your own words, never Claude's. |
| `save_people_to_contact` | write | People Claude's own web search found at a company, each with the page that names them. They show under Possible Connections (`connections.md`). |

Every write tool replaces what it saved before for the same form, job, run or
company, so each one says it is destructive (`destructiveHint`). Claude may ask you
before a save because of it. `backend/tests/test_connector_hints.py` pins every
tool's hints: a new tool goes in one of its lists.

The prompt **Answer my HireLoop questions** (`answer_my_hireloop_questions`)
tells Claude how to work through them: facts only from your profile, the
form's length limits, the job page treated as data, and questions it can't
answer left for you.

The prompt **Tailor my HireLoop resume** (`tailor_my_hireloop_resume`) works
through pending Tailor runs the same way (`tailor_resume.md`, "Tailor with my
Claude").

## How it works with the extension

1. On an application form, press **Fill this page**. Each written
   question's empty box gets an **Autofill with HireLoop AI** button in its
   top right corner.
2. With Claude as the writer, all those questions (up to 40) go to your
   HireLoop as one request, and each button turns into **Stop waiting**. With
   **Answer Written Questions Automatically** off in the extension's
   Settings, a question goes only when you press its button.
3. In Claude, say "Answer my HireLoop questions" (or pick the prompt). The
   note under each box has an **Open Claude** link that puts the phrase in a
   new claude.ai chat; you send it. Say "Keep answering my HireLoop questions"
   instead and Claude waits for your next forms too, until ten waits in a row
   find nothing (about eight minutes) or you stop it.
4. The extension polls your HireLoop and types the answer into the box as
   Claude saves it, with a note under it that HireLoop AI wrote it. Edit it
   yourself.

Nothing is sent until you fill a page, and a form with an answer Claude wrote
is never submitted for you. **Stop waiting** takes that request's questions
back from Claude, and so does closing the page. The extension asks for
no cover letter; write one on the Cover Letters page.

HireLoop can't start Claude: a connection lets Claude call HireLoop, never the
other way round. Only your own API key answers with no chat open.

## How answers are kept natural

- **The rules travel with the questions.** `RULES` in `connector/hireloop.py`
  is in the prompt and in what `get_pending_questions` returns. It was only in
  the prompt once, and typing the phrase in a chat never loads a prompt, so
  Claude wrote with no rules at all.
- **Each form's facts come from the resume it attaches**: the one picked, else
  the one tailored to the job, else the default (`picked_resume.pick`).
- **Every answer and letter is cleaned** (`services/plain_text.py`): hidden
  characters go, and odd spaces, curly quotes, long dashes and bold marks
  become what a person types. Emoji, flags and scripts that need joiners keep
  them. Drafts from an API key or a local model are cleaned too.
- **Every answer is checked** (`auto_apply/checks.py`): machine-sounding words,
  sentences over 30 words, more than two numbers, a number your facts don't
  hold, another employer's name. One that fails is not saved and comes back in
  `rewrite`. Claude may save it with `final` when what was flagged is right.
- **Text from the page is stripped of hidden characters** before Claude reads
  it, so a posting can't carry instructions nobody can see.
- This makes an answer read well. It doesn't promise to pass an AI detector,
  and a question that asks whether AI helped is left for you.

The hidden-character rules are adapted from
[claude-watermark-remover](https://github.com/haidrrrry/claude-watermark-remover)
(MIT, commit `306daa9`, `service/scripts/text_unicode.py`;
`THIRD_PARTY_NOTICES.md`). Only those rules were taken: its rewriting, image,
metadata and server code was not, and nothing of it was run.

## Copy the prompt

Open the HireLoop side panel's Settings, or the web app's Settings > AI
Models. Under **Connect Your AI**, press **Copy Prompt** beside Claude and
paste it into Claude. With HireLoop on top of a page, the panel says to use one of
those instead, so the token never reaches a website. The prompt holds the server address, a new personal
token and what to do in each Claude app. The screen never shows it, since it
holds the token.

- Copying makes the token. It lasts a year. A new prompt's token stops the
  last one, but pressing the button again before you leave copies the same
  prompt. **Revoke** stops the token now. HireLoop keeps only a hash of it.
- The token passes through your Claude chat, so that chat holds it. Revoke it
  if you share the chat.
- The prompt has Claude Code edit its config file and tells it never to put
  the token in a terminal command, where shell history and `ps` could show
  it. A file edit also works the same on Windows, macOS and Linux.
- **ChatGPT** has its own Copy Prompt with no token: it signs in over OAuth.
  It shows only when the server has a public https address.

The two copies of the prompt are
`frontend/src/app/(seeker)/settings/ai/mcp-setup.ts` and
`extension/src/popup/connect-prompt.js`. Change both: `mcp-setup.test.ts`
fails when they differ.

## Claude Code

Paste the prompt. Claude Code adds this to `mcpServers` in `~/.claude.json`,
then you restart it:

```json
{ "hireloop": { "type": "http", "url": "http://localhost:8000/mcp",
                "headers": { "Authorization": "Bearer hl_..." } } }
```

`claude mcp list` should show `hireloop ... Connected`.

**Without a token (OAuth):** `claude mcp add --transport http hireloop
http://localhost:8000/mcp`, then run `/mcp` in Claude Code and pick
`hireloop`. Your browser opens HireLoop's consent page (`/connect/claude`
on the web app); press Allow. This needs `CONNECTOR_LOOPBACK_REDIRECTS=true`
on the API, which the compose stack sets by default. The AWS and Google Cloud
hosts set it to false, so Claude Code there needs a personal token.

On an API reachable over HTTPS (the live site, or a published
`API_PUBLIC_URL`), Claude's **Settings → Connectors → Add custom connector**
signs in through OAuth instead.

## Claude Desktop

Claude Desktop's **Settings → Connectors → Add custom connector** connects
from Anthropic's cloud, so it can't reach a self-hosted
`http://localhost` address. Use a local server instead: open **Settings →
Developer → Edit Config** and add the entry the prompt gives you to
`claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "hireloop": {
      "command": "docker",
      "args": ["exec", "-i", "-e", "HIRELOOP_TOKEN", "hireloop-api-1",
               ".venv/bin/python", "-m", "app.connector.stdio"],
      "env": { "HIRELOOP_TOKEN": "hl_..." }
    }
  }
}
```

The token sits in the `env` object, not in `args`. `-e HIRELOOP_TOKEN` with
no value makes `docker exec` copy the variable from its own environment, so
the token never appears in the process list (`ps`). Never write
`-e HIRELOOP_TOKEN=hl_...` in `args` or on a shell line: it lands in shell
history and `ps`. The config file holds the token, so keep it private.

To run the bridge by hand, put the token in a file only you can read and pass
it with `--env-file`:

```bash
umask 077
printf 'HIRELOOP_TOKEN=hl_...\n' > ~/.hireloop-token.env
docker exec -i --env-file ~/.hireloop-token.env hireloop-api-1 \
  .venv/bin/python -m app.connector.stdio
```

Restart Claude Desktop. `hireloop-api-1` is the API container's name in the
compose stack; check yours with `docker ps` and change it if it differs.
The bridge (`backend/app/connector/stdio.py`) only reads Claude's messages
on stdin, sends each to the MCP server with your token, and writes the
answers back. It uses the Python standard library only, so it also runs
outside Docker: from `backend/`, set `HIRELOOP_TOKEN` (export it from a
`chmod 600` file, not on the command line) and
`HIRELOOP_MCP_URL=http://localhost:8000/mcp`, then run
`uv run python -m app.connector.stdio`.

## Other MCP clients

Any client that speaks Streamable HTTP can use `<API>/mcp` with the header
`Authorization: Bearer <token>`. ChatGPT signs in over OAuth instead (below). A client that only starts local commands
can use the stdio bridge above.

## Settings (API)

| Setting | Default | Use |
| --- | --- | --- |
| `CONNECTOR_API_URL` | `http://localhost:8000` | The address shown for the MCP server and the OAuth issuer. Compose sets it from `API_PUBLIC_URL`. |
| `CONNECTOR_WEB_URL` | `http://localhost:3000` | Where the OAuth consent page is. |
| `CONNECTOR_LOOPBACK_REDIRECTS` | `false` (compose: `true`) | Lets Claude Code's OAuth sign-in come back to `http://localhost/callback`. Turn it off if people you don't trust can reach your API. |
| `CONNECTOR_LEGACY_TOOLS` | `false` | Also offers the batch-apply tools inherited from WorkIt (`get_next_application` and the rest). They read a queue only WorkIt's own extension fed, so HireLoop leaves them off; the test suite turns them on to keep their tests. |

## ChatGPT

ChatGPT connects over OAuth, as Claude's custom connectors do, with no token.
It needs a HireLoop API it can reach from the internet (the live site, or
your own server with a public HTTPS address); it cannot open `localhost`.
In ChatGPT, turn on developer mode, add a connector with the server URL
(`<API>/mcp`) and OAuth, then sign in to HireLoop and press Allow on the
consent page, which names ChatGPT. The API registers ChatGPT's callbacks
(`https://chatgpt.com/connector_platform_oauth_redirect` and
`https://chatgpt.com/connector/oauth/<id>`) and no look-alike of them
(`backend/CLAUDE.md`, "The connector"). Tested against the MCP SDK's own
client signing in as ChatGPT does (`tests/test_connector.py`); a real
ChatGPT sign-in has not been run yet.

## Security notes

- Every MCP call carries a token; tokens reach `/mcp` only. Every other
  route still takes a Supabase session.
- Each tool reads and writes only the token owner's rows.
- The job page's text is untrusted. Claude gets it as data, and the prompt
  says to ignore instructions inside it. Claude still sees your contact
  details through `get_my_profile`, since it writes as you; only connect a
  Claude you trust with them.
- The API binds to `127.0.0.1` in the compose stack. Publishing it needs
  HTTPS (`selfhost/README.md`).

## Code

`backend/app/connector/hireloop.py` (tools and prompt),
`personal.py` (tokens), `stdio.py` (bridge), `server.py` (the MCP server and
its OAuth), `backend/app/routers/claude_requests.py` (the extension's
routes), table `claude_requests`. Extension: `src/content/panel.js`
(`claudeBox`), `src/content/main.js`, `src/background.js`,
`src/popup/`. Tests: `backend/tests/test_hireloop_mcp.py`,
`extension/test/panel.test.js`.
