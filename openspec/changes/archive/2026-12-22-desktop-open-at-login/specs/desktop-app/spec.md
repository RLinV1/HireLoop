## ADDED Requirements

### Requirement: The desktop app can open at login

The installed desktop app on a Mac or Windows SHALL offer Open at Login in its tray menu, using the system's own login item. On Windows, a start at login SHALL wait in the notification area without opening the window.

#### Scenario: Turned on

- **WHEN** the applicant ticks Open at Login and later signs in to their computer
- **THEN** HireLoop starts and its background check runs

### Requirement: The Swipe screen works with a screen reader

The desktop app SHALL tell a screen reader each new top card on the Swipe screen once, and SHALL offer every swipe action as a labeled button.

#### Scenario: A new card

- **WHEN** a swipe brings a new card to the top
- **THEN** a screen reader hears its title and company
