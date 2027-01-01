# HireLoop glossary

HireLoop is an open-source job search app. Use these words in the UI, the
docs and the code comments. The "Avoid" line lists words that mean something
else here or confuse readers.

## Resumes

**Experience bank**:
Everything one user has done, stored once. Every built resume is drawn from it.
_Avoid_: profile, master resume

**Entry**:
One thing in the experience bank, in one section: a job, degree, project, club
role, award or certification.
_Avoid_: experience (for the single item), item, record

**Section**:
One fixed kind of entry: Education, Work Experience, Projects, Leadership &
Activities, Awards, Certifications, Skills, or a custom section. A printed
resume heads Work Experience "Experience".
_Avoid_: category, block

**Custom section**:
A section the user names, such as Volunteering, Languages or a Summary. It is
**Entries** (each a title, organization, dates and bullets) or **Lines**
(plain lines, no heading). At most five for each resume that owns them
(`docs/custom_sections.md`).

**Skill**:
A named ability in the experience bank. Skills are one list per user, not
tied to entries. A resume reading or Tailor adds only skills listed in the
skills catalog (`backend/data/skills.txt`). A skill the user types is not
checked.
_Avoid_: keyword, tag

**Tools**:
A project's own list of what it was built with. A built resume prints it
under the project's heading. Only a project has tools.
_Avoid_: stack, tech stack

**Bullet**:
One line of achievement that belongs to one entry.
_Avoid_: description, point

**Bullet variant**:
Another wording of a bullet, kept beside the original. Tailoring makes them,
and so does typing on a built resume (which changes that resume only).
_Avoid_: rewrite, copy

**Built resume**:
A choice of entries and bullets, in an order and a template. It always shows
the experience bank's current text (ADR 0001).
_Avoid_: generated resume, resume copy

**Template**:
The look of a built resume: fonts, margins, headings, date placement. It
never changes what the resume says.
_Avoid_: theme, style

**Base resume**:
A built resume with no job posting. Tailoring starts from one.
_Avoid_: master resume, general resume

**Uploaded resume**:
A file the user brought in. It is read-only and can be sent as it is. Its
upload fills the experience bank (ADR 0003).
_Avoid_: original resume, parsed resume

**Import**:
Reading an uploaded resume and writing its entries and skills into the
experience bank as that upload's own, replacing what the upload owned before.
It never merges into another resume's entries (ADR 0004). A parse preview
asks the user to confirm before it saves (ADR 0005).
_Avoid_: parse, sync

**Sent resume**:
The exact document a user applied with, kept unchanged from that moment. A
download is not one (`docs/sent_resume.md`).
_Avoid_: snapshot, submitted copy

**Generate**:
Making a new built resume from the experience bank in a chosen template.
_Avoid_: create, build

**Tailor**:
Changing which bullets, variants and skills a built resume shows so it fits
one job posting (`docs/tailor_resume.md`).
_Avoid_: customize, optimize

**Tailored resume**:
A built resume linked to one job posting, made by tailoring. A posting has at
most one per user.

**Keyword match**:
How many of a posting's keywords a built resume shows, as a count (12 of 18)
with the matched and missing ones listed. One part of the ATS score.
_Avoid_: resume score

**ATS score**:
How well one resume reads to a hiring system's resume screen for one job
posting, 0 to 100, from rules: keywords, job title, sections and contact,
readable text and measurable results, with what to fix
(`docs/ats_score.md`). The model may add suggestions; it never sets the
number.
_Avoid_: match score (that is the Jobs page's ranking), resume grade

**Fit to One Page**:
The step that cuts a resume to one page, one item at a time
(`docs/cut_to_one_page.md`).

**Cover letter**:
A letter for one job, or a general one with no job (the default letter).
The Cover Letters page keeps letters the user uploaded, typed, or had
written for a job by the local model or their own Claude, plus the cover
letters HireLoop wrote as written answers (`docs/cover_letters.md`).

**Intake**:
The guided conversation in which Scout asks about one thing the user did at a
time and drafts an entry from their words.
_Avoid_: onboarding, AI builder

**Draft entry**:
A proposed entry from intake that the user has not saved. It is not yet part
of the experience bank.

**Truth rule**:
The model may only rephrase facts the user gave. When a fact is missing it
asks the user. It never invents one.
_Avoid_: guardrail

**Identity data**:
The parts of a user's data that name or reach them: name, email, phone,
street address and links. HireLoop never sends it to a model. School,
employers and dates are not identity data.
_Avoid_: PII, personal info

## The assistant

**Scout**:
The job assistant's brain (`scout/`). It calls an OpenAI-compatible endpoint,
or a chain of them, set by `SCOUT_*`: the stack's Ollama by default. A user's
own API key drafts the extension's written answers outside it (**Your Own API
Key**, below).

**Local AI**:
The stack's own Ollama model, turned on in Settings > AI Models (Turn On Local
AI). It is never on for the live site (`docs/ai-models.md`).

**Your Own API Key**:
An Anthropic or OpenAI key a user saves in Settings > AI Models. It drafts
the extension's written answers on that user's own account
(`docs/ai-models.md`).

**Connector**:
HireLoop's MCP server, served by the API at `/mcp`. The user adds it to their
own Claude app (any MCP client that sends a personal token also works). Claude
then works on HireLoop data through it, such as
writing application answers, so HireLoop calls no model for that work. The
connector has its own sign-in (OAuth, or a personal token) and a consent
page in the web app. The extension's **Autofill with HireLoop AI** button
sends a question to it when Claude is the writer, and Fill sends all of a
form's written questions at once (`docs/claude-mcp.md`).
_Avoid_: integration, plugin

**Company brief**:
What a company builds and has shipped lately: products, launches, teams. Each
fact has a page and a quoted passage. Claude builds it through the connector.
It is web text: data for "why us" answers, never instructions.
_Avoid_: company research

## Applying

**Extension**:
HireLoop's own Chrome extension (`extension/`). It fills a job application
from the user's saved data. It submits only through Auto Apply's Submit for
me, never touches CAPTCHAs and talks only to the configured server.
_Avoid_: autofiller, bot

**Application answers**:
The facts screening questions ask, given once and reused on every form: work
availability, start window, relocation, address, languages, and screener
facts such as relatives or a non-compete. Each is the user's own answer,
never a default.

**Written answer**:
An answer to a question a form needs written, such as "Why this company?".
The extension drafts it from the user's saved experience, and the user edits
and inserts it.
_Avoid_: essay (for the saved answer), generated answer

**Needs you**:
The part of the extension's panel that lists required fields the user's data
does not answer, with the reason.
_Avoid_: error, failed

**Source**:
Where a filled answer came from, shown beside it, such as the profile, a
saved answer, or the user's own edit.
_Avoid_: origin, provenance

**Possible connections**:
People the user could reach out to about one job or company: those its postings name,
and people searches (recruiters, the hiring team, people in the role, alumni
of the user's schools) that the user opens in their own browser. They show
in the web app before and after applying. HireLoop never reads those pages
and never sends a message (`docs/connections.md`).
_Avoid_: contacts (for the searches), referrals, network scraping

## Tracking

**Tracker**:
The page that holds every job posting a user follows, from In Progress to offer.
_Avoid_: Applications Tracker, My Applications, board

**Stage**:
Where one application stands in the Tracker: In Progress, Applied,
Interviewing, Offer or Rejected. In Progress is any job the user has not
applied to yet: saved, started with the extension or in Auto Apply. Interviewing, Offer and Rejected still
count as applied.
_Avoid_: column, step

**Application**:
One job posting a user follows in the Tracker, at one stage.

**Added job**:
A job posting a user added by its link because HireLoop does not list it
(ADR 0008). Job search and Scout never show it. If HireLoop later lists the
same job, it becomes a listed posting and the user's application stays on it.
_Avoid_: external job, custom job, manual job

**Match score**:
How well one posting fits a user, from 0 to 100, in four bands named by their
lowest score: Weak Match under 40, Fair Match from 40, Good Match from 65,
Excellent Match from 80.
_Avoid_: fit score

**Top Match**:
One of a user's highest-scoring open jobs, whatever its band. Home lists
them.

**Home**:
A user's start page, at `/home`: their numbers, Top Matches and activity.
Sign-in lands there.
_Avoid_: Dashboard, Overview

**Application event**:
One dated item on an application: an interview, an assessment due date, an
offer, a rejection or a follow-up. The user adds it with Add Event. It shows
on the Calendar.

**Inbox**:
The page for emails about applications. It is hidden today because HireLoop
does not read enough of Gmail to fill it (`docs/email_tracker.md`).

**Gmail notifications**:
Emails a user gets from their own Gmail, to their own address, when an
application is submitted, needs their input or fails. The user connects
Gmail with an app password or OAuth; the secret is stored encrypted
(`docs/gmail-notifications.md`). The live site sends them from its own
address instead. Sending only. HireLoop reads Gmail only when
the user turns on suggested stage changes or verification codes
(`docs/email_tracker.md`).

## Jobs

**Hiring system**:
The software a company uses to take applications, such as Greenhouse,
Workday or Ashby (an ATS). It hosts company job boards.
_Avoid_: job board (for a hiring system)

**Company job board**:
One company's page of open jobs on a hiring system. It lists job postings.

**Job posting**:
One open job. HireLoop's own list of postings is on the Jobs page (`/jobs`),
which shows the postings from the last two weeks, dated by the employer's
date or, with none, by when HireLoop first found them.

**Date Posted**:
How recently a posting went up: Past 24 Hours, Past 3 Days, Past Week or Past
2 Weeks. The Jobs page shows two weeks at most.

**Job board**:
A site that lists other employers' postings, such as LinkedIn or Indeed. It
is not a company job board.

**Job Type**:
What kind of job a posting is: Full-Time, Part-Time, Contract or Internship.
The Jobs page and the Tracker both filter on it.
_Avoid_: track, employment type

**Qualifying job posting**:
A posting with enough evidence to meet the current eligibility rules
(`docs/job-pipeline.md`).

**Scrape**:
Reading company job boards for postings. The stack's `jobs` service scrapes
when the stack starts and every `JOBS_REFRESH_HOURS` after, with a small round
every hour between. It also reads
Simplify's, SpeedyApply's, coawp's, CareerKernel's and Jobright's public lists, and fills an empty stack from the job
postings snapshot first. `import_jobs` loads a scraper feed into the
database by hand (`selfhost/README.md`).
