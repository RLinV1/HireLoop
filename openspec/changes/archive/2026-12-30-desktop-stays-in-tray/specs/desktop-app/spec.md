## ADDED Requirements

### Requirement: Closing the window keeps the desktop app in the tray
While the app has a tray icon, closing its window SHALL leave it running, so the count and the notifications go on. Quit SHALL be in the icon's menu. Starting the app again SHALL open the window.

#### Scenario: The window closes on Windows or Linux
- **WHEN** a person closes the window while a server is saved
- **THEN** the app keeps checking the queue behind its icon

#### Scenario: Started again
- **WHEN** the person starts HireLoop while it runs with no window
- **THEN** the window opens on the website

#### Scenario: No server saved
- **WHEN** a person on Windows or Linux closes the window before a server is saved
- **THEN** the app quits

### Requirement: The website opens again when the server is back
When the website could not open, the app SHALL offer Try Again, and SHALL open the website by itself once a check reaches the server after one that could not.

#### Scenario: The server comes back
- **WHEN** the window says the website couldn't open and a later check reaches the server
- **THEN** the website opens with no press

#### Scenario: Try Again
- **WHEN** the person presses Try Again
- **THEN** the app opens the saved address

## MODIFIED Requirements

### Requirement: The desktop app can open at login
The installed desktop app SHALL offer Open at Login in its tray menu, using the system's own login item. On Mac, Windows and Linux, a start at login with a server saved SHALL wait behind the tray icon without opening the window.

#### Scenario: Turned on
- **WHEN** the applicant ticks Open at Login and later signs in to their computer
- **THEN** HireLoop starts, its background check runs and no window opens until they ask for it
