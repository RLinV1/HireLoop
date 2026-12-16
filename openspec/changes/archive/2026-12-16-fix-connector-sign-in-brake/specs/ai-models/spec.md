## ADDED Requirements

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
