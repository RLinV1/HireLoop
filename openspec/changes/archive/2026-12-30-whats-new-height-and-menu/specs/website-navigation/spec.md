## MODIFIED Requirements

### Requirement: Help opens from the top bar
The signed-in web app's top bar SHALL show a Help icon beside the bell on
screens at least 640 pixels wide, and the slide-out menu on screens under 768
pixels SHALL have a Help row at its foot. The account menu SHALL NOT have a
Help row. Help SHALL explain the site's pages, how to add and connect the
Chrome extension, and how to fill an application.

#### Scenario: Opening Help from Home
- **WHEN** the user presses the ? on Home
- **THEN** `/help` opens with the guides

#### Scenario: Opening Help on a phone
- **WHEN** the user opens the slide-out menu on a phone and presses Help
- **THEN** the menu closes and `/help` opens

### Requirement: What's New opens from the top bar

The signed-in web app's top bar SHALL show a What's New icon beside Help on
screens at least 640 pixels wide, and the slide-out menu on screens under 768
pixels SHALL have a What's New row at its foot. Both SHALL open a window over
the current page. It SHALL list the releases, newest first, by date and headline
beside the picked release: its date, version and at most five short lines in
plain English, the first as its headline.

#### Scenario: The account menu

- **WHEN** the user opens the account menu at any width
- **THEN** it has no What's New row

#### Scenario: The window's height

- **WHEN** What's New opens on a screen with the room
- **THEN** the window is 640 pixels tall and shows the newest release

#### Scenario: Opening What's New from the bar

- **WHEN** the user presses the confetti icon on any page
- **THEN** the window opens on the newest release's key changes, and closing it returns to the page

#### Scenario: Reading an earlier release

- **WHEN** the user presses an earlier release in the list
- **THEN** that release's key changes take the newest one's place

#### Scenario: On a phone

- **WHEN** the user opens the slide-out menu on a phone and presses What's New
- **THEN** the menu closes and the same window opens with the list under the picked release
