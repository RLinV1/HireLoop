## ADDED Requirements

### Requirement: An uploaded resume keeps a clean name and bounded fields

The server SHALL keep an uploaded resume's file name without a folder path or control characters, at most 255 characters with its extension kept. It SHALL refuse with 422, before the file is read or stored, an upload that removes more than 500 skills or one skill longer than 200 characters.

#### Scenario: A browser sends the folder path

- **WHEN** a student uploads a resume whose name arrives as `C:\Users\sam\resume.pdf`
- **THEN** the resume is kept and shown as `resume.pdf`

#### Scenario: Too many removed skills

- **WHEN** an upload names 501 removed skills
- **THEN** the server answers 422 and keeps no resume and no file
