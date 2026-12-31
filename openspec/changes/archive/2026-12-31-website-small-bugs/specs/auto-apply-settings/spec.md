## ADDED Requirements

### Requirement: Auto Apply asks when its settings can't be read
The website SHALL skip the Turn On Auto Apply question only when it has read that Auto Apply is already on. When the settings can't be read, it SHALL ask, and the switch SHALL show On only once the server has saved it.

#### Scenario: Settings fail to load
- **WHEN** the user turns Auto Apply on and its settings can't be read
- **THEN** the Turn On Auto Apply question opens, and the switch stays off unless Allow saves it
