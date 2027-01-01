# gmail-updates Specification

## Purpose

How HireLoop reads application emails from the user's own Gmail, when they turn it on, and suggests a stage change for them to accept or dismiss.

## Requirements

### Requirement: Reading Gmail is off until the user turns it on
HireLoop SHALL read a user's Gmail only after the user turns on suggested stage changes or verification codes and grants Google's permission to read mail. Each SHALL have its own switch, and neither SHALL turn the other on. HireLoop SHALL NOT read with an app password, and SHALL NOT offer suggested stage changes on the live site. The user SHALL be able to turn each one off. Disconnecting Gmail SHALL delete the suggestions still waiting.

#### Scenario: Gmail connected for notifications only
- **WHEN** a user connected Gmail and turned on neither suggestions nor verification codes
- **THEN** HireLoop reads none of their email

#### Scenario: Only verification codes are on
- **WHEN** a user turned on Fill Verification Codes From Gmail and not Suggest Stage Changes From Gmail
- **THEN** HireLoop reads Gmail for codes only and suggests no stage change

#### Scenario: The live site
- **WHEN** a user of the live site opens Settings > Auto Apply
- **THEN** Fill Verification Codes From Gmail is offered, off, when the server has a Google client
- **AND** Suggest Stage Changes From Gmail is not offered in Notifications

### Requirement: An email suggests a stage change and never makes one
For an email that matches exactly one application, HireLoop SHALL suggest Rejected when it says the application was turned down, and Applied when it confirms an application not yet marked as applied. The stage SHALL change only when the user accepts. Each email SHALL be suggested at most once.

#### Scenario: Accept a rejection
- **WHEN** the user presses Move to Rejected
- **THEN** the application moves to Rejected and the suggestion goes away

#### Scenario: Dismiss
- **WHEN** the user presses Dismiss
- **THEN** the stage stays and the same email is never suggested again

#### Scenario: A confirmation with a condition
- **WHEN** a confirmation says "if you are not selected"
- **THEN** it is not taken for a rejection

#### Scenario: Two jobs at one company
- **WHEN** an email could be about two applications and names neither title
- **THEN** HireLoop suggests nothing

### Requirement: A suggestion shows its email and little is stored
A suggestion SHALL show the email's sender, date, subject and the sentence that decided it. HireLoop SHALL store only those and Gmail's message id, SHALL store nothing about an email that matched no application, and SHALL send no email text to an AI model.

#### Scenario: Look at the email
- **WHEN** a suggestion is shown
- **THEN** the user sees which email it came from and can open it in Gmail

### Requirement: Gmail is searched for a code only when the extension asks
HireLoop SHALL search Gmail for a verification code only when the extension asks for one, never on a timer of the server. A search SHALL go back at most 15 minutes and read at most the 20 newest messages. The server SHALL refuse more than 120 checks in 10 minutes for one applicant.

#### Scenario: The switch is off
- **WHEN** the extension asks for a code and Fill Verification Codes From Gmail is off
- **THEN** the server refuses and does not read Gmail

#### Scenario: Too many checks
- **WHEN** an applicant's 121st check comes within 10 minutes
- **THEN** the server refuses it and does not read Gmail

### Requirement: The server says whether codes are on
The server SHALL tell the extension whether Fill Verification Codes From Gmail is on, off or not offered, without reading Gmail. It SHALL say on only when it would accept a check.

#### Scenario: On
- **WHEN** the applicant turned the switch on with Google sign-in
- **THEN** the answer is on

#### Scenario: Off
- **WHEN** the switch is off, or Gmail is not connected or uses an app password
- **THEN** the answer is off

#### Scenario: Not offered
- **WHEN** the server has no Google client
- **THEN** the answer says it is not offered

### Requirement: A code belongs to the site that sent it
The server SHALL mark a code as the page's own only when its email's sender belongs to the page's domain or its hiring system's mail domains. The automatic check SHALL use no other email. A domain ending that many companies share, such as `co.uk`, SHALL match no email. A check from the envelope SHALL also accept a sender from a known hiring system or a tracked company. The newest email from one sender SHALL win. Codes from two senders, or two codes in one email, SHALL give no code.

#### Scenario: A shared domain ending
- **WHEN** the page is on `jobs.acme.co.uk`
- **THEN** the check searches `jobs.acme.co.uk` and `acme.co.uk`, never all of `co.uk`

#### Scenario: A code sent again
- **WHEN** one sender sent two codes
- **THEN** the newest one is used

#### Scenario: Two senders
- **WHEN** a check finds codes from two different senders
- **THEN** no code is given, and the envelope's answer says more than one code came

#### Scenario: Another company's email
- **WHEN** the automatic check runs and only another company sent a code
- **THEN** no code is given

### Requirement: A verification link is answered only for the envelope
The server SHALL answer a verification link only to the envelope's check, when no code was found and the email's sender belongs to the page. The link SHALL be https, on the page's host or its hiring system, and never a tracking or redirect address. On a page whose host names a Workday company, the link SHALL be on that same host. Its words or path SHALL say verify, activate or confirm. Two different links SHALL give none. The server SHALL NOT open the link.

#### Scenario: A link and no code
- **WHEN** the envelope checks and the page's site emailed one verification link and no code
- **THEN** the server answers the link, the sender and the time

#### Scenario: The automatic check
- **WHEN** the automatic check runs and the site emailed only a link
- **THEN** the server answers that there is no code, and no link

#### Scenario: Another company on Workday
- **WHEN** the page is on one company's `myworkdayjobs.com` host and the link is on another's
- **THEN** no link is answered

#### Scenario: Two different links
- **WHEN** the emails hold two different verification links for the page
- **THEN** no link is answered

### Requirement: Nothing read for a code is kept
The server SHALL NOT store or log the code, the verification link, the subject or the body. Its answer SHALL hold only the code or the link, the sender, the time and whether the email matches the page, and SHALL NOT be cached.

#### Scenario: A code is found
- **WHEN** the server answers a code
- **THEN** no table and no log holds the code, the subject or the body

### Requirement: Settings helps a self-hoster set up Google sign-in
On a self-hosted server with no Google client, Settings > Integrations SHALL offer Copy Setup Prompt, a text the person can give an AI tool. The prompt SHALL tell the tool never to ask for or print a secret. While Gmail is connected with Google on a self-hosted server, the Gmail row SHALL say that a Google app in Testing mode needs a new sign-in every 7 days. The live site SHALL show neither.

#### Scenario: No Google client
- **WHEN** a person opens Settings > Integrations on a self-hosted server with no Google client and presses Copy Setup Prompt
- **THEN** the same text as in `docs/gmail-notifications.md` is copied

#### Scenario: The live site
- **WHEN** a person opens Settings > Integrations on the live site
- **THEN** neither the prompt nor the 7-day line is shown

### Requirement: The live site says Google has not approved it

While Google has not approved the live site's Gmail permissions, Gmail's row in Settings > Integrations there SHALL say that Google shows a warning and that only 100 people can connect. The note SHALL go away once the person connects with Google. A self-hosted server SHALL NOT show it.

#### Scenario: Not connected with Google

- **WHEN** a person on the live site has no Gmail connected, or uses an app password
- **THEN** the note shows under Gmail's row

#### Scenario: Connected with Google

- **WHEN** the person has connected Gmail with Google
- **THEN** the note is gone

#### Scenario: Self-hosted server

- **WHEN** the person uses a self-hosted server
- **THEN** the note does not show

### Requirement: Google is asked only for the permission in use

HireLoop SHALL ask Google to read mail only for verification codes or stage suggestions, and to send mail only when the person's own Gmail sends their notification emails. The live site SHALL NOT ask to send mail. A Gmail connected only for reading SHALL NOT send.

#### Scenario: Codes on the live site

- **WHEN** a person turns on Fill Verification Codes From Gmail on the live site
- **THEN** Google asks to let HireLoop read mail, and not to send it

#### Scenario: Both on a self-hosted server

- **WHEN** a person whose Gmail sends their notifications turns on codes
- **THEN** Google asks for both

### Requirement: A Gmail connect error uses HireLoop's own words
When connecting Gmail fails, Settings > Integrations SHALL show one of HireLoop's own sentences, chosen by a short code in the address. It SHALL NOT show text taken from the address.

#### Scenario: Google's consent was refused
- **WHEN** a person cancels on Google's page
- **THEN** Settings says that the Google sign-in was cancelled

#### Scenario: A crafted link
- **WHEN** a person opens a link to Settings whose error holds any other text
- **THEN** Settings says that Gmail sign-in failed and to try Connect again, and does not show that text

### Requirement: A link opens Google for verification codes
The website's Notifications settings SHALL offer an address that opens Google's consent page for Fill Verification Codes From Gmail at once. It SHALL do so only while the switch is off and Google's consent is what turns it on. The address SHALL NOT turn the switch on by itself.

#### Scenario: The switch is off
- **WHEN** a signed-in user opens the address with the switch off
- **THEN** Google asks for permission, and the switch is on after the user agrees

#### Scenario: No consent is needed
- **WHEN** the user's Gmail may already be read
- **THEN** the page shows the switch and leaves it off

### Requirement: Codes connect to Google once
Fill Verification Codes From Gmail SHALL show a Connect button, which opens Settings > Integrations, until Google lets HireLoop read the person's Gmail, and a switch after that. Turning the switch off and on again SHALL NOT open Google. When Google no longer accepts the permission, Connect SHALL show again.

#### Scenario: Not connected yet
- **WHEN** Google has not let HireLoop read the person's Gmail
- **THEN** the setting says to connect Gmail in Integrations, and Connect opens that page

#### Scenario: Off and on again
- **WHEN** a connected person turns codes off, saves, and turns them on again
- **THEN** codes are on without a visit to Google

#### Scenario: Google took the permission back
- **WHEN** a code check fails because Google no longer accepts the sign-in
- **THEN** the setting shows Connect again

#### Scenario: The extension after Google took it back
- **WHEN** Google no longer accepts the permission and the person presses the extension's envelope
- **THEN** it says to turn the setting on in HireLoop

#### Scenario: Google is only busy
- **WHEN** Google refuses a code check because of too many requests or an outage
- **THEN** codes stay on

### Requirement: Gmail is connected in Integrations
Settings > Integrations SHALL hold the Gmail connection, first in its list, and SHALL say what Gmail is used for. On the live site that is verification codes only. Settings > Notifications SHALL hold the switches in this order: Follow-Up Suggestions, Application Submitted, New Matches, Needs Your Input, Errors. Settings > Auto Apply SHALL hold Fill Verification Codes From Gmail, and Notifications SHALL link to it.

#### Scenario: The live site
- **WHEN** a person on the live site opens Settings > Integrations
- **THEN** Gmail's row says it is only needed to fill verification codes

#### Scenario: Connected for sending only
- **WHEN** a self-hosted server sends from a connected Gmail that it may not read
- **THEN** Integrations shows one Gmail row with Allow Verification Codes, not a second connection

#### Scenario: Gmail is disconnected
- **WHEN** a person disconnects Gmail in Integrations and opens Settings > Auto Apply
- **THEN** the verification codes row asks them to connect Gmail in Integrations
