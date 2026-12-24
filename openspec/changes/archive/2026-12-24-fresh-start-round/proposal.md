## Why

Testing a brand-new install found that onboarding ignored the resume's contact
details, city boxes gave no help, a list-first fresh Jobs page had no Simplify
or Jobright jobs for its first hour, and the job page buried its ATS score and
connections. #307's presence penalty of 0 also let a letter run away: on 15
real postings, 1 of 15 letters was cut off and 3 were too short, against none
at 1.5.

## What Changes

- Onboarding saves the resume's contact details where the profile has none,
  including a link behind the word "LinkedIn", which the reader dropped.
- Location boxes suggest cities from the GeoNames file the API already ships.
- Job Preferences turns job sources on and off (Company Job Boards, Simplify,
  Jobright) in place of hiring systems. The Jobs page gets a Source filter
  beside Job Site, which gains Select All. A card names the source first.
- The public lists are read when the `jobs` service starts.
- The job page has ATS Score and Connections tabs.
- Write a Cover Letter offers queued jobs too.
- Local AI uses temperature 0.2 with a presence penalty of 1.5.
- A redrawn upload popup, a wider Review Personal Info, and a "Tailor to a
  Job" link where a resume has no target job.
- The fact check reads "possess", and "Bachelor of Science" for "BS".

## Impact

`GET /places` is new. No migration: a hiring system saved in
`hidden_job_sites` is ignored. No new outbound call.
