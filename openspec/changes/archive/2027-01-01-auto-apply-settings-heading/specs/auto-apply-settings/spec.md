## MODIFIED Requirements

### Requirement: Settings shows the Auto Apply choices

The website SHALL show two switches in Settings > Auto Apply: Auto Apply, off until the user allows it, and Submit for Me, on until the user turns it off. The section's title SHALL be the Auto Apply switch's label, so the name and its description appear once. Submit for Me SHALL be saved by Save Changes; Auto Apply SHALL ask its own question to turn on and SHALL turn off at once. Settings SHALL NOT show a choice about terms boxes. A setting the server cannot read SHALL show an error, never a guessed state.

#### Scenario: A new user opens Auto Apply settings

- **WHEN** a user who never changed them opens Settings > Auto Apply
- **THEN** Auto Apply is off, Submit for Me is on and there is no terms box, account or review switch

#### Scenario: Turning one off keeps the other

- **WHEN** the user turns off Submit for Me and saves
- **THEN** it is saved off and the swipe choice is unchanged
