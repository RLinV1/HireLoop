## ADDED Requirements

### Requirement: Swipe is the main screen of four tabs

The signed-in app SHALL open on Swipe and SHALL have four bottom tabs, in this order: Swipe, Auto Apply, Documents and Profile, the same as the iOS app.

#### Scenario: Signing in

- **WHEN** the applicant signs in
- **THEN** the swipe deck shows with no tab pressed, and the four tabs are under it

### Requirement: The Auto Apply tab holds its settings and the statistics

The Auto Apply tab SHALL show Submit for me and Tick terms boxes as the server keeps them, save a change at once over the server's current settings, and show the statistics under them.

#### Scenario: Turning Submit for me off

- **WHEN** the applicant turns off Submit for me on the Auto Apply tab
- **THEN** the server keeps it off, and Tick terms boxes and the website's Swipe choice stay as they were

#### Scenario: A server older than the settings

- **WHEN** the signed-in server has no Auto Apply settings to read
- **THEN** the tab says the server needs updating to change them, and the statistics still show

### Requirement: Turning the phone and Back keep the user in place on the four tabs

Turning the phone SHALL keep a website tab's page as it was, without reloading it. Back on any tab but Swipe SHALL go to Swipe instead of closing the app, once a website tab has no page to go back to.

#### Scenario: Rotation on the Documents tab

- **WHEN** the applicant turns the phone while a website page is open
- **THEN** the same page stays open in the same in-app view

#### Scenario: Back on Auto Apply

- **WHEN** the applicant presses Back on the Auto Apply tab
- **THEN** Swipe is shown and the app stays open

## MODIFIED Requirements

### Requirement: The HireLoop tab shows the whole website

The Documents and Profile tabs SHALL show the HireLoop website in an in-app view each, opened on its Resumes and Profile pages, from which every page of the web app is a link away. The views SHALL only show pages of the website's own origin and SHALL open any other link in the phone's browser. The website's address SHALL come from the API's `web_url`, read as the API's host when `web_url` names the server's own machine, and the user SHALL be able to type another.

#### Scenario: A link to an employer's form

- **WHEN** the applicant taps a link to a page on another site
- **THEN** the page opens in the phone's browser, not in the app

#### Scenario: A self-hosted default website address

- **WHEN** the API at `http://192.168.1.20:8000` names `http://localhost:3000` as its website
- **THEN** the Documents tab opens `http://192.168.1.20:3000/resumes`

### Requirement: Sign out leaves nothing of the website behind

Sign out, on the Profile tab, SHALL clear the website tabs' cookies, web storage and cached pages, and end their in-app views.

#### Scenario: Signing in again after Sign out

- **WHEN** the applicant signed in to the website in the Documents tab, signs out of the app and signs in again
- **THEN** the Documents tab shows the website's sign-in page

### Requirement: The app follows the phone's dark mode

The app SHALL draw with the website's dark palette when the phone is in dark mode and its light palette otherwise, and the website tabs SHALL tell the website the phone prefers a dark color scheme when it does.

#### Scenario: A phone in dark mode

- **WHEN** the phone is in dark mode and the user opens the app
- **THEN** the app's screens are dark, and the website in the Documents tab sees `prefers-color-scheme: dark`

## REMOVED Requirements

### Requirement: Turning the phone and Back keep the user in place

**Reason**: The HireLoop and Statistics tabs it names are gone.
**Migration**: "Turning the phone and Back keep the user in place on the four tabs" says the same for the website tabs and Swipe.
