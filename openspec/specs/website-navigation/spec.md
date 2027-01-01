# website-navigation Specification

## Purpose

Lets an applicant reach every part of the web app from a short sidebar, and see
where they stand on Home.

## Requirements

### Requirement: The sidebar has one row per section

The signed-in web app's sidebar SHALL show Home, Jobs, Auto Apply, Tracker, Documents, Experiences, Passwords and Profile. Jobs and Companies SHALL be tabs of one section, and Resumes, Cover Letters and Application Info SHALL be tabs of Documents. Each page SHALL keep its own address.

#### Scenario: Opening Companies

- **WHEN** the user opens Jobs and presses the Companies tab
- **THEN** the companies list opens at `/companies` and the sidebar's Jobs row stays lit

#### Scenario: Opening Experiences

- **WHEN** the user presses Experiences in the sidebar
- **THEN** the experiences open at `/experiences` and the sidebar's Experiences row is lit

#### Scenario: Opening Application Info

- **WHEN** the user opens Documents and presses the Application Info tab
- **THEN** it opens at `/auto-apply/info` and the sidebar lights Documents, not Auto Apply

#### Scenario: Opening Profile

- **WHEN** the user presses Profile in the sidebar
- **THEN** the profile opens at `/profile` and the sidebar's Profile row is lit

### Requirement: Home shows the profile

Home SHALL show the applicant's photo, name, headline, email, phone, location, newest school, LinkedIn and latest experience, and no other profile details, with an Edit button that opens the profile. A missing one SHALL show as a link to add it. While a phone, a location, a link, work authorization or visa sponsorship is missing, the card SHALL say Unfinished with how many are left, linked to the first of them.

#### Scenario: Editing from Home

- **WHEN** the user presses Edit on Home's profile card
- **THEN** the Profile page opens

#### Scenario: The profile can't be read

- **WHEN** the profile fails to load
- **THEN** the card says so and the rest of Home still shows

#### Scenario: No education saved

- **WHEN** a user with no school in their experiences opens Home
- **THEN** the card shows Add Education, which opens Experiences

#### Scenario: Experiences can't be read

- **WHEN** the user's experiences fail to load
- **THEN** the card leaves those lines out and never calls them missing

#### Scenario: Only work authorization is missing

- **WHEN** a user who has answered everything but work authorization presses the count beside Unfinished
- **THEN** the profile opens at Work Authorization

### Requirement: Home reminds the user to finish their profile

While a phone, a location, a link, work authorization or visa sponsorship is missing, Home SHALL show a one-line reminder at its top that says the profile is unfinished, with Finish, Remind Me Later and Never Show. Remind Me Later SHALL hide it for 3 days. Never Show SHALL hide it for as long as the browser allows. Voluntary questions SHALL NOT count. An answer that could not be read SHALL NOT be called missing.

#### Scenario: A new account

- **WHEN** a user who has just signed up opens Home with no phone number saved
- **THEN** the reminder shows, and Finish opens the profile

#### Scenario: Never again

- **WHEN** the user presses Never Show, signs out and signs in on the same browser
- **THEN** the reminder stays hidden, and the profile card still says Unfinished

### Requirement: Tabs that head a page look like separate tabs

A row of tabs that heads a page SHALL show a divider between tabs, a line under the row, and a bar under the open tab, with nothing covering them.

#### Scenario: The Jobs page

- **WHEN** the user opens Jobs
- **THEN** Jobs and Companies show with a divider between them and a bar under Jobs

### Requirement: The landing page's phone menu opens under the bar
On a phone the landing page's menu SHALL open straight under the top bar, which keeps its logo and a button that closes the menu. The bar SHALL fit a window 320 pixels wide. On an invite-only site a phone's bar SHALL have no Join the Waitlist button; the page itself has it.

#### Scenario: Opening the menu
- **WHEN** a visitor presses Menu on a phone
- **THEN** the list opens under the bar, the page behind it dims, and the same button closes it

#### Scenario: A small phone
- **WHEN** an invite-only site's landing page opens in a window 320 pixels wide
- **THEN** the logo and Menu are both whole, and Join the Waitlist is in the page below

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

### Requirement: Home does not promote the apps
Home SHALL NOT show a card or suggestion for the desktop app or the Chrome extension. The landing page offers both.

#### Scenario: Opening Home without the extension
- **WHEN** a signed-in person without the extension or the desktop app opens Home
- **THEN** Home shows no suggestion for either

### Requirement: Old desktop app addresses open the Download page
The website SHALL have no separate Desktop App page. `/desktop` and the older addresses for it SHALL redirect to `/download`, which offers the newest release's installers for Mac, Windows and Linux.

#### Scenario: An old address
- **WHEN** a person opens `/desktop` or `/auto-apply/desktop`
- **THEN** the Download page opens

### Requirement: What's New opens from the top bar

The signed-in web app's top bar SHALL show a What's New icon beside Help on
screens at least 640 pixels wide, and the slide-out menu on screens under 768
pixels SHALL have a What's New row at its foot. Both SHALL open a window over
the current page. It SHALL list the releases, newest first, by date and headline
beside the picked release: its date, version and at most five changes in plain
English, each a title and what it does, then its bug fixes.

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

### Requirement: Home puts matches beside the profile and activity below

On a computer, Home SHALL show its numbers, then top matches beside a profile card of the same height, then activity across the full width. It SHALL show five top matches, and up to eight where the window is tall enough to show them and activity without scrolling. Beside the profile, a match row SHALL be at least 96 pixels tall.

#### Scenario: A computer window
- **WHEN** an applicant with five matches opens Home in a page area 1280 pixels wide
- **THEN** all five matches show beside the profile, the two cards end at the same height, and activity is under both

### Requirement: Home's activity shows a readable year

Home's activity SHALL show its chart above a row of four numbers. The chart SHALL show as many recent weeks, ending today, as fit with each day at least about 12 pixels wide, up to a year. Its numbers SHALL cover the whole year.

#### Scenario: A computer
- **WHEN** Home opens in a page area 1280 pixels wide
- **THEN** the chart shows the whole year across the card, with the four numbers under it

#### Scenario: A phone
- **WHEN** Home opens on a phone 390 pixels wide
- **THEN** the chart shows about the last 26 weeks, and Past Year still counts every application of the year

### Requirement: Keyboard shortcuts on job lists and the Tracker
The Jobs page, search results and the Tracker SHALL move between cards with J and K, go to the search field with / and list the keys with ?. On jobs, S SHALL save, A SHALL open Apply and X SHALL mark Not Interested. They SHALL do nothing while the user types or has a menu or dialog open. The user SHALL be able to turn them off. A SHALL never queue a job.

#### Scenario: Save a job from the keyboard
- **WHEN** the user presses J to reach a job card and then S
- **THEN** the job is saved to the Tracker

#### Scenario: Typing in a field
- **WHEN** the user types the letter S in the search field
- **THEN** the letter goes in the field and no job is saved

#### Scenario: Turned off
- **WHEN** the user turns the shortcuts off in their list
- **THEN** none of the keys do anything, and the Keyboard Shortcuts button still opens the list

### Requirement: Not Interested hides a job
Not Interested on a job card SHALL take the job off the Jobs page, search and the matches, and SHALL offer Undo. A job skipped by a left swipe SHALL leave the Jobs page the same way.

#### Scenario: Not interested
- **WHEN** the user presses Not Interested on a job card
- **THEN** the card leaves the list and a message offers Undo

#### Scenario: Undo
- **WHEN** the user presses Undo
- **THEN** the job is back on the Jobs page

### Requirement: A change in Settings is saved or discarded
A switch or a pick in the website's Settings SHALL change nothing on the server until the user presses Save Changes. While one is unsaved, Settings SHALL show Save Changes and Discard. Closing Settings with unsaved changes SHALL ask whether to save them, with Save Changes, Discard and a way to keep editing. An action that asks for its own confirmation, such as Auto Apply's permission or Google sign-in, MAY act at once.

#### Scenario: Discarding a switch
- **WHEN** the user turns on New Matches and presses Discard
- **THEN** the switch goes back and nothing was sent

#### Scenario: Closing with a change
- **WHEN** the user changes a switch and closes Settings
- **THEN** "Save Your Changes?" shows, and Settings closes only after Save Changes or Discard

#### Scenario: A save that fails
- **WHEN** the user presses Save Changes and the server refuses
- **THEN** Settings stays open, says why and keeps the change
