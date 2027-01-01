## Why

Raymond asked for three things on one Workday application (2027-01-01):

- "Have you ever been employed at a Ryan entity?" was left blank, though he saved No to "Have you worked here before?". "at a ..." read as any employer.
- "Have you ever applied for a position at a Ryan entity?" should follow the same No, and only when HireLoop is sure.
- The site refused `https://linkedin.com/in/...`: it wants `www.`.

## What Changes

- One named entity, affiliate or subsidiary counts as the company.
- The saved No also answers "applied here before", only when the tracker has no application to that company. `GET /autofill/me` sends the companies already applied to.
- LinkedIn links are written as `https://www.linkedin.com/...`, also over the same link a site marked wrong.
