# Possible connections

For each job, HireLoop suggests people the applicant could reach out to:
recruiters, the team that hires for the role, people doing the job now, and
alumni of their schools at the company. It shows in the web app only, before
applying too: in the job page's Overview, on the application's own page and on
the company's page (`/companies/{key}`), which lists recruiter, alumni and
team-page searches and the contacts its newest 20 postings name (at most 5,
each with its posting). The extension no longer shows it, so the side panel
stays short and the extension keeps nothing about people.

## Where the people come from

HireLoop itself reads no site to find people. It has three sources, a fourth
that is off until a web search model is set, and the applicant's own imported
connections ("People you know", below):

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
   fetches these pages.
3. **A drafted note.** `POST /connections/note` has the large model write a
   60 to 110 word first message from the experience bank (`note_prompt`;
   the posting and names are fenced as data). It counts against the drafted
   answer limit (`AI_AUTOFILL_CAP`). The applicant edits it, copies it and
   sends it themselves. HireLoop never sends a message. The reply's `claims`
   are what the applicant's facts do not hold (docs/cover_letters.md), shown
   under the note.
4. **A live web search (off by default).** With `SCOUT_ENDPOINTS_SEARCH`
   set to a model that searches the web on its own (Groq's
   `groq/compound`, Perplexity's `sonar`), the page offers **Search the Web
   for People**. `POST /connections/search` sends the model the company,
   the role, the team that hires and the applicant's schools, nothing else
   about them (`search_prompt`). The model's provider runs the searches.
   The model must name only people a page it found says work there, each
   with that page's address, and no contact details. `people_in_reply`
   keeps at most 8 with an https source, once each, and drops any reply
   that isn't the asked-for JSON. The answer is plain text, not a JSON
   schema, because Groq's compound models take no `response_format`. The
   people are shown once with **Source** links the applicant opens and
   checks; HireLoop never opens them and stores nothing. It counts against
   the drafted answer limit like a note.

## Routes

| Route | Use |
| --- | --- |
| `GET /jobs/{id}/connections` | A job the Jobs page lists. A signed-in applicant also gets one they track that the Jobs page doesn't list (an auto-tracked job, or a posting that closed after they applied). Signed out: no alumni searches. 404 for any other job, another applicant's tracked job included. |
| `GET /companies/{key}/connections` | One company's recruiter, alumni and team-page searches and the contacts its current postings name. Signed out: no alumni searches. 404 for a company with no listed posting. A note or web search from there sends the company's name with no job. |
| `POST /connections/search` | The live web search: `job_posting_id` or the job's company and title. 503 when `SCOUT_ENDPOINTS_SEARCH` is unset or no search model answers, 429 past the limit. `web_search` on the connections answer says whether to offer it. |
| `POST /connections/note` | The drafted note: `kind`, optional `name` or `school`, and `job_posting_id` or the job's company, title and text. 429 past the limit, 503 with no model. |

## Rules

- A search link is drawn only when it is https on `www.linkedin.com` or
  `www.google.com` (`frontend/src/lib/connections.ts`).
- The web app shows connections before the applicant applies (the person's
  call, 2026-12-22). `POST /autofill/connections` was removed with the extension's
  section; a job's id is the only way in.
- Nothing about the people found is written to the database or the logs; the
  applicant's own imported file is the exception ("People you know").
- The search chain never falls back to the default chain or the stack's
  Ollama (`ScoutSettings.search_chain`): a model that can't search would
  make people up.
- A web search's source link may be any https page (`sourceHref`), drawn
  with `rel="noopener noreferrer nofollow"`. The page says the people were
  found by AI and to check each source.

## Setting up web search

Add a search model to the `.env` and restart the API:

```
SCOUT_ENDPOINTS_SEARCH=[{"base_url": "https://api.groq.com/openai/v1", "model": "groq/compound-mini", "api_key": "<your Groq key>"}]
```

or Perplexity: `{"base_url": "https://api.perplexity.ai", "model": "sonar", "api_key": "<your key>"}`.
Any OpenAI-compatible model that searches by itself works. The provider
bills its own searches.

## People you know

The applicant may upload `Connections.csv`, the file LinkedIn gives each member
(Settings, Data Privacy, Get a Copy of Your Data, Connections), in Settings >
Integrations. It is the one list of people HireLoop stores. The upload is a drop
area (`ResumeUpload` with its `zone` option); `connectionsFilesError` in
`frontend/src/lib/known-people.ts` refuses a wrong type, a .zip, several files or
over 5 MB before anything is sent.

| Route | Use |
| --- | --- |
| `GET /connections/mine` | Count and import date. |
| `PUT /connections/mine` | Upload. Replaces the import in one transaction. |
| `DELETE /connections/mine` | Remove all. |

- `services/linkedin_import.py` reads it: 5 MB and 30,000 rows at most (every
  line counts, blank ones too, with 100 more allowed for the notes), the
  header found by its column names after the "Notes:" lines. A refused file, or
  one with no connections, keeps the old import. A profile address is kept only
  as `https://www.linkedin.com/...`.
- The email column is never read into a row, so it is never stored.
- A company matches by `briefs.company_key`, the fold behind `company_briefs`.
  When either name has letters outside a-z, the casefolded names must also be
  equal (`same_company`), since the fold drops those letters. A name with no
  a-z letter or digit matches nothing.
  A near name ("Acme Labs" for "Acme") is not a match. Another surface gets
  them from `queries/linkedin_connections.people_at`.
- These are other people's details: never log them, never send them to a model,
  analytics or any server, and never read them for another account. They are not
  in `note_prompt` or `search_prompt`, and there is no drafted note for them.
  `linkedin_connections` cascades with the account. Kept until the applicant
  replaces or removes them.
- `GET /jobs/{id}/connections` and `GET /companies/{key}/connections` add them
  as `known` for a signed-in applicant (`routers/connections.add_known`); a
  company matches under any spelling the directory groups under it. The page
  lists them first.
- `can_import` is true for a signed-in applicant with no import. Possible
  Connections then links to Settings > Integrations.

## Open

- Gmail contacts could name people too. Not built.
