## ADDED Requirements

### Requirement: Help opens from the top bar
The signed-in web app's top bar SHALL show a Help icon beside the bell on
screens at least 640 pixels wide, and the account menu SHALL have a Help row at
every width. Help SHALL explain the site's pages, how to add and connect the
Chrome extension, and how to fill an application.

#### Scenario: Opening Help from Home
- **WHEN** the user presses the ? on Home
- **THEN** `/help` opens with the guides

### Requirement: Home suggests the Chrome extension
On a computer, Home SHALL suggest the extension while the page cannot see it,
and SHALL NOT suggest it in HireLoop's own apps. Dismiss SHALL hide it for good
in that browser.

#### Scenario: No extension
- **WHEN** a user without the extension opens Home in Chrome
- **THEN** Home suggests it, with a button to the Chrome Web Store, or to Help's steps while there is no listing

#### Scenario: Extension connected
- **WHEN** the extension is connected to this site
- **THEN** Home shows no suggestion
