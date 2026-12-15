# android-app Specification

## Purpose

The Android companion app: swiping on auto-apply matches (right queues, left
skips) and statistics on the applicant's applications. It never fills or
submits an application. Notes: `android/CLAUDE.md`.

## Requirements

### Requirement: A right swipe queues a job for auto apply

The Android app SHALL deal the applicant's auto-apply matches as cards, best first, and a right swipe SHALL queue the job on the top card for auto apply. The app SHALL NOT fill or submit any application.

#### Scenario: Right swipe on a match

- **WHEN** the applicant swipes right on a job they have no application for
- **THEN** the job is queued for auto apply and the next match is shown

#### Scenario: Server unreachable

- **WHEN** the applicant swipes and the server can't be reached
- **THEN** the card comes back on top with a sentence saying the server couldn't be reached

### Requirement: A left swipe skips a job for good

A left swipe SHALL save the job as skipped, so the matches never show it again. A job that already has an application past saved SHALL keep its stage.

#### Scenario: Left swipe on a match

- **WHEN** the applicant swipes left on a job they have no application for
- **THEN** its application is skipped and later matches leave it out

#### Scenario: Left swipe on a queued job

- **WHEN** the job is already queued
- **THEN** it stays queued

### Requirement: Undo takes back the last swipe

The app SHALL offer Undo for the last swipe that changed the job's stage. Undo SHALL take a queued job out of the queue, or a skipped job back to no application, and put its card back on top.

#### Scenario: Undo a right swipe

- **WHEN** the applicant swipes right and presses Undo before the extension starts the job
- **THEN** the job leaves the queue and its card is on top again

### Requirement: Statistics come from the applications list

The app SHALL show how many jobs the applicant applied to in total and in the last 7 days, how many are queued and need them, the share that heard back and the share that reached an interview, applications per week for 8 weeks, and the count at each stage.

#### Scenario: Rates with no applications

- **WHEN** the applicant has applied to nothing
- **THEN** the rates show no value instead of 0%

### Requirement: The app talks only to the server its user typed

The app SHALL accept an `https://` address anywhere and an `http://` address only on a private network, SHALL check that the address answers as a HireLoop API before sending a password, and SHALL follow no redirect.

#### Scenario: Plain http to a public address

- **WHEN** the applicant enters `http://api.example.com`
- **THEN** the app refuses it and asks for `https://`
