# ai-models Specification

## Purpose

How a user picks where HireLoop's AI runs (Settings > AI Models): the local
Ollama model for each task, and what the page tells the user about it.
Design notes: `docs/ai-models.md`.

## Requirements

### Requirement: Resume reading model choice
The system SHALL let a user choose the local model that reads uploaded
resumes, from any model the stack's Ollama has installed, or the same model
as every other AI feature.

#### Scenario: Pick a custom model
- **WHEN** the user picks `my-reader:latest`, which Ollama has installed
- **THEN** every resume reading asks `my-reader:latest`, and other AI features keep the main model

#### Scenario: Model not installed
- **WHEN** the user picks a model Ollama does not have
- **THEN** the API answers 409 "Download the model first." and nothing changes

#### Scenario: Back to the main model
- **WHEN** the user picks "Same as the main model"
- **THEN** resume reading uses the stack's chosen model again

### Requirement: Who read the resume is shown
The system SHALL tell the user whether AI or the rules read each resume, with
the model's name or the reason the rules read it.

#### Scenario: AI read it
- **WHEN** the model's reading is saved
- **THEN** the note says "Read with AI (<model>)."

#### Scenario: The rules read it
- **WHEN** no model answered
- **THEN** the note says "Read by rules only, because no AI model answered. Check Settings > AI Models."

### Requirement: General model advice
The AI Models page SHALL give model-size advice by hardware tier, not for the
one machine the API runs on.

#### Scenario: Advice text
- **WHEN** the user opens Settings > AI Models
- **THEN** "Which should I use?" names Light, Standard and Strong by memory, with no figure read from the server

### Requirement: Local AI is off until turned on
The system SHALL keep Local AI (the stack's Ollama) off until a user turns it
on in Settings > AI Models, and no AI feature SHALL ask the stack's Ollama
while it is off.

#### Scenario: A new stack
- **WHEN** a user opens Settings > AI Models on a new stack
- **THEN** the page says Local AI is off, what turning it on does, and shows a Turn On Local AI button, and no model list

#### Scenario: Turning it on
- **WHEN** the user presses Turn On Local AI
- **THEN** the switch is saved for the whole stack, and the page shows Ollama's state, the models to download and pick, and a Turn Off Local AI button

#### Scenario: An AI feature while it is off
- **WHEN** a feature asks for the local model while Local AI is off and no hosted model is set
- **THEN** it gets "offline" at once, and resume reading falls back to the rules

#### Scenario: A stack that already used a model
- **WHEN** the migration runs on a stack where a local model was already picked
- **THEN** Local AI is on

### Requirement: Say why no model can be picked
With Local AI on, the AI Models page SHALL tell the user why no model can be
picked, and how to fix it, when Ollama does not answer or has no model
installed.

#### Scenario: The stack's Ollama is not running
- **WHEN** the API cannot reach Ollama at the stack's own `http://ollama:11434`
- **THEN** the page says no model can be picked until Ollama runs and shows the command that starts the `ollama` service

#### Scenario: Ollama elsewhere is not running
- **WHEN** the API cannot reach Ollama at another `OLLAMA_URL`
- **THEN** the page says to start Ollama on that computer, or to clear `OLLAMA_URL` to use the stack's own

#### Scenario: No model installed
- **WHEN** Ollama answers and has no model installed
- **THEN** the page says there is nothing to pick yet and offers one Download button for the suggested model

### Requirement: Local model room and time
The system SHALL run the stack's Ollama with a context window that fits its largest prompts, and SHALL give a resume reading on the stack's Ollama enough time on a CPU before falling back to the rules.

#### Scenario: A long resume fits
- **WHEN** a 16-role resume is read on the stack's Ollama
- **THEN** the reply is not cut off by a 4,096-token context

#### Scenario: Unset wait scale on the stack's Ollama
- **WHEN** `RESUME_MODEL_WAIT_SCALE` is unset and the reading model is the stack's Ollama
- **THEN** the reading waits twelve times the hosted wait before the rules read the resume

#### Scenario: A set wait scale wins
- **WHEN** `RESUME_MODEL_WAIT_SCALE` is 3
- **THEN** every reading model waits three times as long

### Requirement: Professional local cover letters
The system SHALL lay out a cover letter the local model writes like a professional template, around a body of 300 to 400 words.

#### Scenario: The letter's frame
- **WHEN** the local model writes a letter for a job at Initech
- **THEN** the saved letter opens with the user's name and contact line, the date, "Hiring Manager" and Initech, then "Dear Hiring Manager,", and ends with "Sincerely," and the user's name, each once

#### Scenario: A short body is asked for again
- **WHEN** the model's body is under 250 words
- **THEN** the model is asked once more and the body nearer the range is kept

#### Scenario: The user's word limit
- **WHEN** the user sets a word limit of 150 on the letter
- **THEN** the model is told never to go over 150 words, and a body more than a tenth over it is asked for once more

### Requirement: The live site has no Local AI
When `HIRELOOP_HOSTED` is on, the server SHALL treat Local AI as off, SHALL refuse to turn it on, pick its model or download models, and Settings > AI Models SHALL offer only the user's own Claude or ChatGPT through MCP and the user's own API key.

#### Scenario: Turning on Local AI on the live site
- **WHEN** a user on the live site asks to turn on Local AI
- **THEN** the server refuses with a message that points to Claude, ChatGPT or an own API key

#### Scenario: Self-hosted stack
- **WHEN** `HIRELOOP_HOSTED` is off
- **THEN** Local AI works as before

### Requirement: The user's own API key is stored sealed
A user SHALL be able to save one Anthropic or OpenAI API key. The server SHALL check it with the provider before saving, SHALL store it encrypted, and SHALL never log it or return it; it SHALL show only the provider, the key's last four characters and the model it drafts with.

#### Scenario: Saving a working key
- **WHEN** the user saves a key the provider accepts
- **THEN** it is stored sealed and the page shows the provider, its last four characters and the model

#### Scenario: A key the provider turns down
- **WHEN** the provider refuses the key
- **THEN** nothing is saved and the page says the provider turned it down

#### Scenario: Removing the key
- **WHEN** the user removes the key
- **THEN** the sealed key is deleted

### Requirement: ChatGPT signs in to the MCP connector
The connector's OAuth server SHALL register ChatGPT's own callbacks (`https://chatgpt.com/connector_platform_oauth_redirect` and `https://chatgpt.com/connector/oauth/<id>`) as it does Claude's, and SHALL refuse any redirect URI that only looks like them. The consent page SHALL name ChatGPT when the code goes back to chatgpt.com.

#### Scenario: ChatGPT connects
- **WHEN** ChatGPT registers with its per-connection callback and the student presses Allow
- **THEN** ChatGPT gets a token and reaches the MCP server

#### Scenario: A look-alike callback
- **WHEN** a client registers `https://chatgpt.com.evil.example/connector/oauth/abc` or a ChatGPT callback with a query or fragment
- **THEN** the registration is refused

### Requirement: Unfinished connector registrations never lock students out
HireLoop SHALL keep accepting new Claude and ChatGPT connections when its
client list is full of clients that signed no one in. At the cap it SHALL drop
clients registered more than ten minutes ago that hold no live token and no
open sign-in, and SHALL keep every client a student connected.

#### Scenario: The list fills with registrations nobody finished
- **WHEN** the client list is full and the oldest clients never signed anyone in
- **THEN** a new registration succeeds and those clients are removed

#### Scenario: A student's connection survives
- **WHEN** the list is full and one client holds a student's live token
- **THEN** that client stays and the student's Claude keeps working

### Requirement: One address can start connector setups only so often
HireLoop SHALL limit how often one address can register a connector client
and start a connector sign-in, and SHALL answer 429 with a Retry-After header
past that limit, while leaving room for many students who set up Claude or
ChatGPT through the same assistant's servers.

#### Scenario: A burst of registrations from one address
- **WHEN** one address registers more clients in an hour than the limit allows
- **THEN** the next registration is refused with 429 and a Retry-After

#### Scenario: A student connects Claude
- **WHEN** a student sets up Claude once, retrying a few times
- **THEN** every registration and sign-in start goes through

### Requirement: A student holds one personal token even when two are made at once
Making a personal MCP token SHALL leave the student with exactly one live personal token, even when two are made at the same moment. Making a student's first personal token SHALL succeed when another student makes theirs at the same moment.

#### Scenario: Two tokens made at once
- **WHEN** a student makes two personal tokens at the same moment
- **THEN** one stays live and the other is revoked

#### Scenario: The first tokens ever made at once
- **WHEN** the first two personal tokens are made at the same moment
- **THEN** neither request fails

### Requirement: The local model stays close to the facts it is given
HireLoop SHALL ask the stack's own Ollama model at a low temperature with a
presence penalty of 1.5, unless the endpoint sets its own temperature. It SHALL send
neither setting to a hosted model, unless its endpoint sets a temperature.

#### Scenario: Local AI writes
- **WHEN** a feature asks the stack's own Ollama model
- **THEN** the request carries temperature 0.2 and a presence penalty of 1.5

#### Scenario: A hosted model
- **WHEN** a feature asks a hosted model whose endpoint sets no temperature
- **THEN** the request carries no temperature and no presence penalty

### Requirement: Tailoring keeps the numbers a bullet shows
A tailored bullet SHALL hold every number its bullet shows; a small one may be
spelled out. When a rewording loses one, HireLoop SHALL leave the bullet as it was.

#### Scenario: A lost result
- **WHEN** the model rewords "Cut page load time by 40%" without the 40
- **THEN** the tailored resume keeps "Cut page load time by 40%"

#### Scenario: A number in a tool's name
- **WHEN** the model rewords "Moved uploads to S3" without the 3
- **THEN** the numbers check does not drop it

### Requirement: A picked model that is not downloaded says so
AI Models SHALL show "In Use" only on an installed model. When the picked model is not installed and another is, it SHALL say the picked model isn't downloaded and AI features can't run.

#### Scenario: The default is missing
- **WHEN** Local AI is on with `qwen3.5:4b` picked and only `qwen3.5:2b` is installed
- **THEN** the page says `qwen3.5:4b` isn't downloaded yet and marks no model "In Use"

### Requirement: A local model gets time to load
A resume reading by the stack's Ollama SHALL wait twelve times a hosted model's time when `RESUME_MODEL_WAIT_SCALE` is unset or 1, so a model that must load first can still answer.

#### Scenario: An early setup file
- **WHEN** `selfhost/.env` holds `RESUME_MODEL_WAIT_SCALE=1` and Local AI is on
- **THEN** a one-page resume gets 2 minutes for each model try, not 10 seconds

### Requirement: The live site's writing goes to the connected AI
When `HIRELOOP_HOSTED` is on, Tailor My Resume and Write Cover Letter SHALL leave the work for the user's own Claude or ChatGPT, whatever writer is saved, and SHALL say what to tell it and where to connect it. Tailor SHALL read the posting's keywords without a model there.

#### Scenario: A cover letter on the live site
- **WHEN** a user who never picked a writer presses Write Cover Letter
- **THEN** a waiting letter is made for their Claude or ChatGPT

#### Scenario: Tailoring on the live site
- **WHEN** a user tailors a resume to a posting nobody has tailored to before
- **THEN** the keywords show and the run waits for their Claude or ChatGPT

#### Scenario: A self-hosted stack whose model is down
- **WHEN** the live-site setting is off and the local model does not answer
- **THEN** the user is told so, as before

### Requirement: One copied prompt connects Claude
Settings > AI Models and the extension panel's Settings SHALL each offer one Copy Prompt button for Claude. It SHALL copy a prompt that holds the server address, a personal token and the steps for each Claude app. The screen SHALL NOT show the prompt or the token. The prompt SHALL tell Claude Code to edit its config file and never to put the token in a terminal command, and a Claude Desktop entry SHALL pass the token in `env`, never in `args`.

#### Scenario: Copy the prompt
- **WHEN** a student presses Copy Prompt beside Claude
- **THEN** a token is made, the whole prompt is on the clipboard, and neither shows on the screen

#### Scenario: Press again
- **WHEN** the student presses Copy Prompt again before leaving the screen
- **THEN** the same prompt is copied and its token keeps working

#### Scenario: The token was stopped elsewhere
- **WHEN** another screen replaced or revoked the token and the student presses Copy Prompt again
- **THEN** a new token is made and the new prompt is copied

#### Scenario: A server with a public https address
- **WHEN** the server has a public https address
- **THEN** the prompt sends the Claude app to Add custom connector and names no Docker command

### Requirement: One copied prompt connects ChatGPT
The same two screens SHALL offer a Copy Prompt button for ChatGPT that copies the server address and the steps to connect, with no token. On a server without a public https address they SHALL say why instead of showing the button.

#### Scenario: Copy ChatGPT's prompt
- **WHEN** a student presses Copy Prompt beside ChatGPT
- **THEN** the prompt is copied and no token is made

#### Scenario: A server on this computer
- **WHEN** the server's address is on localhost
- **THEN** the ChatGPT row says it needs a server with a public https address

### Requirement: The bundled Ollama starts only when asked for
The self-hosted stack SHALL NOT download or start its `ollama` service unless the operator turns on the `local-ai` Compose profile or starts the service by name. The README and Settings > AI Models SHALL say how.

#### Scenario: A first start
- **WHEN** an operator starts the stack with the default settings
- **THEN** the Ollama image is not downloaded and every other service runs

#### Scenario: Local AI wanted
- **WHEN** an operator sets `COMPOSE_PROFILES=local-ai` in `selfhost/.env` and starts the stack
- **THEN** the `ollama` service starts with it

#### Scenario: Turned on in Settings while Ollama is not running
- **WHEN** a person turns on Local AI and the stack's `ollama` service is not running
- **THEN** the page shows the command that starts it and the setting that starts it every time
