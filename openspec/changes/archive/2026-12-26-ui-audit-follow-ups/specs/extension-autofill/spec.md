## ADDED Requirements

### Requirement: The extension follows the computer's theme
The panel, its Settings and its sign-in form SHALL draw dark when the computer is set to dark and light otherwise. Words SHALL hold 4.5:1 against what they sit on in both.

#### Scenario: A dark computer
- **WHEN** the panel opens on a computer set to dark
- **THEN** it draws dark, in the side panel and on top of the page

### Requirement: The panel's fold and close buttons are easy to press
The fold and close buttons SHALL be at least 44 by 44 pixels.

#### Scenario: Closing the panel
- **WHEN** the panel shows on top of a page
- **THEN** its fold and close buttons are each 44 pixels wide and tall
