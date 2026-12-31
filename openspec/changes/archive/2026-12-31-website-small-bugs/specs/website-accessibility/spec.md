## ADDED Requirements

### Requirement: The intake's draft sheet takes the focus
On a narrow screen, the experience intake's draft sheet SHALL take the keyboard focus when it opens, SHALL close on Escape, and SHALL give the focus back to what opened it when it closes.

#### Scenario: Escape closes the sheet
- **WHEN** the user opens the draft sheet with the keyboard and presses Escape
- **THEN** the sheet closes and the focus is back on the draft's title
