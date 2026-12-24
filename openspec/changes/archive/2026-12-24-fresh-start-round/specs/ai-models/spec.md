## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: A picked model that is not downloaded says so
AI Models SHALL show "In Use" only on an installed model. When the picked model is not installed and another is, it SHALL say the picked model isn't downloaded and AI features can't run.

#### Scenario: The default is missing
- **WHEN** Local AI is on with `qwen3.5:4b` picked and only `qwen3.5:2b` is installed
- **THEN** the page says `qwen3.5:4b` isn't downloaded yet and marks no model "In Use"
