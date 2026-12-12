## ADDED Requirements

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
