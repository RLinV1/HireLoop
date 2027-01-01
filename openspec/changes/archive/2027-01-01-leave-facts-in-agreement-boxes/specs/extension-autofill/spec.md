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

#### Scenario: A fact behind "I acknowledge"
- **WHEN** a required box says "I acknowledge that I am legally entitled to work in the United States"
- **THEN** it is left blank, whatever the applicant saved, and Auto Apply does not submit the form

#### Scenario: A box that says what the applicant is, has, holds or can do
- **WHEN** a box or list agrees and also says "I hold a bachelor's degree" or "I can lift 50 pounds"
- **THEN** it is left to the applicant

#### Scenario: A box that sets the job's conditions
- **WHEN** a box agrees to nights, pay, a medical exam, fingerprints, at-will employment or who owns the work
- **THEN** it is left to the applicant
