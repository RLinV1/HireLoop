## ADDED Requirements

### Requirement: What's New opens from the top bar

The signed-in web app's top bar SHALL show a What's New icon beside Help on
screens at least 640 pixels wide, and the account menu SHALL have a What's New
row at every width. Both SHALL open a panel over the current page that lists
releases, newest first, each with its version, date and at most five short
lines in plain English.

#### Scenario: Opening What's New from the bar

- **WHEN** the user presses the confetti icon on any page
- **THEN** a panel opens with the running release's key changes on top, and closing it returns to the page

#### Scenario: On a phone

- **WHEN** the user opens the account menu on a phone and presses What's New
- **THEN** the same panel opens and its list scrolls
