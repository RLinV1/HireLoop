## ADDED Requirements

### Requirement: Light pages show where a section ends
In the light palette, a line inside a card SHALL hold 1.4:1 or more against the card, and a card's edge SHALL hold 1.65:1 or more against the card and the page. Every tile on Home SHALL have that edge.

#### Scenario: Home in light mode
- **WHEN** a student on the light theme opens Home
- **THEN** each number tile, Top Matches, the profile and Activity has an edge that can be seen against the page

### Requirement: The signed-in top bar switches the theme
The signed-in top bar SHALL have a button to the right of the notifications bell that switches between Light and Dark and keeps the pick. On a phone-width window the button MAY step out, and Appearance in the account menu SHALL still offer System, Light and Dark.

#### Scenario: Switching from the bar
- **WHEN** a student on the light theme presses Use Dark Theme beside the bell
- **THEN** the page turns dark at once and stays dark after a reload
