## ADDED Requirements

### Requirement: The desktop app never starts with nothing on screen

A login start that would wait in the tray SHALL show the window when no server is saved, since the tray icon only appears once one is.

#### Scenario: Open at Login after Change Server

- **WHEN** the app starts at login with no server saved
- **THEN** its window shows, asking for the server's address

### Requirement: A page's address connects the desktop app

The connect form SHALL accept the address of any page of a HireLoop website: it checks the address as typed, then the address's origin.

#### Scenario: An address pasted from the browser

- **WHEN** the person enters `https://host/jobs` and the website is at `https://host`
- **THEN** the app connects to `https://host`
