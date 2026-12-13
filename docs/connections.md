# Possible connections

For each job, HireLoop suggests people the applicant could reach out to:
recruiters, the team that hires for the role, people doing the job now, and
alumni of their schools at the company. It shows on the job page's Company
tab and in the extension's side panel review ("Possible connections").

## Where the people come from

HireLoop reads no site to find people. It has three sources:

1. **The posting's own contacts.** `services/connections.contacts_in_posting`
   reads the description for names after a label ("Recruiter: Jane Doe",
   "Hiring Manager - Sam Lee", "Reports to: ...") and for email addresses.
   A recruiting inbox (careers@, jobs@, talent@ ...) is labeled as one.
   Privacy, legal, accommodation, support and no-reply addresses are left
   out: those desks are not for networking. At most 5. Read on each request
   and never stored.
2. **People searches.** `search_links` builds LinkedIn people searches
   (`/search/results/people/?keywords=...`) for the company's recruiters, the
   team lead for the title (`team_lead`: "engineering manager", "design
   manager" ...), people in the same role (`role_core`, the title without its
   level or season) and alumni of each school in the applicant's education
   entries (at most 3, newest first, `queries/connections.schools_of`). With
   the employer's domain it adds a web search of that site for team pages.
   HireLoop builds only the address. The applicant's own browser opens it,
   signed in as them. LinkedIn's terms forbid scraping, so HireLoop never
   fetches these pages, and the stack makes no new outbound call.
3. **A drafted note.** `POST /connections/note` has the large model write a
   60 to 110 word first message from the experience bank (`note_prompt`;
   the posting and names are fenced as data). It counts against the drafted
   answer limit (`AI_AUTOFILL_CAP`). The applicant edits it, copies it and
   sends it themselves. HireLoop never sends a message.

## Routes

| Route | Use |
| --- | --- |
| `GET /jobs/{id}/connections` | A listed job. Signed out: no alumni searches. 404 for a job that isn't listed. |
| `POST /autofill/connections` | The extension's open page: its saved posting when the address matches one, else the page's company, title and text. Applicant accounts only. |
| `POST /connections/note` | The drafted note: `kind`, optional `name` or `school`, and `job_posting_id` or the page's company, title and text. 429 past the limit, 503 with no model. |

## Rules

- A search link is drawn only when it is https on `www.linkedin.com` or
  `www.google.com` (`frontend/src/lib/connections.ts`, `extension/src/content/panel.js`).
  A new search host needs both lists changed.
- The extension loads connections only when the section is opened, so a
  fill never waits on them.
- Nothing about the people found is written to the database or the logs.

## Open

- The user's own contacts (a LinkedIn connections export, or Gmail contacts)
  could rank the searches or name people directly. Not built: it needs an
  import, a table and a retention rule.
