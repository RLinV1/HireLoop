# job-connections Specification

## Purpose

Who an applicant could reach out to about a job: the recruiters and inboxes the
posting names, people searches the applicant opens themselves, and an optional
AI-drafted note they send on their own. HireLoop never messages anyone.
Design notes: `docs/connections.md`.

## Requirements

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

### Requirement: Search links open only known search pages
The web app SHALL draw a search link only when it is an https address on
www.linkedin.com or www.google.com, opened in a new tab.

#### Scenario: A link to another host
- **WHEN** an answer holds a search whose address is on another host or uses another scheme
- **THEN** that search is not drawn

### Requirement: A drafted note is the applicant's to send
A signed-in applicant SHALL be able to draft a short first note to any
possible connection. The note SHALL be written from their experience bank
by the model set in Settings > AI Models, count against the daily drafted
answer limit, and appear in a box to edit and copy. HireLoop SHALL NOT send
it.

#### Scenario: Drafting a note to an alum
- **WHEN** the applicant presses Draft a note on the alumni search
- **THEN** the note is addressed to a fellow alum of that school and shows in an editable box with Copy

#### Scenario: Past the daily limit
- **WHEN** the applicant has no drafted answers left today
- **THEN** no note is written and the applicant is told the limit resets at midnight UTC

### Requirement: The Company tab shows only real content
The job page SHALL show its Company tab only when it holds something: a fact from the checked company brief, the posting's own company text, or the employer's website. The tab SHALL NOT say HireLoop has no notes on the company. With none of these, the tab SHALL NOT show and a link to `?tab=company` SHALL open the Overview.

#### Scenario: A company with no brief and only a website
- **WHEN** a job's company has a website and no brief or posting text
- **THEN** the Company tab shows the website link and no line about notes

#### Scenario: Nothing to show
- **WHEN** a job has no brief facts, no company text in its posting, and no website
- **THEN** the job page shows no Company tab

#### Scenario: A link to the hidden tab
- **WHEN** someone opens the job page with `?tab=company` and the Company tab is hidden
- **THEN** the Overview opens with no error

#### Scenario: Connections after applying
- **WHEN** a job has nothing else for the tab and the applicant applies to it
- **THEN** the tab stays hidden, since Possible Connections have their own tab

### Requirement: Possible connections show in the web app at once
The web app SHALL show a job's possible connections before the applicant has
applied: in the job page's Connections tab, on the application's own page, and, for a
company, on its company page. The extension SHALL NOT show them. A signed-in
applicant SHALL also get them for a job they track that the Jobs page doesn't
list, or one that closed after they applied, and SHALL NOT get another
applicant's tracked job. The route `POST /autofill/connections` SHALL NOT
exist.

#### Scenario: A job not applied to yet
- **WHEN** someone signed in opens a job they have not applied to
- **THEN** its Connections tab shows Possible Connections

#### Scenario: A job the Jobs page doesn't list
- **WHEN** a signed-in applicant tracks a job added by link, or a posting that closed after they applied
- **THEN** its connections are listed

#### Scenario: Another applicant's tracked job
- **WHEN** a signed-in applicant asks for the connections of a job only another applicant tracks
- **THEN** the answer is 404

#### Scenario: The extension
- **WHEN** the applicant fills a form in the extension
- **THEN** the side panel shows no Possible connections

### Requirement: A company's possible connections
A company's page SHALL list recruiter and team-page searches, alumni searches
for a signed-in applicant's schools, and at most five contacts its current
postings name, each once, with a link to the posting that names them.

#### Scenario: A contact named by two postings
- **WHEN** two postings of one company name Jane Doe
- **THEN** Jane Doe is listed once, with one of those postings

#### Scenario: Signed out
- **WHEN** the company connections are asked for without a token
- **THEN** there is no alumni search

### Requirement: An applicant imports their own LinkedIn connections file
A signed-in applicant SHALL be able to upload the Connections.csv LinkedIn gives
them, replace it, and remove it. The file SHALL be at most 5 MB and 30,000
connections. HireLoop SHALL store each person's name, www.linkedin.com profile
address, company, position and connection date, and SHALL NOT store their email
address.

#### Scenario: A file that is not the export
- **WHEN** the applicant uploads another file over an earlier import
- **THEN** it is refused with a message naming Connections.csv and the earlier import stays

#### Scenario: Removing the import
- **WHEN** the applicant presses Remove All and confirms
- **THEN** every imported connection is deleted

### Requirement: The upload is a drop area that refuses a wrong file
The upload SHALL be a drop area that also opens the file picker by click, tap,
Enter or Space. A wrong type, a .zip, more than one file or a file over 5 MB
SHALL be refused with a message before anything is uploaded, and a file dropped
beside the area SHALL NOT be opened by the browser.

#### Scenario: Dropping LinkedIn's .zip
- **WHEN** the applicant drops the downloaded .zip on the area
- **THEN** they are told to unzip it and choose Connections.csv, and nothing is uploaded

### Requirement: Imported connections are private to the applicant
HireLoop SHALL NOT open or read LinkedIn, log the imported details or send them
to a model or another server. Another account SHALL NOT read them, and deleting
the account SHALL delete them.

#### Scenario: Another applicant
- **WHEN** a second applicant asks for connections at the same company
- **THEN** none of the first applicant's are listed

### Requirement: Possible Connections names the people the applicant knows first
Where a job's Possible Connections shows, the web app SHALL first list the
imported people whose company matches the job's company by the folded company
name (case, punctuation and endings like "Inc." ignored), at most 10 with a
count of the rest, each name linking to their profile. A near name SHALL NOT
match.

#### Scenario: The same company written two ways
- **WHEN** the job's company is "Acme" and an imported person works at "Acme, Inc."
- **THEN** that person is listed under People You Know at Acme

#### Scenario: Names that differ only in other letters
- **WHEN** the job's company is "ABC 商事" and an imported person works at "ABC 銀行"
- **THEN** that person is not listed

#### Scenario: A near name
- **WHEN** the job's company is "Acme" and an imported person works at "Acme Labs"
- **THEN** that person is not listed

### Requirement: A company page names the people the applicant knows there
A company's Possible Connections SHALL list the signed-in applicant's imported
people who work there under any spelling of the company's name, as on a job.
A signed-out visitor and another applicant SHALL get none of them.

#### Scenario: A company written two ways
- **WHEN** the company is listed as "Acme" and "ACME, Inc." and an imported person works at either
- **THEN** that person is listed on the company page

### Requirement: Possible Connections says how to import when nothing is imported
A signed-in applicant with no imported connections SHALL see one link to the
import in Possible Connections. Others SHALL NOT see it.

#### Scenario: Nothing imported
- **WHEN** an applicant with no import opens a job or company page
- **THEN** Possible Connections links to Settings > Integrations once

#### Scenario: Imported, but nobody there
- **WHEN** an applicant with an import knows no one at the company
- **THEN** no import link is shown

### Requirement: The import date is the viewer's own day
Settings SHALL show the day a LinkedIn file was imported in the viewer's own time zone.

#### Scenario: An evening import in New York
- **WHEN** a person in New York imports a file at 8:45 pm on December 23
- **THEN** Settings says it was imported on Dec 23

### Requirement: A drafted note names what the applicant's facts do not hold

A drafted note SHALL be returned with its unsupported claims, shown under the
note, and its prompt SHALL forbid promises about availability, office days,
start dates and work authorization, and calling the applicant a graduate
unless the facts say so.

#### Scenario: An invented tool

- **WHEN** the note says the applicant built something with a tool only the
  posting names
- **THEN** the tool is listed under the note

#### Scenario: The applicant edits it out

- **WHEN** the applicant removes the claim's words from the note
- **THEN** it is no longer listed

### Requirement: The ATS score and connections have their own tabs
The job page SHALL show an ATS Score tab for a signed-in applicant and a Connections tab for a job with possible connections, beside Overview and Company. A tab with nothing to show SHALL NOT appear, and its address SHALL open the Overview. A score SHALL stay when the applicant moves between tabs.

#### Scenario: A signed-in applicant
- **WHEN** an applicant opens a job with possible connections
- **THEN** the page has Overview, ATS Score and Connections tabs, and the Overview holds neither the score nor the connections

#### Scenario: Signed out
- **WHEN** someone signed out opens a job with `?tab=ats`
- **THEN** the Overview opens and there is no ATS Score tab

### Requirement: The import counts one connection in the singular

The LinkedIn connections card SHALL say "1 connection" for an import of one person, and the count with "connections" for any other number.

#### Scenario: A file with one connection

- **WHEN** an applicant imports a Connections.csv that lists one person
- **THEN** the card says "Imported 1 connection." and "1 connection, imported" with the day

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

### Requirement: A contact's email address can be read
The web app SHALL show the email address of a contact named in a posting as text on the contact's card, beside the link that opens a mail app.

#### Scenario: A posting that gives a recruiter's email
- **WHEN** a posting names jane@acme.com as its contact
- **THEN** the card shows jane@acme.com as text the person can select, and an Email link

### Requirement: People the applicant knows are ranked by the job
The people listed under People You Know SHALL be ordered by how their imported
job title relates to the job: recruiters first, then likely hiring leads, then
people with the same job or in the same field, then everyone else. Within a
group the newest connection SHALL come first. The order SHALL be applied before
the list is cut to 10. A related person SHALL show a short reason, and a guess
SHALL be worded as one.

#### Scenario: A recruiter connected long ago
- **WHEN** an applicant knows 12 newer account executives and one older recruiter at the company
- **THEN** the recruiter is listed first with the reason "Recruits for the company"

#### Scenario: A manager in the job's field
- **WHEN** the job is "Software Engineer Intern" and a known person is an "Engineering Manager"
- **THEN** the reason reads "May lead the team for this job"

#### Scenario: An unrelated job title
- **WHEN** a known person's job title does not relate to the job
- **THEN** they are listed after the related people with no reason
