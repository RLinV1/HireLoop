# app-parity Specification

## Purpose

Keep the Android, iPhone, Windows and Mac apps in step with the website: one shared list of what the screens offer, checked so that no part falls behind.

## Requirements

### Requirement: One list of the Jobs page's filters
The API SHALL serve the Jobs page's filters, with their titles, kinds, choices and limits, at `GET /app-contract` without a sign-in, and the website SHALL offer the same choices from the same list.

#### Scenario: An app asks for the filters
- **WHEN** an app with no session requests `GET /app-contract`
- **THEN** it gets every filter the Jobs page has, but Auto Apply Supported, with a `version`

#### Scenario: A choice is added
- **WHEN** a choice is added to `shared/app-contract.json` and its copies are written
- **THEN** the website offers it and `GET /app-contract` lists it, with no other list to edit

### Requirement: Copies of the shared list never differ
The required checks SHALL fail when a shipped copy of a file in `shared/` differs from it.

#### Scenario: Someone edits a copy
- **WHEN** a pull request changes `backend/data/app-contract.json` alone
- **THEN** the Frontend check fails and names the file and the command that fixes it

### Requirement: Rules the apps work out are checked with the same examples

The Android app's, the iPhone app's and the website's tests SHALL run the examples in `shared/parity-cases.json` for every rule each of them works out itself.

#### Scenario: One app falls behind

- **WHEN** an example changes and an app still gives the old answer
- **THEN** that app's tests fail

### Requirement: Labels and statistics read only the stages
The API SHALL offer the applicant's applications as job id, stage and applied date alone, to that applicant only. The website's job buttons and the phones' statistics SHALL read that, not the full list. A phone SHALL read the full list from a server without the route.

#### Scenario: Statistics on a current server
- **WHEN** the Auto Apply tab loads its statistics
- **THEN** the app asks for the stages only

#### Scenario: Statistics on an older server
- **WHEN** the server has no stages route
- **THEN** the app counts from the full list and shows the same numbers
