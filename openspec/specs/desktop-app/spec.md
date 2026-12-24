# desktop-app Specification

## Purpose

The Mac and Windows app: the HireLoop website in its HireLoop tab, swiping
on auto-apply matches (right queues, left skips) and statistics on the
applicant's applications. It never fills or submits an application. Notes:
`desktop/CLAUDE.md`.

## Requirements

### Requirement: The desktop app shows the HireLoop website

The Mac and Windows app SHALL show the HireLoop website in its HireLoop tab, and SHALL keep that view on the website's origin: a link, redirect or new window to any other address SHALL open in the default browser instead.

#### Scenario: A link to another site

- **WHEN** the applicant clicks a link on the website that leads to another site
- **THEN** the link opens in the default browser and the HireLoop tab stays where it was

#### Scenario: The website doesn't open

- **WHEN** the website's address doesn't load
- **THEN** the tab says so and asks for the website's address

### Requirement: Swiping in the desktop app fills the auto-apply queue

The desktop app SHALL deal the applicant's auto-apply matches as cards, best first. A right swipe, the check button or the Right arrow key SHALL queue the job for auto apply; a left swipe, the cross button or the Left arrow key SHALL skip it; Undo or the U key SHALL take back the last swipe that changed the job's stage. The app SHALL NOT fill or submit any application.

#### Scenario: Queue and undo

- **WHEN** the applicant presses the Right arrow on a match, then U
- **THEN** the job is queued, then leaves the queue and its card is on top again

#### Scenario: Server unreachable

- **WHEN** the applicant swipes and the server can't be reached
- **THEN** the card comes back on top with a sentence saying the server couldn't be reached

#### Scenario: Date Posted

- **WHEN** the applicant picks Past 3 Days
- **THEN** only matches posted in the last 3 days are dealt, and the choice is kept for the next launch

### Requirement: Desktop statistics come from the applications list

The desktop app SHALL show how many jobs the applicant applied to in total and in the last 7 days, how many are queued and need them, the share that heard back and the share that reached an interview, applications per week for 8 weeks, and the count at each stage. A saved job SHALL count as In progress, as the web app's Tracker shows it, and there SHALL be no Saved row.

#### Scenario: Rates with no applications

- **WHEN** the applicant has applied to nothing
- **THEN** the rates show "None yet" instead of 0%

#### Scenario: A saved job

- **WHEN** the applicant has one job saved and one started
- **THEN** Statistics shows two In progress and no Saved row

### Requirement: The desktop app talks only to the server its user typed

The desktop app SHALL accept an `https://` address anywhere and an `http://` address only for this computer or a private network, SHALL check that the address answers as a HireLoop API before sending a password, SHALL follow no redirect, and SHALL keep the session's tokens out of every web page, encrypted with the system's own store where it has one.

#### Scenario: A server that redirects

- **WHEN** the address answers with a redirect
- **THEN** the app says it didn't answer as a HireLoop API and never sends the password

#### Scenario: Sign out

- **WHEN** the applicant presses Sign out
- **THEN** the session ends on the server, the saved session is deleted and the website's own sign-in is cleared

### Requirement: The desktop app says when jobs need the applicant

While signed in, the desktop app SHALL look at the applicant's applications in the background and show, from its menu bar or tray icon, how many jobs are queued and how many need the applicant. It SHALL look again after a swipe right or its Undo. When the number that need the applicant goes up, it SHALL send a notification, unless the applicant turned notifications off. It SHALL NOT notify for jobs that already needed the applicant at its first look after sign-in.

#### Scenario: A job starts to need the applicant

- **WHEN** a queued job's application moves to needs you and the app looks again
- **THEN** a notification says an application needs the applicant, and clicking it opens Auto Apply in the browser

#### Scenario: Nothing new

- **WHEN** the same jobs need the applicant as at the last look
- **THEN** no notification is sent

#### Scenario: Signed out

- **WHEN** the applicant signs out
- **THEN** the app stops looking and clears the count

#### Scenario: A swipe right changes the queue

- **WHEN** the applicant swipes right or undoes a swipe right, even while a look is already running
- **THEN** the app looks at the applications again after it, so the tray's counts include the change

### Requirement: The desktop deck takes the Jobs page's filters

The desktop app's Swipe deck SHALL offer the Jobs page's Location, Role, Workplace, Job Type, Experience, Salary, Start Date and Sponsors Visas filters beside Date Posted, SHALL deal only matches that pass them, and SHALL remember the choice. Location, Role and Start Date SHALL list what the user's server lists, and a chosen value SHALL stay on screen to turn off even when the server no longer lists it.

#### Scenario: Remote only

- **WHEN** the applicant turns on Workplace: Remote
- **THEN** the deck is dealt again with only remote matches

#### Scenario: Nothing passes

- **WHEN** no match passes the filters
- **THEN** the deck says there are no more matches with these filters

#### Scenario: A place from the server's list

- **WHEN** the applicant opens Filters and picks a place the server lists
- **THEN** the deck is dealt again with only matches in that place

#### Scenario: A minimum pay that no longer fits

- **WHEN** a yearly minimum pay is on and the applicant picks only Internship, which is paid by the hour
- **THEN** the yearly minimum is dropped and Salary offers hourly presets only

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

### Requirement: The desktop app has a light and a dark theme

The desktop app SHALL offer System, Light and Dark under View > Appearance, SHALL apply the pick to its own screens and to the website it shows, and SHALL remember it.

#### Scenario: Dark picked

- **WHEN** the applicant picks Dark
- **THEN** the app's screens and the HireLoop website inside it draw dark, and still do after a relaunch

### Requirement: The desktop deck's cards show the company's logo from the user's server

A card in the desktop app SHALL show the company's logo when the user's HireLoop server keeps an icon for the company's website, and the company's first letter otherwise. The app SHALL fetch logos only from the user's own server, without the session's token, and SHALL ask for each company's logo at most once per session.

#### Scenario: A company the server has an icon for

- **WHEN** the top card's company has a website whose icon the server keeps
- **THEN** the card shows that icon in place of the company's letter

#### Scenario: A company with no icon

- **WHEN** the company has no website, or the server has no icon for it
- **THEN** the card shows the company's first letter

#### Scenario: A logo request carries no token

- **WHEN** the app asks the server for a company's logo
- **THEN** the request has no Authorization header and follows no redirect

### Requirement: The desktop app ships for Linux

The desktop app SHALL be packaged for Linux on x64 as an AppImage and a .deb, with the same screens and rules as on macOS and Windows. On Linux it SHALL keep the session encrypted with the desktop's keyring (a Secret Service such as GNOME Keyring, or KWallet) and SHALL keep it in memory only when no keyring is available. Open at Login SHALL use the desktop's autostart folder.

#### Scenario: Installed from the .deb with a keyring

- **WHEN** the applicant installs the .deb on a desktop with GNOME Keyring and starts HireLoop
- **THEN** the app starts with Chromium's sandbox on and keeps the session in the keyring

#### Scenario: No keyring

- **WHEN** the Linux desktop offers no keyring
- **THEN** the session lasts until the app quits, and the sign-in screen says so

#### Scenario: Open at Login on Linux

- **WHEN** the applicant turns on Open at Login in the tray menu of the installed app
- **THEN** an autostart entry that starts HireLoop is written to the desktop's autostart folder, and turning it off removes it

### Requirement: A desktop card names the posting's site

A card in the desktop app SHALL name the site its application link opens, as the web app's job card does: the hiring system or job site when the host is one HireLoop knows, else "Company Site", and nothing for a link that isn't a web address.

#### Scenario: A Greenhouse posting

- **WHEN** a match's link is on `boards.greenhouse.io`
- **THEN** its card says "Greenhouse" beside when it was posted

### Requirement: Swipe is experimental in the desktop app

The desktop app SHALL show its Swipe tab, its Go menu item and its tray item only while the applicant's Swipe setting (the website's Settings > Experimental Features) is on, and SHALL open on the HireLoop tab when it is off. It SHALL read the setting again when the window comes to the front and when the HireLoop tab is left. A server older than the setting SHALL show Swipe as before.

#### Scenario: Swipe is off

- **WHEN** an applicant whose Swipe setting is off signs in
- **THEN** the HireLoop tab opens and there is no Swipe tab or menu item

#### Scenario: Turned on on the website

- **WHEN** the applicant turns Swipe on in the website's Settings and leaves the HireLoop tab
- **THEN** the Swipe tab and its menu item appear

### Requirement: A desktop swipe takes one card per press

The desktop app SHALL swipe at most one card per key press or click: a held key's repeats SHALL NOT swipe, and a press while the last swiped card is still leaving SHALL be ignored, so no card is queued or skipped before the applicant sees it.

#### Scenario: A held arrow key

- **WHEN** the applicant holds the right arrow on the Swipe tab
- **THEN** only the top card is queued, and the next card is on top

#### Scenario: A double click

- **WHEN** the applicant double-clicks Skip
- **THEN** only the top card is skipped

### Requirement: The desktop window comes back as it was

The desktop app SHALL reopen its window maximized when it was closed maximized, at its last normal size otherwise. When the window's page or the website's page crashes, the app SHALL recover: the window's page loads again still signed in (at most once a minute), and the HireLoop tab says the website stopped and offers to open it again.

#### Scenario: Closed maximized

- **WHEN** the applicant closes the maximized window and opens the app again
- **THEN** the window opens maximized

#### Scenario: The website's page crashes

- **WHEN** the HireLoop tab's page crashes
- **THEN** the tab says the website stopped working, and Open loads it again

#### Scenario: The window's page crashes

- **WHEN** the window's own page crashes
- **THEN** it loads again, still signed in

### Requirement: The desktop tray says when its look failed

When the desktop app's background look at the applications fails, its tray menu SHALL keep the last counts and add a line saying the server couldn't be reached (or couldn't be checked) and when a look last worked. The line SHALL go at the next look that works. With no counts yet, the menu SHALL show only that line, not "Checking your queue…".

#### Scenario: The server stops answering

- **WHEN** a look can't reach the server after an earlier look worked
- **THEN** the menu shows the earlier counts and "Couldn't reach your server · last checked" with that look's time

#### Scenario: The server is back

- **WHEN** a later look works
- **THEN** the failure line goes and the menu shows the new counts

#### Scenario: The first look fails

- **WHEN** the first look after sign-in can't reach the server
- **THEN** the menu says "Couldn't reach your server" instead of "Checking your queue…"

### Requirement: The desktop window's focus looks are held back for 30 seconds

When its window comes to the front, the desktop app SHALL look at the applications and the Swipe setting only if its last such look, or the sign-in, was at least 30 seconds ago, or a swipe or Undo came since, or the last look couldn't reach the server.

#### Scenario: Switching windows often

- **WHEN** the window comes to the front several times within 30 seconds of the last look, with no swipe between
- **THEN** the app makes no calls for it

#### Scenario: A swipe came since

- **WHEN** the applicant swiped and the window comes to the front within 30 seconds
- **THEN** the app looks at both once
