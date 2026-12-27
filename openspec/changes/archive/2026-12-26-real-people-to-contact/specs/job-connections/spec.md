## REMOVED Requirements

### Requirement: A live web search finds people only when a search model is set

**Reason**: The search also runs on the applicant's own key or their own
Claude or ChatGPT, and the people found are kept.
**Migration**: See "A web search finds people by name".

## MODIFIED Requirements

### Requirement: Possible connections come from the posting and from searches the applicant opens
For a job, HireLoop SHALL list the people and recruiting inboxes its posting
names, and people searches for the company's recruiters, the team that hires
for the title, people in the same role, alumni of each school in the
applicant's experience bank (at most three), and the employer's own site.
HireLoop SHALL only build each search's address. It SHALL NOT open the
search, or read LinkedIn or any other site for it.

#### Scenario: A posting that names its recruiter
- **WHEN** the posting says "Recruiter: Jane Doe"
- **THEN** the connections list Jane Doe as the recruiter, named in the posting

#### Scenario: Addresses that are not for networking
- **WHEN** the posting lists careers@acme.com, privacy@acme.com and accommodations@acme.com
- **THEN** only careers@acme.com is listed, as a recruiting inbox

#### Scenario: Alumni of the applicant's school
- **WHEN** a signed-in applicant's experience bank has an education entry at Stony Brook University
- **THEN** a "Stony Brook University alumni at Acme" search is listed, and a signed-out visitor sees no alumni search

#### Scenario: No company
- **WHEN** the job has no company name
- **THEN** no search is listed

## ADDED Requirements

### Requirement: A web search finds people by name
A signed-in applicant SHALL be able to search the web for people at a company
with their own Anthropic or OpenAI key, else with the server's search model
(`SCOUT_ENDPOINTS_SEARCH`). The model SHALL be sent only the company, the role
and the applicant's schools. Each person shown SHALL come with an https page
that names them. A search on an own key SHALL NOT count against the daily
limit. HireLoop SHALL NOT fall back to a model that can't search.

#### Scenario: Neither a key nor a search model
- **WHEN** the applicant has no key and `SCOUT_ENDPOINTS_SEARCH` is unset
- **THEN** no Find People button is shown, the page links to AI settings, and the search route answers 503

#### Scenario: A page the search never returned
- **WHEN** an own key's model names someone with a source its search did not return
- **THEN** that person is not shown or kept

### Requirement: The applicant's own Claude or ChatGPT saves the people it finds
Possible Connections SHALL offer a signed-in applicant a prompt to copy. An
assistant connected over MCP SHALL save the people it finds with
`save_people_to_contact`, each with an https page. A person with no such page
SHALL be left out.

#### Scenario: People saved from Claude
- **WHEN** the applicant's Claude saves two people at Acme and the applicant reloads an Acme job
- **THEN** both are listed under People to Contact

### Requirement: The people found are kept for the applicant who asked
HireLoop SHALL keep the people found per applicant and company, and a new
search that finds someone SHALL replace them. They SHALL never be shown to
another account, and SHALL go when the account is deleted.

#### Scenario: A search that finds no one
- **WHEN** an applicant searches again and no one is found
- **THEN** the people kept before stay

### Requirement: Real people come before search links
Possible Connections SHALL list the people the applicant knows, the people
found and the posting's contacts first. LinkedIn and Google searches SHALL
come last, under More Ways to Look. Each person SHALL have a card with their
initials, the company's logo, their title and how they fit. Each card SHALL
link to their LinkedIn profile, or to a LinkedIn search for them when the profile
is not known. No photo SHALL show. Draft a Note SHALL open a popup with the note.

#### Scenario: A job with people found
- **WHEN** an applicant opens a job at a company with people found
- **THEN** their names, titles and sources are above the search links
