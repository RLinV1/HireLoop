## ADDED Requirements

### Requirement: What's New opens from the top bar

The signed-in web app's top bar SHALL show a What's New icon beside Help on
screens at least 640 pixels wide, and the account menu SHALL have a What's New
row at every width. Both SHALL open a small window over the current page. It
SHALL list the releases, newest first, by date and headline beside the picked
release, which shows its date, version and at most five short lines in plain
English, the first as its headline. It SHALL open on the newest release.

#### Scenario: Opening What's New from the bar

- **WHEN** the user presses the confetti icon on any page
- **THEN** the window opens on the newest release's key changes, and closing it returns to the page

#### Scenario: Reading an earlier release

- **WHEN** the user presses an earlier release in the list
- **THEN** that release's key changes take the newest one's place

#### Scenario: On a phone

- **WHEN** the user opens the account menu on a phone and presses What's New
- **THEN** the same window opens with the list under the picked release
