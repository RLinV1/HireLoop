## MODIFIED Requirements

### Requirement: Auto Apply settings are kept per applicant

The server SHALL keep these Auto Apply choices for each applicant: the permission to run and the experimental swipe deck, off until turned on, and Submit for me and Create Accounts and Sign In for Me, on until turned off. Only the applicant SHALL read or change them. The server SHALL answer `tick_terms` as true, and `submit_without_review` as the permission, whatever is stored or sent.

#### Scenario: Nothing saved yet

- **WHEN** an applicant who never opened the settings asks for them
- **THEN** Submit for me is on, and the permission and the swipe deck are off

#### Scenario: Another applicant's settings

- **WHEN** a signed-in applicant asks for or saves another applicant's settings
- **THEN** the server refuses with 403

#### Scenario: The extension gets the settings

- **WHEN** the extension loads the applicant's data
- **THEN** the data carries the applicant's saved Auto Apply settings, with Submit for me off while there is no permission

#### Scenario: A stored false

- **WHEN** an applicant turned Tick terms boxes off before
- **THEN** the server answers `tick_terms` as true

#### Scenario: An older app saves the settings

- **WHEN** an app that doesn't know the permission saves the settings
- **THEN** the permission keeps its value

### Requirement: An answer HireLoop AI wrote is never submitted for the applicant
Submit for me SHALL NOT submit a form that holds an answer HireLoop AI wrote,
drafted now or brought back from last time, unless the applicant allowed Auto Apply and the form is in one of its tabs. A queued form that is ready to
submit without its optional written questions SHALL get no new drafts.

#### Scenario: A queued form with a drafted answer
- **WHEN** the applicant has not allowed Auto Apply and a form holds a drafted answer
- **THEN** the form is not submitted and waits for the applicant

### Requirement: A fill presses Create Account once

In a tab Auto Apply opened, or with the panel's Create Accounts and Sign In for Me on (the default), a fill SHALL press the Create Account button of a form it filled from the account saved on the server, once for each saved account, when every required box is filled, the form has one such button, no CAPTCHA or code box and nobody typing in it. It SHALL NOT press a social sign-up.

#### Scenario: A filled Create Account form

- **WHEN** the email and password boxes hold the saved account and every required box is filled
- **THEN** Create Account is pressed and the panel says HireLoop pressed it

#### Scenario: A guard fails

- **WHEN** the setting is off, the setting cannot be read, the save failed, a required or terms box is empty, the person is in a box they typed in, or typed in the last few seconds, the page has a CAPTCHA, bot check or code box, there is not exactly one visible enabled button in the form, or the queue tab was refilled after a restart
- **THEN** nothing is pressed

#### Scenario: A second fill for the same account

- **WHEN** Create Account was already pressed for this saved account, on this page or another of the site
- **THEN** it is not pressed again, and the panel says why

#### Scenario: The site refuses

- **WHEN** the page shows an error after the press
- **THEN** the panel repeats what the page says and nothing is retried

### Requirement: A fill signs in once with the saved account
In a tab Auto Apply opened, or where the person pressed Fill with Create Accounts and Sign In for Me on, a fill SHALL press Sign In on a form holding the site's one saved account. It SHALL press once for each site and account until that site lets the applicant in. It SHALL NOT press with a CAPTCHA, a code box, an error on the page, somebody typing, more than one Sign In button, or in a queue tab that was refilled after a restart.

#### Scenario: A queued job behind a sign-in

- **WHEN** Auto Apply opens a job whose site shows a Sign In form with the saved account
- **THEN** Sign In is pressed once and the panel says so

#### Scenario: The site refuses the password

- **WHEN** the Sign In form comes back after the press
- **THEN** it is not pressed again, and the panel says why

#### Scenario: A tab the applicant opened

- **WHEN** the applicant presses Fill on a Sign In form outside Auto Apply
- **THEN** the boxes are filled and Sign In is pressed once

#### Scenario: Workday opens the next page

- **WHEN** Workday loads the application after the press
- **THEN** that page is filled without another press of Fill

### Requirement: Auto Apply sends queued jobs with no one stepping in
With the applicant's permission and Submit for me on, both read fresh for each form, Auto Apply SHALL submit a queued job's filled form with answers HireLoop AI wrote. On Workday it SHALL press Save and Continue once on each filled step, then Submit. It SHALL stop for a bot check, a password or code box, a field with no known answer, a draft with a blank to fill, or the person typing.

#### Scenario: A Workday job with a written question
- **WHEN** a queued Workday job's steps are filled and HireLoop AI answers its question
- **THEN** each step is passed once and the application is submitted

#### Scenario: A CAPTCHA
- **WHEN** a step shows a CAPTCHA
- **THEN** nothing is pressed

#### Scenario: A step the site refuses
- **WHEN** the same step still shows 20 seconds after the press
- **THEN** the job shows Needs you and the step is not pressed again

#### Scenario: A tab the person opened
- **WHEN** the person fills a form that Auto Apply did not open
- **THEN** nothing is pressed for them

### Requirement: The Submit settings are read fresh for each form
The extension SHALL read Submit for me and the permission from the server for each form it fills, and SHALL NOT press Submit when they cannot be read.

#### Scenario: Turned off a moment ago
- **WHEN** the applicant turns Submit for me off and a form is filled right after
- **THEN** its Submit is not pressed

### Requirement: A changed Submit setting reaches the open queue tabs
When the applicant presses Auto Apply after changing a Submit setting, the extension SHALL fill the queue's open tabs again under the new choice, or, when jobs were picked, only the picked ones. It SHALL leave alone a tab whose Submit it already pressed, a tab carried over a restart and a site that is not answering.

#### Scenario: Turned on, then Auto Apply again
- **WHEN** a tab was filled with Submit for me off, and the applicant turns it on and presses Auto Apply
- **THEN** the tab is filled again and its form is submitted if nothing else stops it

#### Scenario: Nothing changed
- **WHEN** the applicant presses Auto Apply again with the same settings and no job picked
- **THEN** no open tab is filled again

#### Scenario: An open job is picked
- **WHEN** the applicant picks a Ready or Needs You job in Up Next and presses Auto Apply
- **THEN** that job's tab is filled again, and no other

#### Scenario: A draft with a blank
- **WHEN** a tab holding a HireLoop AI draft with a blank left in it is filled again
- **THEN** the form is still not submitted

### Requirement: Verify is pressed only in Auto Apply's tabs
After the automatic fill of a code, the extension SHALL press Verify only in a tab Auto Apply opened, once for each tab and site, with the applicant's permission and Submit for me on, read fresh. The form SHALL ask for nothing but the code and have exactly one Verify button. It SHALL NOT press with a CAPTCHA or a password box, or while the person is typing.

#### Scenario: A queued job's code form
- **WHEN** Auto Apply's tab holds a form with only the filled code and one Verify button, and both settings are on
- **THEN** Verify is pressed once

#### Scenario: A tab the person opened
- **WHEN** the code is filled in a tab Auto Apply did not open
- **THEN** Verify is left to the person

#### Scenario: The form asks for more
- **WHEN** the form also has another box to fill in, a password box or a CAPTCHA
- **THEN** nothing is pressed

## RENAMED Requirements

- FROM: `### Requirement: Create Accounts for Me presses Create Account once`
- TO: `### Requirement: A fill presses Create Account once`
- FROM: `### Requirement: Submit Without Review sends queued jobs with no one stepping in`
- TO: `### Requirement: Auto Apply sends queued jobs with no one stepping in`
