## ADDED Requirements

### Requirement: The Submit settings are read fresh for each form
The extension SHALL read Submit for me and Submit Without Review from the server for each form it fills, and SHALL NOT press Submit when they cannot be read.

#### Scenario: Turned off a moment ago
- **WHEN** the applicant turns Submit for me off and a form is filled right after
- **THEN** its Submit is not pressed

### Requirement: A changed Submit setting reaches the open queue tabs
When the applicant presses Auto Apply after changing a Submit setting, the extension SHALL fill the queue's open tabs again under the new choice, or, when jobs were picked, only the picked ones. It SHALL leave alone a tab whose Submit it already pressed, a tab carried over a restart and a site that is not answering.

#### Scenario: Turned on, then Auto Apply again
- **WHEN** a tab was filled with Submit Without Review off, and the applicant turns it on and presses Auto Apply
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

### Requirement: A Ready tab says why it was not submitted
With Submit for me on, a Ready queue tab whose Submit is left to the applicant SHALL say why in the toolbar badge title, the side panel, `run/status` and the web app's Auto Apply page: `submit_captcha` for a bot check on the form, `submit_answers` for answers HireLoop AI wrote that wait for the applicant, `submit_prefilled` for required answers the page filled in by itself. It SHALL say so too when the bot check appears after the fill.

#### Scenario: A reCAPTCHA badge
- **WHEN** a queued form is filled completely and has a reCAPTCHA
- **THEN** the tab stays Ready and says the site has a CAPTCHA and the applicant presses Submit
