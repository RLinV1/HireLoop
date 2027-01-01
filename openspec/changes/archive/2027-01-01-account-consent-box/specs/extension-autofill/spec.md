## MODIFIED Requirements

### Requirement: Fill accepts agreements for the applicant
With "Tick Agreement Boxes for Me" on (the default), a fill SHALL tick a box, or answer Yes or I Agree in a list, that only accepts terms, a privacy policy or data processing, is a required agreement, or allows contact about this application. It SHALL cover application and sign-up forms, and SHALL show each one to check. It SHALL NOT accept a statement of fact, a refusal, marketing, a job alert, a background check or an arbitration agreement.

#### Scenario: Terms that name a company called Partners
- **WHEN** a box says "I accept the Terms and Conditions for submitting an application with Cerity Partners."
- **THEN** it is ticked and listed for the application

#### Scenario: Texts about the application
- **WHEN** a question asks for consent to receive texts about the applicant's job application, with one box "I agree"
- **THEN** the box is ticked and marked to check

#### Scenario: Agreement to the text above
- **WHEN** a list says "I have read and understand and I agree to the above" with Yes and No
- **THEN** Yes is picked and marked to check

#### Scenario: A certify box
- **WHEN** a required box says "I certify that my answers are true"
- **THEN** it is left for the applicant

#### Scenario: A box the person unticked
- **WHEN** the person unticks a box HireLoop ticked and presses Fill again
- **THEN** it stays unticked

#### Scenario: A bare I agree with nothing about terms
- **WHEN** a box says only "I agree" and the words around it are not about terms, privacy or the application
- **THEN** it is left for the applicant

#### Scenario: The setting is off
- **WHEN** the person turned the setting off and presses Fill
- **THEN** no agreement is accepted, and no notice's I Agree is pressed

#### Scenario: Read, understood and accepted
- **WHEN** a box says "I certify that I have read, fully understand and accept all terms of the foregoing statement"
- **THEN** it is ticked and marked to check

#### Scenario: The accuracy of answers
- **WHEN** a box says "By checking this box you agree to the accuracy of the following 2 questions"
- **THEN** it is left for the applicant

#### Scenario: A consent box on a Create Account form that is not marked required
- **WHEN** an account form has a box "I consent to creating an account." and the site does not mark it required
- **THEN** it is ticked and marked to check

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

#### Scenario: The account's consent box is unticked
- **WHEN** the box that consents to the account is not ticked
- **THEN** Create Account is not pressed, and the one press for that account is kept
