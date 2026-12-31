## ADDED Requirements

### Requirement: Auto Apply asks once before it runs
Auto Apply SHALL be off for every applicant until they allow it. The first time they queue or start a job on the website, or turn Auto Apply on in Settings, HireLoop SHALL say how it works and list what they allow: creating accounts, signing in, agreeing to a site's terms, answers HireLoop AI writes and submitting without review. It SHALL say that sites that email a code need Fill Verification Codes From Gmail.

#### Scenario: The first job
- **WHEN** an applicant who never agreed presses Auto Apply on a job
- **THEN** the job is queued, the question opens, and no tab opens until they agree

#### Scenario: Not now
- **WHEN** they press Not Now
- **THEN** nothing runs, the queue stays, and a notice over it offers Turn On Auto Apply

### Requirement: Nothing runs without the permission
The server SHALL keep when the applicant agreed. Without the permission it SHALL give the extension no job and no permission to submit.

#### Scenario: An extension installed before
- **WHEN** an older extension asks for the next job of an applicant who has not agreed
- **THEN** the server answers that there is none

#### Scenario: Turned off again
- **WHEN** the applicant turns Auto Apply off in Settings
- **THEN** no new job opens, no form is submitted, and turning it on asks again

### Requirement: The bell says when Auto Apply couldn't finish
When a queued job moves to Needs You, the server SHALL add one notification that names the job and opens the queue. It SHALL add no second one while the first is unread, and SHALL mark it read once the job is submitted, skipped or closed.

#### Scenario: A CAPTCHA stops a job
- **WHEN** a queued job's tab needs the applicant
- **THEN** the bell shows Auto Apply Couldn't Finish with the job's name

#### Scenario: The same job stops again
- **WHEN** the job needs the applicant again before they opened the notification
- **THEN** there is still one notification

#### Scenario: The applicant finishes it
- **WHEN** the application is submitted
- **THEN** its notification is marked read

## MODIFIED Requirements

### Requirement: Settings shows the Auto Apply choices

The website SHALL show two switches in Settings > Auto Apply: Auto Apply, off until the user allows it, and Submit for Me, on until the user turns it off. It SHALL save a change at once, and SHALL NOT show a choice about terms boxes. A setting the server cannot read SHALL show an error, never a guessed state.

#### Scenario: A new user opens Auto Apply settings

- **WHEN** a user who never changed them opens Settings > Auto Apply
- **THEN** Auto Apply is off, Submit for Me is on and there is no terms box, account or review switch

#### Scenario: Turning one off keeps the other

- **WHEN** the user turns off Submit for Me
- **THEN** it is saved off and the swipe choice is unchanged

### Requirement: The extension's Settings shows Create Accounts and Sign In for Me
The panel's Settings SHALL show Create Accounts and Sign In for Me, on until turned off, for pages the applicant fills themself, and SHALL save a change to the server without touching the other Auto Apply settings. A web page SHALL NOT be able to read or change it. While it cannot be read it SHALL NOT be changeable.

#### Scenario: Turned off in the panel

- **WHEN** the person unticks it in the panel
- **THEN** no later fill they start presses Create Account or Sign In, and Auto Apply's own tabs still do

#### Scenario: The save fails

- **WHEN** the server can't be reached
- **THEN** the tick goes back to what is saved and the panel says why

## REMOVED Requirements

### Requirement: Create Accounts for Me is an account-wide choice
**Reason**: Auto Apply always creates accounts once the applicant allowed it.
**Migration**: The panel's Create Accounts and Sign In for Me keeps the stored value, for pages the applicant fills.

## RENAMED Requirements

- FROM: `### Requirement: The extension's Settings shows Create Accounts for Me`
- TO: `### Requirement: The extension's Settings shows Create Accounts and Sign In for Me`
