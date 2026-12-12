## ADDED Requirements

### Requirement: A form is filled from the resume it gets
The extension SHALL fill a form's name, contact details, links, jobs and
schools from the resume the form gets: an uploaded resume's header and its
own entries, or the entries a built resume shows. It SHALL keep the
profile's value for any of these the resume does not show, and SHALL always
take Application answers (work authorization, sponsorship, EEO, address)
from the profile.

#### Scenario: A starred upload with another name
- **WHEN** the starred resume is an upload whose header reads "RAY LIN" and ray@resume.dev, and the profile says "Sam Seeker"
- **THEN** the form's name fields get Ray and Lin and its email gets ray@resume.dev

#### Scenario: A built resume
- **WHEN** the form gets a built resume
- **THEN** its name and contact come from the profile, and its jobs and schools are the ones that resume shows

#### Scenario: Switching resume refills
- **WHEN** the applicant switches resume in the panel
- **THEN** the text fields the old resume filled, and that nobody changed, are filled again from the new resume
