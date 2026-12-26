# gmail-updates Specification

## Purpose

How HireLoop reads application emails from the user's own Gmail, when they turn it on, and suggests a stage change for them to accept or dismiss.

## Requirements

### Requirement: Reading Gmail is off until the user turns it on
HireLoop SHALL read a user's Gmail only after the user turns on suggested stage changes and grants Google's read-only permission. It SHALL NOT read with an app password, and SHALL NOT offer reading on the live site. The user SHALL be able to turn it off. Disconnecting Gmail SHALL delete the suggestions still waiting.

#### Scenario: Gmail connected for notifications only
- **WHEN** a user connected Gmail and did not turn on suggestions
- **THEN** HireLoop reads none of their email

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
