# document-names Specification

## Purpose

How HireLoop names a document a user adds, so two of their documents never share a name.

## Requirements

### Requirement: A new document never takes a name the user already has
The server SHALL save a new resume, cover letter or transcript whose name another of the user's documents has with the next free number at the end of its name, starting at `_2`, before the file's extension. It SHALL compare names ignoring case, only among the same user's documents, and SHALL NOT change the name of a document already saved.

#### Scenario: The same file name twice
- **WHEN** a user who has `Resume.pdf` uploads a different resume named `Resume.pdf`, and then another
- **THEN** they are saved as `Resume_2.pdf` and `Resume_3.pdf`

#### Scenario: A name that already ends in a number
- **WHEN** a user who has `Resume_2.pdf` uploads a different resume named `Resume_2.pdf`
- **THEN** it is saved as `Resume_3.pdf`

#### Scenario: A year is not a count
- **WHEN** a user who has `Resume_2026.pdf` uploads a different resume named `Resume_2026.pdf`
- **THEN** it is saved as `Resume_2026_2.pdf`

#### Scenario: A document with no extension
- **WHEN** a user who has a cover letter named `General` saves another named `General`
- **THEN** it is saved as `General_2`

#### Scenario: Two uploads at once
- **WHEN** two different resumes named `Resume.pdf` are uploaded at the same time
- **THEN** one is saved as `Resume.pdf` and the other as `Resume_2.pdf`

#### Scenario: A copy of a resume
- **WHEN** the user makes a copy of a resume named `General SWE`
- **THEN** the copy is named `General SWE_2`

### Requirement: The same document twice is still refused
The server SHALL refuse an uploaded resume or cover letter with the same text as one the user has, and SHALL NOT save it under a numbered name.

#### Scenario: The same resume again
- **WHEN** a user uploads a resume they already uploaded, under any name
- **THEN** the server answers 409 with the name of the one they have
