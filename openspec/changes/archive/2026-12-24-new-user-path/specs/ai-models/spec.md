## ADDED Requirements

### Requirement: A local model gets time to load
A resume reading by the stack's Ollama SHALL wait twelve times a hosted model's time when `RESUME_MODEL_WAIT_SCALE` is unset or 1, so a model that must load first can still answer.

#### Scenario: An early setup file
- **WHEN** `selfhost/.env` holds `RESUME_MODEL_WAIT_SCALE=1` and Local AI is on
- **THEN** a one-page resume gets 2 minutes for each model try, not 10 seconds
