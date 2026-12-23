## ADDED Requirements

### Requirement: Auto Apply settings are kept per applicant

The server SHALL keep three Auto Apply choices for each applicant: Submit for me and Tick terms boxes, both on until the applicant turns them off, and the experimental swipe deck, off until the applicant turns it on. Only the applicant SHALL read or change them.

#### Scenario: Nothing saved yet

- **WHEN** an applicant who never opened the settings asks for them
- **THEN** Submit for me and Tick terms boxes are on and the swipe deck is off

#### Scenario: Another applicant's settings

- **WHEN** a signed-in applicant asks for or saves another applicant's settings
- **THEN** the server refuses with 403

#### Scenario: The extension gets the settings

- **WHEN** the extension loads the applicant's data
- **THEN** the data carries the applicant's saved Auto Apply settings

### Requirement: The boxes a fill ticked are kept on the application

The server SHALL keep the labels of the consent boxes the extension reports it ticked on an application's form, without repeats and at most 30, and SHALL list them with the application.

#### Scenario: Two fills of one form

- **WHEN** the extension reports two ticked boxes, then reports one of them again with a third
- **THEN** the application lists the three labels once each, in the order first reported

#### Scenario: An oversized report

- **WHEN** a report names more than 20 boxes or a label longer than 300 characters
- **THEN** the server refuses it with 422
