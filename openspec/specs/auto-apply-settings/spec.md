# auto-apply-settings Specification

## Purpose

Let the applicant choose, on the website, how Auto Apply finishes the jobs in
their queue (Submit for Me) and try experimental features
such as the Swipe tab, and show what Auto Apply accepted for each application.

## Requirements

### Requirement: Settings shows the Auto Apply choices

The website SHALL show Submit for Me in Settings > Auto Apply, on until the user turns it off, and Submit Without Review, off until the user turns it on. It SHALL save a change at once, and SHALL NOT show a choice about terms boxes. A setting the server cannot read SHALL show an error, never a guessed state.

#### Scenario: A new user opens Auto Apply settings

- **WHEN** a user who never changed them opens Settings > Auto Apply
- **THEN** Submit for Me is on, Submit Without Review is off and there is no terms box switch

#### Scenario: Turning one off keeps the other

- **WHEN** the user turns off Submit for Me
- **THEN** it is saved off and the swipe choice is unchanged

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

### Requirement: Create Accounts for Me is an account-wide choice

The website SHALL show Create Accounts for Me in Settings > Auto Apply, on until the user turns it off. The server SHALL keep one value per applicant and SHALL keep it when a save omits it.

#### Scenario: A new user

- **WHEN** a user who never changed it opens Settings > Auto Apply
- **THEN** the switch is on

#### Scenario: An older app saves

- **WHEN** a save does not name the setting
- **THEN** the stored value stays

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

### Requirement: The extension's Settings shows Create Accounts for Me
The panel's Settings SHALL show the applicant's Create Accounts for Me setting as Create Accounts and Sign In for Me, and SHALL save a change to the server without touching the other Auto Apply settings. A web page SHALL NOT be able to read or change it. While it cannot be read it SHALL NOT be changeable.

#### Scenario: Turned off in the panel

- **WHEN** the person unticks it in the panel
- **THEN** the website's Settings shows it off, and no later fill presses Create Account or Sign In

#### Scenario: The save fails

- **WHEN** the server can't be reached
- **THEN** the tick goes back to what is saved and the panel says why
