## ADDED Requirements

### Requirement: The user's own API key drafts written answers
When the user has saved their own API key, auto-draft SHALL draft written questions with it ahead of any other writer, SHALL count no use against the daily draft limit, and SHALL still never submit the application. On the live site with no key, the server SHALL draft nothing on its own.

#### Scenario: A key is saved
- **WHEN** the user fills a form with an empty written question and has saved an API key
- **THEN** the answer is drafted with that key, typed into its empty box for review, and the daily limit is unchanged

#### Scenario: Live site without a key
- **WHEN** the user fills a form on the live site with no API key and no Claude connected
- **THEN** nothing is drafted and the panel says to connect Claude or ChatGPT or add an API key
