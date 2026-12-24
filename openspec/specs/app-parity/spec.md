# app-parity Specification

## Purpose

TBD - created by archiving change app-contract. Update Purpose after archive.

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
