## ADDED Requirements

### Requirement: The desktop app ships for Linux

The desktop app SHALL be packaged for x64 Linux as an AppImage and a `.deb`. Where the desktop has no keyring, it SHALL keep the website's sign-in in memory only and say so.

#### Scenario: No keyring

- **WHEN** the system can't encrypt the sign-in
- **THEN** the app says the applicant signs in again each time, and nothing of the sign-in is written to disk

### Requirement: The desktop window comes back as it was

The desktop app SHALL open its window where it was, maximized if it was closed maximized, and SHALL recover from a crashed page.

#### Scenario: Closed maximized

- **WHEN** the window is closed maximized and the app is opened again
- **THEN** the window opens maximized

#### Scenario: The website's page crashes

- **WHEN** the website's page stops working
- **THEN** the app says so and Open HireLoop loads it again

### Requirement: The desktop tray says when its look failed

The tray SHALL keep the last counts when a look fails and SHALL say the server couldn't be reached, and when it last checked, until a look works.

#### Scenario: The server stops answering

- **WHEN** a look can't reach the server
- **THEN** the menu shows the old counts and "Couldn't reach your server" with the last check's time

## MODIFIED Requirements

### Requirement: The desktop app shows the HireLoop website

The desktop app SHALL show the HireLoop website filling its whole window, with no bar or screen of its own around it, and SHALL keep that view on the website's origin: a link, redirect or new window to any other address SHALL open in the default browser instead. Swiping SHALL be available only as the website offers it.

#### Scenario: The window's contents

- **WHEN** the website is open at any window size
- **THEN** it covers the window's whole content area

#### Scenario: A link to another site

- **WHEN** the applicant clicks a link on the website that leads to another site
- **THEN** the link opens in the default browser and the window stays where it was

#### Scenario: The website doesn't open

- **WHEN** the website's address doesn't load
- **THEN** the app says so and asks for the website's address

### Requirement: The desktop app talks only to the server its user typed

The desktop app SHALL accept an `https://` address anywhere and an `http://` address only for this computer or a private network, SHALL check that the address answers as a HireLoop website before opening it, SHALL follow no redirect in that check, and SHALL hold no sign-in token of its own: the website's cookies are kept encrypted with the system's own store where it has one.

#### Scenario: A server that redirects

- **WHEN** the address answers the check with a redirect
- **THEN** the app refuses the address and opens nothing

#### Scenario: Sign out

- **WHEN** the applicant signs out on the website
- **THEN** the website ends the session as it does in a browser, and the app holds nothing that still signs in

#### Scenario: Change Server

- **WHEN** the applicant picks Change Server
- **THEN** the website's sign-in is cleared here and the app asks for an address

### Requirement: The desktop app says when jobs need the applicant

While signed in, the desktop app SHALL look at the queue's counts in the background, through the website's own sign-in, and show, from its menu bar or tray icon, how many jobs are queued and how many need the applicant. When the number that need the applicant goes up, it SHALL send a notification, unless the applicant turned notifications off. It SHALL NOT notify for jobs that already needed the applicant at its first look after sign-in.

#### Scenario: A job starts to need the applicant

- **WHEN** a queued job's application moves to needs you and the app looks again
- **THEN** a notification says an application needs the applicant, and clicking it opens Auto Apply in the browser

#### Scenario: Nothing new

- **WHEN** the same jobs need the applicant as at the last look
- **THEN** no notification is sent

#### Scenario: Signed out

- **WHEN** the applicant signs out on the website
- **THEN** the tray says signed out and clears the count

### Requirement: The desktop app has a light and a dark theme

The desktop app SHALL offer System, Light and Dark under View > Appearance, SHALL apply the pick to its own page and to the website it shows, and SHALL remember it.

#### Scenario: Dark picked

- **WHEN** the applicant picks Dark
- **THEN** the app and the website inside it draw dark, and still do after a relaunch

## REMOVED Requirements

### Requirement: Swiping in the desktop app fills the auto-apply queue

**Reason**: The window is the website, which has its own version of this.

**Migration**: Use the website's page in the same window.

### Requirement: Desktop statistics come from the applications list

**Reason**: The window is the website, which has its own version of this.

**Migration**: Use the website's page in the same window.

### Requirement: The desktop deck takes the Jobs page's filters

**Reason**: The window is the website, which has its own version of this.

**Migration**: Use the website's page in the same window.

### Requirement: The Swipe screen works with a screen reader

**Reason**: The window is the website, which has its own version of this.

**Migration**: Use the website's page in the same window.
