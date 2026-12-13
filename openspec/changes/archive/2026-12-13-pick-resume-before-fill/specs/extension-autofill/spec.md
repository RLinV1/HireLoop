## ADDED Requirements

### Requirement: The resume is picked before the fill
The side panel SHALL offer, before a fill, the applicant's resumes for the
active tab with the one its form gets selected, and SHALL keep a pick for
that tab only, so the fill attaches the picked resume.

#### Scenario: Picking another resume before pressing Fill
- **WHEN** the applicant picks "backend.pdf" under "Resume for this job" and presses Fill
- **THEN** the form's resume field gets backend.pdf and its text fields are filled from that resume

#### Scenario: Another tab
- **WHEN** the applicant picked a resume on one tab
- **THEN** a form in another tab still gets its own resume (tailored, else starred)

### Requirement: The AI writes a form's answers from the resume it gets
Drafted answers and questions sent to the applicant's own Claude SHALL be
written from the entries and skills of the resume the form gets: the one
picked for the tab, else the form's own pick. A resume that is not the
applicant's SHALL never be used.

#### Scenario: A drafted answer
- **WHEN** the tab's resume is an upload that lists only Globex, and the bank also holds Acme
- **THEN** the drafted answer's facts hold Globex and not Acme

#### Scenario: Ask Claude
- **WHEN** the applicant presses Ask Claude on a form whose tab uses "backend.pdf"
- **THEN** get_pending_questions gives that form a resume named backend.pdf with that resume's experience

### Requirement: Auto Apply uses the resume picked on Up Next
When the queue opens a job whose application names a resume picked on Up
Next, the extension SHALL set that tab's resume to it before the tab is
filled.

#### Scenario: A job with a picked resume
- **WHEN** the queue opens a job whose application was sent with "Data resume"
- **THEN** that tab's fill attaches Data resume and its AI answers read it
