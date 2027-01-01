# desktop-app Specification

## Purpose

The Mac, Windows and Linux app: the HireLoop website filling its own window,
plus a tray icon, notifications and Open at Login. It never fills or submits
an application. Notes: `desktop/CLAUDE.md`.

## Requirements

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

### Requirement: The desktop app finds text on the page
Edit > Find SHALL open a bar above the website that searches the page shown, says which match is marked and how many there are, and goes to the next and the previous one. Escape or Done SHALL close it and give the website the whole window again.

#### Scenario: Text on the page
- **WHEN** a person presses Cmd+F or Ctrl+F and types a word on the page
- **THEN** a match is marked and the bar shows its number and the count

#### Scenario: Text not on the page
- **WHEN** the page doesn't hold the typed text
- **THEN** the bar says there are no matches

#### Scenario: Done
- **WHEN** the person presses Escape
- **THEN** the bar closes and the website fills the window

### Requirement: The desktop app talks only to the server its user typed

The desktop app SHALL accept an `https://` address anywhere and an `http://` address only for this computer or a private network, SHALL check that the address answers as a HireLoop website before opening it, SHALL follow no redirect in that check, and SHALL hold no sign-in token of its own: the website's cookies are kept encrypted with the system's own store where it has one. Leaving a website SHALL end its session there before its cookies are cleared.

#### Scenario: A server that redirects

- **WHEN** the address answers the check with a redirect
- **THEN** the app refuses the address and opens nothing

#### Scenario: Sign out

- **WHEN** the applicant signs out on the website
- **THEN** the website ends the session as it does in a browser, and the app holds nothing that still signs in

#### Scenario: Change Server

- **WHEN** the applicant picks Change Server
- **THEN** the app asks the website to end the session at the server, clears the website's sign-in here and asks for an address

### Requirement: The desktop app opens on the last page
The desktop app SHALL remember the path of the last page of the applicant's own on the website and open it at the next start. It SHALL never remember a sign-in, session, saved password or admin page, nor anything after `?` or `#` in an address, and SHALL forget the page on sign-out and Change Server.

#### Scenario: Still signed in
- **WHEN** a person quits the app on their Applications page and starts it again while signed in
- **THEN** the app opens on Applications

#### Scenario: Signed out
- **WHEN** the person signs out
- **THEN** the page is forgotten and the next start opens as before

#### Scenario: The page is gone
- **WHEN** the website answers the remembered page with an error
- **THEN** the app opens Home

### Requirement: The desktop app works with a website served under a path
For a website served under a path, such as `https://host/hireloop`, the desktop app SHALL read each page's path under that path, one whole segment at a time, for the last page and for noticing a sign-in or sign-out. A remembered page SHALL open only on the website's own origin and under its path.

#### Scenario: The last page under a path
- **WHEN** a person quits the app on `https://host/hireloop/applications` and starts it again while signed in
- **THEN** the app opens `https://host/hireloop/applications`

#### Scenario: Signed out under a path
- **WHEN** the applicant signs out on the website at `https://host/hireloop`
- **THEN** the tray says signed out at once

#### Scenario: A page that would leave the path
- **WHEN** the remembered page has a segment that reads as `..`, such as `%2e%2e`
- **THEN** it is not opened, and the app opens as before

### Requirement: Plain http works for a single-word home server name
The desktop app SHALL count a single-word server name, such as "nas" or "hireloop", as a private network: `http://` to it is accepted, and the name typed with no scheme gets `http://`. A single word that is only a number, or a hexadecimal one, SHALL NOT count, since it can be a public address.

#### Scenario: A home server's name
- **WHEN** the user enters "nas:3000"
- **THEN** the address becomes "http://nas:3000"

#### Scenario: A number that is a public address
- **WHEN** the user enters "http://134744072", which is 8.8.8.8
- **THEN** it is refused and `https://` is asked for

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

### Requirement: The desktop app can open at login
The installed desktop app SHALL offer Open at Login in its tray menu, using the system's own login item. On Mac, Windows and Linux, a start at login with a server saved SHALL wait behind the tray icon without opening the window.

#### Scenario: Turned on
- **WHEN** the applicant ticks Open at Login and later signs in to their computer
- **THEN** HireLoop starts, its background check runs and no window opens until they ask for it

### Requirement: The desktop app has a light and a dark theme

The desktop app SHALL offer System, Light and Dark under View > Appearance, SHALL apply the pick to its own page and to the website it shows, and SHALL remember it.

#### Scenario: Dark picked

- **WHEN** the applicant picks Dark
- **THEN** the app and the website inside it draw dark, and still do after a relaunch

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

The tray SHALL keep the last counts when a look fails and SHALL say the server couldn't be reached, and when it last checked, until a look works. While looks can't reach the server it SHALL look again after 1, 2, then 5 minutes, and every ten minutes again once one works.

#### Scenario: The server stops answering

- **WHEN** a look can't reach the server
- **THEN** the menu shows the old counts and "Couldn't reach your server" with the last check's time

#### Scenario: The network comes back

- **WHEN** looks have failed to reach the server and the network comes back
- **THEN** the next look, at most 5 minutes later, clears the line without the window coming forward, and later looks are ten minutes apart

### Requirement: Email links open in the mail app
The desktop app SHALL open a `mailto:` link in the system's mail app when it holds an address and only to, cc, bcc, subject and body fields. It SHALL keep every other scheme that is not http or https blocked.

#### Scenario: An email link
- **WHEN** the applicant clicks an email link on the website
- **THEN** the system's mail app opens and the window stays where it was

#### Scenario: An email link that names a file
- **WHEN** a link asks the mail app to attach a file from the computer
- **THEN** nothing opens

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
