## ADDED Requirements

### Requirement: Create Accounts for Me presses Create Account once

With the applicant's Create Accounts for Me setting on (the default), a fill SHALL press the Create Account button of a form it filled from the account saved on the server, once per page, when every required box is filled, the form has one such button and the page has no CAPTCHA or code box. It SHALL NOT press Sign In or a social sign-up.

#### Scenario: A filled Create Account form

- **WHEN** the email and password boxes hold the saved account and every required box is filled
- **THEN** Create Account is pressed and the panel says HireLoop pressed it

#### Scenario: A guard fails

- **WHEN** the setting is off, the save failed, a required or terms box is empty, the page has a CAPTCHA, bot check or code box, there is not exactly one visible enabled button in the form, or the queue tab was refilled after a restart
- **THEN** nothing is pressed

#### Scenario: A second fill of the same page

- **WHEN** Create Account was already pressed on this page
- **THEN** it is not pressed again, and the panel says why

#### Scenario: The site refuses

- **WHEN** the page shows an error after the press
- **THEN** the panel repeats what the page says and nothing is retried
