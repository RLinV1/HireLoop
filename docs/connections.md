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

HireLoop itself reads no site to find people. It has four sources and the
applicant's own imported connections ("People you know", below):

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
4. **A web search that names people.** The page lists them first, under
   **People to Contact**, with the search links below as extras (**More Ways
   to Look**; Raymond asked for real people, 2026-12-26). It runs one of three
   ways:
   - **The applicant's own API key** (Settings > AI Models), through the
     provider's own web search (`ai_keys.search_web`: Anthropic's
     `web_search_20260318`, called directly, at most 6 searches; OpenAI's
     `web_search`). It costs them about $0.01 a search plus tokens and doesn't
     count against the drafted answer limit. `connections.on_pages` drops
     anyone whose source is not a page the search returned, so a made-up link
     never shows. One search has 90 seconds in all.
   - **Their own Claude or ChatGPT over MCP.** The page's **Copy a Prompt for
     Claude or ChatGPT** gives them `claude_prompt`; their assistant searches
     and saves with the `save_people_to_contact` tool (docs/claude-mcp.md).
   - **The server's search model**, when `SCOUT_ENDPOINTS_SEARCH` is set
     (Groq's `groq/compound`, Perplexity's `sonar`) and the applicant has no
     key. It counts against the drafted answer limit like a note.

   Every way sends the company, the role, the team that hires and the
   applicant's schools, nothing else about them (`search_prompt`), and asks
   only for people a page found today says work there, with no contact details.
   `checked_people` keeps at most 8 with an https source, once each. The reply
   is plain text, not a JSON schema, because Groq's compound models take no
   `response_format`.

   The people found are kept per applicant and company (`found_people`,
   `queries/found_people.py`, at most 300 companies) and shown at once the next
   time. A new search that finds someone replaces them. They are never read for
   another account and go with the account. HireLoop never opens a source.

Each person is a small card (`person-card.tsx`): initials in the color of how
they fit, the company's logo, name, title and reason, with **LinkedIn Profile**
when the search found it, else **Find on LinkedIn**, a search for their name at
the company (`linkedInFor`; never a guessed profile). There are no photos
(Raymond's call, 2026-12-26): LinkedIn's terms forbid taking its photos, and one
guessed from a name could show a stranger. A contact the posting gives an email for
shows the address itself as text, beside its **Email** link. **Draft a Note** opens a popup
(`note-draft.tsx`).

## Routes

| Route | Use |
| --- | --- |
| `GET /jobs/{id}/connections` | A job the Jobs page lists. A signed-in applicant also gets one they track that the Jobs page doesn't list (an auto-tracked job, or a posting that closed after they applied). Signed out: no alumni searches. 404 for any other job, another applicant's tracked job included. |
| `GET /companies/{key}/connections` | One company's recruiter, alumni and team-page searches and the contacts its current postings name. Signed out: no alumni searches. 404 for a company with no listed posting. A note or web search from there sends the company's name with no job. |
| `POST /connections/search` | The live web search: `job_posting_id` or the job's company and title. 503 with neither an own key nor `SCOUT_ENDPOINTS_SEARCH`, or when none answers; 429 past the limit on the server's model. On the connections answers, `web_search` says whether to offer it, `found` holds the people kept and `claude_prompt` the prompt to copy. |
| `POST /connections/note` | The drafted note: `kind`, optional `name` or `school`, and `job_posting_id` or the job's company, title and text. 429 past the limit, 503 with no model. |

## Rules

- A search link is drawn only when it is https on `www.linkedin.com` or
  `www.google.com` (`frontend/src/lib/connections.ts`).
- The web app shows connections before the applicant applies (the person's
  call, 2026-12-22). `POST /autofill/connections` was removed with the extension's
  section; a job's id is the only way in.
- The people found are never written to the logs, and never sent to a model,
  except the one name a drafted note is for.
- The search chain never falls back to the default chain or the stack's
  Ollama (`ScoutSettings.search_chain`): a model that can't search would
  make people up.
- A web search's source link may be any https page (`sourceHref`), drawn
  with `rel="noopener noreferrer nofollow"`. The page says the people were
  found by AI and to check each source.

## Setting up web search on the server

An applicant's own key needs no setup here. To search with no key, add a model to the `.env` and restart the API:

```
SCOUT_ENDPOINTS_SEARCH=[{"base_url": "https://api.groq.com/openai/v1", "model": "groq/compound-mini", "api_key": "<your Groq key>"}]
```

or Perplexity: `{"base_url": "https://api.perplexity.ai", "model": "sonar", "api_key": "<your key>"}`.
Any OpenAI-compatible model that searches by itself works. The provider
bills its own searches.

## People you know

The applicant may upload `Connections.csv`, the file LinkedIn gives each member
(Settings, Data Privacy, Get a Copy of Your Data, Connections), in Settings >
Integrations. The upload is a drop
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
- `services/connections.job_fit` ranks them by their job title against the
  posting's, before the list is cut to 10: recruiters, likely hiring leads,
  the same job, the same field, then everyone else, newest first in each. The
  answer carries `kind` (the card's badge) and `why`. Fixed rules only: never
  send a name or title to a model. A company page has no job title, so only
  recruiters move up there.
- `can_import` is true for a signed-in applicant with no import. Possible
  Connections then links to Settings > Integrations.

## Open

- Gmail contacts could name people too. Not built.
