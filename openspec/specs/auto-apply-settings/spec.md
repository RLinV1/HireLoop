# auto-apply-settings Specification

## Purpose

Let the applicant choose, on the website, how Auto Apply finishes the jobs in
their queue (Submit for Me) and try experimental features
such as the Swipe tab, and show what Auto Apply accepted for each application.

## Requirements

### Requirement: Settings shows the Auto Apply choices

Settings > Auto Apply SHALL show one button, Enable or Disable, off until the user allows Auto Apply, and one switch, Submit for Me, on until the user turns it off. While Auto Apply is off, it SHALL be grayed out, locked and keep its value. Submit for Me SHALL be saved by Save Changes; Auto Apply SHALL ask its own question to turn on and SHALL turn off at once. Settings SHALL NOT show a choice about terms boxes. A setting the server cannot read SHALL show an error, never a guessed state.

#### Scenario: A new user opens Auto Apply settings

- **WHEN** a user who never changed them opens Settings > Auto Apply
- **THEN** Auto Apply is off, Submit for Me is on and there is no terms box, account or review switch
- **AND** the section's title and description appear once, with an Enable button beside them

#### Scenario: Turning one off keeps the other

- **WHEN** the user turns off Submit for Me and saves
- **THEN** it is saved off and the swipe choice is unchanged

#### Scenario: Auto Apply is off

- **WHEN** Auto Apply is off
- **THEN** Submit for Me is grayed out, shows its saved value and can't be changed
- **AND** it can be changed as soon as the user enables Auto Apply

### Requirement: Swipe is an experimental tab of Auto Apply

The website SHALL show a Swipe tab in Auto Apply only while Settings > Experimental Features > Swipe is on, off by default. The tab SHALL show one match at a time; a right swipe, Queue or the right arrow key SHALL queue it, a left swipe, Skip or the left arrow key SHALL skip it, and Undo SHALL take back the last one.

#### Scenario: Swipe is off

- **WHEN** a user with Swipe off opens Auto Apply
- **THEN** there is no Swipe tab, and its address says how to turn it on

#### Scenario: The server refuses a swipe

- **WHEN** the server refuses to queue a card swiped right
- **THEN** the card comes back on top with the reason

### Requirement: An application lists the boxes ticked for it

An application's page SHALL list the consent boxes the extension ticked on its form, in the form's own words.

#### Scenario: A privacy box was ticked

- **WHEN** the extension ticked "I agree to the privacy policy" on a queued job's form
- **THEN** that job's application page lists it under Boxes Ticked for You

### Requirement: The Swipe deck ends only when nothing is saving
The website's Swipe deck SHALL say every match has been seen only when a refill finds nothing new and no swipe was saving during it. A refill that finds nothing new while swipes were saving SHALL read again once they land. A refill that fails SHALL say the matches aren't loading and offer Try Again.

#### Scenario: Quick swipes on a slow connection
- **WHEN** the deck refills while its last swipes are still saving and the server answers only cards already shown
- **THEN** the deck shows Finding Matches and reads again once the swipes land

#### Scenario: Every match seen
- **WHEN** a refill finds nothing new and no swipe is saving
- **THEN** the deck says You've Seen Every Match

#### Scenario: The refill fails
- **WHEN** a refill can't reach the server
- **THEN** the deck says Your Matches Aren't Loading, with Try Again

### Requirement: An empty Swipe deck looks again
When the website's Swipe deck has no card left, it SHALL look for new matches each time its tab comes back to the front, also after a look that failed. When it says every match has been seen, it SHALL offer Check Again.

#### Scenario: Back to the tab
- **WHEN** the deck says You've Seen Every Match, a new match is posted and the applicant comes back to the tab
- **THEN** the new match shows with no reload

#### Scenario: Check Again
- **WHEN** the applicant presses Check Again
- **THEN** the deck looks for new matches at once

### Requirement: A drag from anywhere on the swipe card swipes it
On the website's Swipe page, a mouse drag SHALL swipe the card wherever on the card it starts, the company logo included.

#### Scenario: A drag that starts on the logo
- **WHEN** the user presses the mouse on the card's company logo, drags right past the swipe distance and lets go
- **THEN** the job is queued and the next card shows

### Requirement: The Swipe deck keeps the keyboard and announces the next job
After a swipe made while the keyboard focus is inside the card, the website's Swipe deck SHALL move the focus to the deck. After any swipe it SHALL announce the job now showing to screen readers.

#### Scenario: A swipe from inside the card
- **WHEN** the focus is on View Full Job and the user presses the right arrow key
- **THEN** the job is queued, the focus is on the deck, and the next job's title and company are announced

#### Scenario: A swipe with the button
- **WHEN** the user presses Skip with the keyboard
- **THEN** the focus stays on Skip and the next job is announced

### Requirement: A skipped job can be queued again
A skipped job's Auto Apply button SHALL work as on a job with no application, and pressing it SHALL queue the job. Start Auto Apply and the swipe matches SHALL still leave skipped jobs out.

#### Scenario: Auto Apply on a skipped job
- **WHEN** the user removed a job from Up Next and later presses Auto Apply on its card
- **THEN** the job is queued

#### Scenario: A batch after a skip
- **WHEN** the user starts Auto Apply with a skipped job among the best matches
- **THEN** the skipped job is not queued

### Requirement: Auto Apply takes no Workday jobs yet
Auto Apply SHALL NOT offer, match, queue or open a job whose form is on Workday. A request to queue one SHALL be refused with the reason. The extension SHALL still fill a Workday form the person opens.

#### Scenario: A Workday job on the Jobs page
- **WHEN** the user looks at a Workday job
- **THEN** it has no Auto Apply button

#### Scenario: An app queues a Workday job
- **WHEN** a request asks to queue a Workday job
- **THEN** it is refused, saying Auto Apply doesn't take Workday jobs yet

#### Scenario: A Workday job queued before
- **WHEN** Up Next holds a Workday job queued earlier
- **THEN** its row says Apply Yourself and the extension never opens it

#### Scenario: The person fills the form
- **WHEN** the person opens a Workday form and presses Fill
- **THEN** the extension fills it as before

### Requirement: The extension's Settings shows Create Accounts and Sign In for Me
The panel's Settings SHALL show Create Accounts and Sign In for Me, on until turned off, for pages the applicant fills themself, and SHALL save a change to the server without touching the other Auto Apply settings. A web page SHALL NOT be able to read or change it. While it cannot be read it SHALL NOT be changeable.

#### Scenario: Turned off in the panel

- **WHEN** the person unticks it in the panel
- **THEN** no later fill they start presses Create Account or Sign In, and Auto Apply's own tabs still do

#### Scenario: The save fails

- **WHEN** the server can't be reached
- **THEN** the tick goes back to what is saved and the panel says why

### Requirement: Auto Apply asks once before it runs
Auto Apply SHALL be off for every applicant until they allow it. The first time they queue or start a job on the website, or turn Auto Apply on in Settings, HireLoop SHALL say how it works and list what they allow: creating accounts, signing in, agreeing to a site's terms, answers HireLoop AI writes and submitting without review. It SHALL say that sites that email a code need Fill Verification Codes From Gmail.

#### Scenario: The first job
- **WHEN** an applicant who never agreed presses Auto Apply on a job
- **THEN** the question opens, and the job is queued only when they agree

#### Scenario: Not now
- **WHEN** they press Not Now
- **THEN** the job is not queued, its button still says Auto Apply, and nothing runs

#### Scenario: Jobs queued before
- **WHEN** jobs are in the queue and Auto Apply is off
- **THEN** they wait, and a notice over the queue offers Turn On Auto Apply

### Requirement: Nothing runs without the permission
The server SHALL keep when the applicant agreed. Without the permission it SHALL give the extension no job and no permission to submit.

#### Scenario: An extension installed before
- **WHEN** an older extension asks for the next job of an applicant who has not agreed
- **THEN** the server answers that there is none

#### Scenario: Turned off again
- **WHEN** the applicant turns Auto Apply off in Settings
- **THEN** no new job opens, no form is submitted, open tabs create no account, and turning it on asks again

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

### Requirement: Auto Apply asks when its settings can't be read
The website SHALL skip the Turn On Auto Apply question only when it has read that Auto Apply is already on. When the settings can't be read, it SHALL ask, and the switch SHALL show On only once the server has saved it.

#### Scenario: Settings fail to load
- **WHEN** the user turns Auto Apply on and its settings can't be read
- **THEN** the Turn On Auto Apply question opens, and the switch stays off unless Allow saves it
