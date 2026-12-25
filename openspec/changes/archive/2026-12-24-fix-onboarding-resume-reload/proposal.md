## Why

After saving a resume in onboarding and reloading, "Do you have a resume?" was asked again (issue #333). The step's answer and the resume made or saved lived only in the page's memory, and the page never read the account's resumes.

## What Changes

- Onboarding's page reads the account's uploaded and built resumes, and the resume step opens on the newest one (`saved-resume.ts`). Resumes tailored to one job do not count.
- That view has Replace Resume, which opens the upload.
- "Yes, I have one" is kept with the tab's draft, so a reload before the resume is saved returns to the upload.

## Impact

`frontend/src/app/onboarding/applicant/`. Two existing list reads on page load. No API change.
