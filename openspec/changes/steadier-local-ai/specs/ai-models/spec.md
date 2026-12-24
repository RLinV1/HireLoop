## ADDED Requirements

### Requirement: The local model stays close to the facts it is given
HireLoop SHALL ask the stack's own Ollama model at a low temperature with no
presence penalty, unless the endpoint sets its own temperature. It SHALL send
neither setting to a hosted model, unless its endpoint sets a temperature.

#### Scenario: Local AI writes
- **WHEN** a feature asks the stack's own Ollama model
- **THEN** the request carries temperature 0.2 and a presence penalty of 0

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
