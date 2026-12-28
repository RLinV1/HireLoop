## MODIFIED Requirements

### Requirement: Settings shows the Auto Apply choices

The website SHALL show Submit for Me in Settings > Auto Apply, on until the user turns it off, and Submit Without Review, off until the user turns it on. It SHALL save a change at once, and SHALL NOT show a choice about terms boxes. A setting the server cannot read SHALL show an error, never a guessed state.

#### Scenario: A new user opens Auto Apply settings

- **WHEN** a user who never changed them opens Settings > Auto Apply
- **THEN** Submit for Me is on, Submit Without Review is off and there is no terms box switch

#### Scenario: Turning one off keeps the other

- **WHEN** the user turns off Submit for Me
- **THEN** it is saved off and the swipe choice is unchanged
