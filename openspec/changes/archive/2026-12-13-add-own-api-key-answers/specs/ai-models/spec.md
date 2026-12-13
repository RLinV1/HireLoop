## ADDED Requirements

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
