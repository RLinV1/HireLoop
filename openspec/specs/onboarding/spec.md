# onboarding Specification

## Purpose

How onboarding shows a new user what HireLoop read from their resume, so they can check and fix it before saving.

## Requirements

### Requirement: The resume reading starts collapsed
Onboarding's "Check what HireLoop found" step SHALL show each entry it read
from the resume closed, with its title, dates, place and any missing-detail
badges, and SHALL open an entry's details and bullets when the user clicks
it. Each entry SHALL keep its pencil to edit it.

#### Scenario: A resume with several jobs
- **WHEN** the user uploads a resume with four jobs and the reading shows
- **THEN** each job shows as one closed row in the Work Experience card, with no bullets showing

#### Scenario: Open an entry to fix it
- **WHEN** the user clicks a closed entry
- **THEN** its details and bullets show, and the pencil opens the editor for it

### Requirement: An uploaded resume keeps a clean name and bounded fields

The server SHALL keep an uploaded resume's file name without a folder path or control characters, at most 255 characters with its extension kept. It SHALL refuse with 422, before the file is read or stored, an upload that removes more than 500 skills or one skill longer than 200 characters.

#### Scenario: A browser sends the folder path

- **WHEN** a student uploads a resume whose name arrives as `C:\Users\sam\resume.pdf`
- **THEN** the resume is kept and shown as `resume.pdf`

#### Scenario: Too many removed skills

- **WHEN** an upload names 501 removed skills
- **THEN** the server answers 422 and keeps no resume and no file

### Requirement: A place is never read as an organization's name
When a reading of a resume gives an entry the same text as its organization
and its location, HireLoop SHALL keep it as the location only.

#### Scenario: A school with its city
- **WHEN** the model reads "North Carolina State University" with "Raleigh, NC" as both organization and location
- **THEN** the school is saved with that name and location and no organization
