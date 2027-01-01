## Why
On PayPal's Eightfold form the panel said "Open a job to fill it" while it was filling. It left seven questions the applicant had already answered in HireLoop, a required nondisclosure box and a box for today's date.

## What Changes
- Eightfold is a known hiring system: the panel shows the job's title.
- "Have you worked here before?" applies on every site, not only Workday.
- Conflict questions (a competing business, relatives or close friends at the company or in government, a referral by a merchant) take the saved No, marked to check. A saved Yes never answers them.
- A required nondisclosure agreement is ticked. An optional one, a non-compete and arbitration are not.
- A date box with its own calendar gets the date by a click on that day, never a key press.

## Impact
`extension/src/`, My Profile > By Site, and the Auto Apply permission text, which now names nondisclosure agreements. No API change, no new request.
