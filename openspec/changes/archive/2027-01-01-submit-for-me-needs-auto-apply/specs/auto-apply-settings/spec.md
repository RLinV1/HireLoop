## MODIFIED Requirements

### Requirement: Settings shows the Auto Apply choices

Settings > Auto Apply SHALL show one button, Enable or Disable, off until the user allows Auto Apply, and one switch, Submit for Me, on until the user turns it off. While Auto Apply is off, it SHALL be grayed out, locked and keep its value. Submit for Me SHALL be saved by Save Changes; Auto Apply SHALL ask its own question to turn on and SHALL turn off at once. Settings SHALL NOT show a choice about terms boxes. A setting the server cannot read SHALL show an error, never a guessed state.

#### Scenario: A new user opens Auto Apply settings

- **WHEN** a user who never changed them opens Settings > Auto Apply
- **THEN** Auto Apply is off, Submit for Me is on and there is no terms box, account or review switch
- **AND** the section's title and description appear once, with an Enable button beside them

#### Scenario: Turning one off keeps the other

- **WHEN** the user turns off Submit for Me and saves
- **THEN** it is saved off and the swipe choice is unchanged

#### Scenario: Auto Apply is off

- **WHEN** Auto Apply is off
- **THEN** Submit for Me is grayed out, shows its saved value and can't be changed
- **AND** it can be changed as soon as the user enables Auto Apply
