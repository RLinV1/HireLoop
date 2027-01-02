## ADDED Requirements

### Requirement: Fill from the Answer Bank
For an empty field HireLoop has no saved answer for, the extension SHALL fill the Answer Bank answer whose question has the same wording, and mark it to check. A choice SHALL match an option's text exactly, case and spacing aside. It SHALL NOT fill sensitive, password, file, code, consent, signature or bot-check fields, nor two fields that ask the same thing.

#### Scenario: Same question on a later form
- **WHEN** a form asks a question the bank holds, in the same wording
- **THEN** the field is filled and marked to check

#### Scenario: Profile answer
- **WHEN** the profile already answers the question
- **THEN** the profile's answer is used

#### Scenario: Server without an Answer Bank
- **WHEN** the bank cannot be read
- **THEN** the fill runs as before

### Requirement: Written bank answers stay written
A bank answer HireLoop AI or Claude wrote, filled by the extension, SHALL count as written by HireLoop AI, so the form is not submitted for the user without the permission that already requires.

#### Scenario: Unreviewed answer on a queued form
- **WHEN** such an answer is on a form and Auto Apply is not allowed
- **THEN** the extension does not submit it

### Requirement: Save reusable answers
After an application is recorded as sent, the extension SHALL add to the Answer Bank each short answer to a question of three or more words the profile does not answer. It SHALL NOT add sensitive, long, date, consent, referral or one-company answers, a value the site put there, or an unchanged one. A failed save SHALL NOT change how the application is recorded.

#### Scenario: Application sent
- **WHEN** an application with a reusable answer is recorded
- **THEN** the answer appears under Documents > Application Info

#### Scenario: Screener answered by hand
- **WHEN** the person answers a general screening question their profile holds no answer for
- **THEN** it is saved to the bank

#### Scenario: Save fails
- **WHEN** the Answer Bank refuses the save
- **THEN** the application stays recorded and no error is shown
