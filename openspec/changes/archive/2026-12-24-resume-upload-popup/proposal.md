## Why

While a resume was read the user could click to another page and miss the
result. And a user who deleted their old resume and uploaded a newer one kept
the old contact details: an upload fills only empty profile fields, and nothing
said the new resume differed.

## What Changes

- A popup with a loading bar covers the page while an uploaded resume is read.
- When the uploaded resume is the primary one and differs from the profile, Review Personal Info opens by itself.

## Impact

`frontend/` only: the Resumes page, Experiences and the job resume picker. Onboarding keeps its own reading screen.
