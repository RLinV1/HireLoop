## MODIFIED Requirements

### Requirement: Auto Apply settings are kept per applicant

The server SHALL keep two Auto Apply choices for each applicant: Submit for me, on until the applicant turns it off, and the experimental swipe deck, off until the applicant turns it on. Only the applicant SHALL read or change them. The server SHALL answer `tick_terms` as true whatever is stored or sent.

#### Scenario: Nothing saved yet

- **WHEN** an applicant who never opened the settings asks for them
- **THEN** Submit for me is on and the swipe deck is off

#### Scenario: Another applicant's settings

- **WHEN** a signed-in applicant asks for or saves another applicant's settings
- **THEN** the server refuses with 403

#### Scenario: The extension gets the settings

- **WHEN** the extension loads the applicant's data
- **THEN** the data carries the applicant's saved Auto Apply settings

#### Scenario: A stored false

- **WHEN** an applicant turned Tick terms boxes off before
- **THEN** the server answers `tick_terms` as true

### Requirement: Tick terms boxes ticks only terms, privacy and data-processing boxes

A fill SHALL always tick a checkbox that only accepts the site's terms, its privacy policy or the processing of the applicant's data, on application and account forms, and SHALL show and report it. It SHALL NOT tick a statement of fact about the applicant, an opt-in, a keep-me-signed-in box, or a box the person unticked on that page.

#### Scenario: A privacy box and a certify box

- **WHEN** a form has "I agree to the privacy policy" and "I certify that my answers are true"
- **THEN** the privacy box is ticked and listed for the application, and the certify box is left for the applicant

#### Scenario: The setting is off

- **WHEN** the applicant had turned Tick terms boxes off before it was removed
- **THEN** terms boxes are ticked all the same

#### Scenario: A job site's account form

- **WHEN** the page holds a Create Account form with "I have received the Boeing Applicant Privacy Notice."
- **THEN** the box is ticked, the panel says HireLoop ticked it and to untick it if they don't agree, and Create Account is not pressed

#### Scenario: A bare I agree with nothing about terms

- **WHEN** a box says only "I agree" and the words around it do not mention terms or privacy
- **THEN** it is left for the applicant

#### Scenario: A refusal, an opt-in or a statement about the past

- **WHEN** a box declines or opts out, signs the applicant up for messages, or says something about their past, anywhere in its label
- **THEN** it is left for the applicant

#### Scenario: Only I agree

- **WHEN** a box says only "I agree" and the words around it are about terms or privacy
- **THEN** it is ticked

#### Scenario: The applicant unticked the box

- **WHEN** the applicant unticks a box HireLoop ticked and presses Fill again
- **THEN** the box stays unticked
