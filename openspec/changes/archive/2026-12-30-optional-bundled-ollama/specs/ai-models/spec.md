## ADDED Requirements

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
