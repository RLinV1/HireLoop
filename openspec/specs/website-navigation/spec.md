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

Home SHALL show the applicant's photo, name, email, phone, location and a link, with an Edit button that opens the profile. A missing one SHALL show as a link to add it.

#### Scenario: Editing from Home

- **WHEN** the user presses Edit on Home's profile card
- **THEN** the Profile page opens

#### Scenario: The profile can't be read

- **WHEN** the profile fails to load
- **THEN** the card says so and the rest of Home still shows

### Requirement: Home fits one screen on a computer

On a page area at least 1280 pixels wide and 800 pixels tall, Home SHALL show its numbers, top matches, profile and activity without scrolling. On a taller one it SHALL show more top matches, up to eight, where they fit.

#### Scenario: A computer window

- **WHEN** an applicant with five matches opens Home in a 1280 by 800 page area
- **THEN** every part of Home is visible without scrolling

#### Scenario: A tall window

- **WHEN** an applicant with eight matches opens Home in a window 1000 pixels tall
- **THEN** all eight show and the page still does not scroll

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

### Requirement: Home recommends the desktop app
On a computer-wide window Home SHALL show a card that recommends the desktop app and opens the Desktop App page at `/desktop`. The page SHALL offer the newest release's installers for Mac, Windows and Linux and say what each system asks the first time. Home SHALL NOT show the card inside HireLoop's own apps.

#### Scenario: Opening the page from Home
- **WHEN** a person presses Try the Desktop App on Home
- **THEN** the Desktop App page opens with installers for Mac, Windows and Linux

#### Scenario: Inside the desktop app
- **WHEN** Home opens in HireLoop's desktop or phone app
- **THEN** the card is not there

#### Scenario: An old address
- **WHEN** a person opens `/auto-apply/desktop`
- **THEN** the Desktop App page opens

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
