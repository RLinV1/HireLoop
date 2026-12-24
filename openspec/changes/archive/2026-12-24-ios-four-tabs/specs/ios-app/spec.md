## ADDED Requirements

### Requirement: Swipe is the iOS app's main screen of four tabs

The signed-in iOS app SHALL open on Swipe and SHALL have four tabs, in this order: Swipe, Auto Apply, Documents and Profile, the same as the Android app.

#### Scenario: Signing in on iOS

- **WHEN** the applicant signs in
- **THEN** the swipe deck shows, and the tab bar reads Swipe, Auto Apply, Documents, Profile

### Requirement: The iOS Auto Apply tab holds its settings and the statistics

The Auto Apply tab SHALL show Submit for me and Tick terms boxes as the server keeps them, save a change at once over the server's current settings, and show the statistics under them.

#### Scenario: Turning Submit for me off on iOS

- **WHEN** the applicant turns off Submit for me on the Auto Apply tab
- **THEN** the server keeps it off, and Tick terms boxes and the website's Swipe choice stay as they were

## MODIFIED Requirements

#### Scenario: A server older than the settings

- **WHEN** the signed-in server has no Auto Apply settings to read
- **THEN** the tab says the server needs updating to change them, and the statistics still show

### Requirement: The HireLoop tab shows the website and stays on it

The Documents and Profile tabs SHALL show the HireLoop website named by the API's `web_url` (or the address the user types), opened on its Resumes and Profile pages, SHALL open any link to another site in Safari, SHALL open no new windows, SHALL refuse invalid certificates, and Sign out, on the Profile tab, SHALL clear the website's cookies and storage.

#### Scenario: A link to another site

- **WHEN** a page in the Documents tab links to another site
- **THEN** the link opens in Safari and the tab stays on its page

### Requirement: The app follows the phone's light or dark setting

The iOS app SHALL draw in the web app's light palette when the phone is light and in its dark palette when the phone is dark, and the website tabs SHALL see the same setting.

#### Scenario: Phone set to dark

- **WHEN** the phone is set to dark and the applicant opens the Swipe tab
- **THEN** the cards, chips and panels are drawn in the dark palette
