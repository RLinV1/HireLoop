# Email tracker: Connect Gmail

Status: **stages and events are built. Reading Gmail is built for
confirmations and rejections** ("What HireLoop reads today" below) **and for
verification codes** ("Verification codes" below), and nothing else.
Sending notification emails from the user's own Gmail is built and separate
(`gmail-notifications.md`). This file records what exists, and the design for
reading Gmail, which is planned. Read it before changing application stages, the tracker's dated
events, or anything that reads a user's email.

## Goal

A user connects their own Gmail once. HireLoop then finds the emails about
their applications (confirmations, assessments, interviews, offers,
rejections), works out which application each one is about, and proposes the
change: "Stripe invited you to an interview. Move it to Interviewing?" The user
accepts or rejects each proposal. Nothing on the tracker changes until they do.

HireLoop is self-hosted, so each user connects their own Gmail to their own
stack. No one else's server sees the mail, and the credentials stay encrypted
in the user's own database.

## What is built

- **Stages after applied.** `application_stage` has `interviewing`, `offer`
  and `rejected`, beside `saved`, `in_progress` (a form started in the
  extension, not yet submitted), `queued`, `needs_you`, `skipped` and
  `applied`. Each of the three counts as applied (`dto.APPLIED_STAGES`): the
  Jobs page hides the job, and the Applied button never moves one back.
- **The stage menu** on the Applications Tracker sets In Progress, Applied,
  Interviewing, Offer or Rejected in any direction
  (`PUT /applicants/{id}/applications/{job_id}/stage`), and so does a drop on
  the board. No move asks first; each toasts with Undo. `in_progress` changes
  only the stage: the applied date, sent resume, saved answers and events
  stay, and moving the job on again keeps its first applied date.
  `GET /jobs/{id}/applied` reads no date while the job is before applied, so
  the Applied button does not call it applied. In Progress is the one way
  back: `saved`, `skipped` and `queued` still answer 422, so a move from a
  saved, queued, skipped or needs_you job has no Undo (Undo goes to the
  stored stage, `undoStage` in `applications/[jobId]/undo.ts`). A saved job's
  own Apply By date is `PUT .../{job_id}/apply-by`.
- **Events typed by hand.** `application_events` holds one dated thing on one
  application: an interview, an assessment's due date, an offer, a rejection, a
  follow-up. Create Event and Delete are on an application's page. Events feed
  the timeline and Home's Interviewing number, and the Calendar once it comes
  back (it is hidden behind `CALENDAR_LIVE`, `../frontend/docs/screens.md`).
- **A timed event's end is after its start, or there is none.** The API
  refuses `ends_at <= at`. Create Event's times are quarter hours
  (`(seeker)/applications/event-times.ts`): a start at 23:45 has no later
  quarter, so its End field reads "No end time" and the event is sent with
  no end. It used to get 23:45 as its end and failed (2026-12-12).
- **The Inbox's routes and screens** (`/inbox`, a list with a reading pane, an
  Emails tab on each application) are built, but nothing writes an email event
  yet, so they would show nothing.
- **`INBOX_LIVE` is `false`** (`frontend/src/app/(seeker)/inbox/live.ts`). It is
  one switch that hides every screen that shows or promises emails: the
  sidebar's Inbox row, `/inbox` (which redirects to the Applications Tracker),
  Gmail's row in Settings > Integrations, an application's Emails tab and the
  Tracker's "emails need a look" line. Those pages also stop reading emails
  from the API. The code, the `read_at` column and the email routes stay. Set it
  to `true` when Gmail reading exists.

### The event table

`application_events` rows have a `kind` (`confirmation`, `assessment`,
`interview`, `offer`, `rejection`, `other`), a `status` (`proposed`,
`accepted`, `dismissed`; a hand-typed event starts `accepted`), a `source`
(`gmail` or `manual`), a `title`, a `note`, and an optional `meeting_url`
(`http(s)` only).

- **Exactly one of `at` and `on_day`** (`application_events_one_when`). `at` is
  an instant, for an interview. `on_day` is a date, for something due on a day.
  A date stored as midnight UTC would read as the day before in the Americas.
- An optional `ends_at` is allowed only on a timed event and after its start.
- The foreign key `(applicant_id, job_id)` to `job_applications` cascades, so
  unsaving an application deletes its events. `job_id` is null only for an
  email that matched no application.
- **An event moves its application forward, never back** (`advance` in
  `queries/tracker.py`): an interview to Interviewing, an offer to Offer, a
  rejection to Rejected, each only when the application is behind it. An
  assessment or follow-up leaves the stage alone. Only the stage menu moves a
  rejected application. Deleting an event leaves the stage where it is.
- The screens draw an event as `tracker.ts` does: `assessment` is a deadline,
  and `other` and `confirmation` are a follow-up.

### Follow-up suggestions

The website works out which applications are quiet (`applications/follow-up.ts`)
from the tracker it already reads. The API stores only the two choices:
`job_applications.follow_up_dismissed_at`, written once, and
`applicant_profiles.follow_up_days` (0 to 60, 0 is off).

### Routes

Built (`backend/app/routers/tracker.py`, over `queries/tracker.py`):

| Method | Path | Does |
|---|---|---|
| PUT | `/applicants/{id}/applications/{job_id}/stage` | The stage menu. Import CSV sends `applied_on` too |
| GET | `/applicants/{id}/events` | Accepted events, newest added first. `?status=proposed` lists emails waiting for review. 50 at a time: `?limit=` (100 at most) and `?before=` (the last event's id). The website reads every page, since the Tracker needs them all |
| POST | `/applicants/{id}/applications/{job_id}/events` | Create Event |
| PUT | `/applicants/{id}/applications/{job_id}/offer` | Offers: pay, bonus, location, start date, the day to answer by and notes |
| PUT | `/applicants/{id}/applications/{job_id}/notes` | The applicant's own notes, saved as they type (at most 5,000 characters) |
| PUT | `/applicants/{id}/tracker/stages` | The stage menu on up to 200 rows at once. Answers the ids that could not be moved |
| POST | `/applicants/{id}/tracker/delete` | Delete up to 200 rows at once |
| DELETE | `/applicants/{id}/applications/{job_id}/record` | Delete an application at any stage, with its events and answers. A job already applied to is left as skipped, so Auto Apply never applies twice |
| DELETE | `/applicants/{id}/events/{event_id}` | Delete an event. The stage stays |
| GET | `/applicants/{id}/emails` | Email events, newest first, paged the same way. `?job_id=` keeps one application's |
| GET | `/applicants/{id}/emails/count` | How many emails there are, and how many are unread |
| PUT | `/applicants/{id}/emails/read` | Mark emails read |
| POST | `/applicants/{id}/events/{event_id}/accept` | Optional `job_id` for an unmatched email. Puts it on the tracker through `advance` |
| POST | `/applicants/{id}/events/{event_id}/dismiss` | Keeps it off the tracker |

## What HireLoop reads today

`services/gmail_reading.py`, off until the user presses **Turn On With
Google** in Settings > Notifications.

- **Permission.** Google's consent asks for `gmail.readonly`. It asks for
  `gmail.send` too only while the user's own Gmail also sends their
  notifications (`oauth_start` in `routers/gmail.py`). The narrower `gmail.metadata` scope does not work: it allows
  no search and no message text, and a rejection's subject rarely says it is
  one. An app password is never used to read, because it opens the whole
  account. Reading needs the server's own Google client, and is not offered on
  the live site (`gmail.readonly` needs Google's review there).
- **What it asks Gmail for.** Every 15 minutes, or on Check Now, a search for
  new messages from known hiring systems or with application words in the
  subject (`QUERY`). The first check goes back 30 days. A check reads at most
  the 200 newest messages.
- **Match, then sort, by rules only.** The company's name must be in the
  sender's name or the subject, or its site must be the sender's. With two jobs at one
  company, rejected ones counted, exactly one title must be in the email, else
  the email is left alone. An email from before the user applied (or saved the
  job) is about another application, and a rejection counts only for a job
  they applied to. A hiring system's own address names no company, and "Scale
  AI" is not "Scale". A job tracked after its email came is not matched. No
  model reads any email.
- **Sentences with "if", "whether" or "until" don't count.** Confirmations often say
  "if you are not selected". Quoted replies are cut. An email that invites the
  user to something is not taken for a confirmation.
- **Suggest.** A rejection suggests Rejected. A confirmation suggests Applied
  for a job not yet applied to, dated the day the email came. On an applied
  job, a confirmation joins the timeline and asks nothing. The Applications
  Tracker shows each suggestion with the sender, subject, date and the sentence
  that decided it. One press moves the job or dismisses the suggestion.
- **Stored:** the sender, the subject, the time, that one sentence and
  Gmail's message id (unique per applicant, so an email is suggested once).
  Nothing about an email that matched no application. The body is never stored
  or logged.
- **Turn Off** stops the reading and keeps the suggestions. **Disconnect** also
  revokes Google's permission and deletes the suggestions still waiting.
- Reconnecting the same Gmail does not revoke the old token first: Google ends
  the whole grant with it, the new token too.

The Inbox stays hidden (`INBOX_LIVE`).

## Verification codes

`services/gmail_codes.py`, behind **Fill Verification Codes From Gmail**
(Settings > Auto Apply, `gmail_connections.read_codes`), off by default. It
has the same limits as above: `gmail.readonly` through Google sign-in, never an app
password. The live site offers it (Raymond's call, 2026-12-28) but not Suggest
Stage Changes. Until Google verifies the app, each person there sees Google's
"unverified app" warning, and at most 100 people can ever connect. Settings says
so there until the person connects with Google (`waitsForGoogle`; known issue
[#520](https://github.com/RLinV1/HireLoop/issues/520)). The setting is a
Connect button until Google allows reading (`gmail_connections.can_read`), then
a switch that never opens Google. A refusal from Google during a check brings
Connect back and the envelope says to turn it on; a rate limit or an outage does
not. It is separate
from Suggest Stage Changes From Gmail: neither switch turns the other on.

- **When Gmail is read.** No timer. Only when the extension calls
  `POST /applicants/{id}/gmail/code`, at three times:
  1. HireLoop filled a Create Account form with the saved account, and that tab,
     on the same hostname, within 15 minutes, shows a code box. Every 5 seconds
     for at most 2 minutes, one code for each sign-up. A reload does not start
     the 2 minutes again. After a 5xx answer or a lost connection it waits 10
     seconds, then 20 each time, and the panel says "Still looking for your code"; a 409 or a
     429 ends it.
  2. HireLoop filled Oracle's email step (`oraclecloud.com` only): the same
     wait, one code for each step (Raymond's call, 2027-01-01).
  3. The user presses the envelope in the extension's top bar: one check of the
     last 15 minutes (`wide`).
- **Oracle** sends its codes from the company's own address, not Oracle's. On a
  page under `oraclecloud.com`, mail from the company of the tracked application
  for that page counts as for the page (Raymond's call, 2027-01-01). For that
  page means the posting link has exactly the same host and, where both name
  one, the same `/sites/<site>/`. The company comes from the tracker, never the
  request, and is matched on the sender only, never the subject
  (`_from_company`): the sender is not a hiring system or a public mail host,
  and its display name holds the company's name, or its host is under the
  company's domain, or one label of its host is the company's name written
  together or its first word (3 characters or more, not a generic word such as
  "first" or "bank"). If those applications name two companies, none counts. Codes from
  other tracked companies are only shown, by the envelope.
- **What it asks Gmail for.** The first way: mail from the page's own domain or
  its hiring system's mail domains (`MAIL_OF`), since a minute before the form was
  filled. On an Oracle page with a tracked application for it, no sender filter:
  all received mail since then, and only a code for the page is answered. A shared ending such as `co.uk` is never searched: it would open other
  companies' emails. The envelope: all received mail of the last 15 minutes. Each check
  reads at most the 20 newest messages.
- **Which code counts.** One tied to words such as "verification code", or alone
  on its line near them. The newest email from one sender wins. Codes from two
  senders, or two codes in one email, give none: a wrong code typed is worse
  than none.
- **Whose page.** The site is the address Chrome reports, never the page's text.
  Only a code whose sender matches it is typed (`for_page`), and none while two
  tabs signed up on one hiring system within 15 minutes, even at one company. The envelope also
  takes a sender from any known hiring system or a tracked company, and the
  panel shows that code with its sender.
- **A link instead of a code.** Some sites email a link (Workday: from
  `otp.workday.com`, to activate the account). Only the envelope's check answers
  one (`link`, beside `reason: "none"`), and only when it found no code
  (`link_for`). The email's sender must match the page. The link must be https, at
  most 2,000 plain ASCII characters, with no user name, password or port, and hold
  no other address, as a redirect would. Its host is the page's own, or another host of the
  page's hiring system in `MAIL_OF`, never a click-tracking one. On
  `myworkdayjobs.com`, where the host names the company, it is the page's own only.
  Its words or path say verify, activate or confirm, and not unsubscribe, privacy,
  help and the like. The newest such email from each sender counts; two different
  links give none. The server never opens the link.
- **Off or not offered.** `GET /autofill/me` answers `gmail_codes`: `on`, `off`,
  or null when this server cannot read Gmail. It shares its check with the code
  route (`gmail_codes.setting`). The extension waits for a code only when it is
  `on`, and shows the envelope only when it is `on` or `off`.
- **Limits.** 120 checks in 10 minutes for each applicant, then 429.
- **Stored:** nothing. The code, the link, the subject and the body are never stored or
  logged, and the answer has `Cache-Control: no-store`.

The extension's half, and when it presses Verify: `../extension/README.md`,
"Verification codes from Gmail".

## What is planned: the rest of reading Gmail

Assessments, interviews and offers, emails that match no application, and
the Inbox. The parts below that differ from the section above are not built.

### Connecting

- Each user connects from Settings > Integrations. The consent screen asks for
  one permission: **read-only Gmail**. HireLoop never sends, edits, deletes or
  labels mail.
- This is its own Google sign-in, not the app's sign-in. Adding a Gmail scope
  to the sign-in would warn every user.
- A self-hoster creates a Google Cloud OAuth client for their own stack and sets
  its ID and secret in `selfhost/.env`. The redirect lands on the web app, and a
  Server Action forwards `code` and `state` to the API with the user's Bearer
  token. The browser still never calls the API directly. A signed, short-lived
  `state` guards the flow.
- A Google client left in "Testing" mode issues refresh tokens that expire after
  7 days, and the user must reconnect. A self-hoster who wants longer tokens
  publishes their own client, which Google may require to verify for broader
  use. For one household's own mailbox this is rarely needed.

### Credentials

`gmail_connections` (built for notifications) would gain, for reading: the
granted read scope, a `history_id`, a status (`active`, `revoked`, `error`)
and check timestamps. The **secret stays encrypted at rest** under
`GMAIL_ENCRYPTION_KEY` (Fernet, as today), never logged and never in a
response. Disconnect revokes the token at Google, deletes the
stored key and the pending proposals. Accepted updates stay on the tracker as
the user's own record, unless the user also chooses to delete everything that
came from Gmail.

### The pipeline

```
Gmail --read--> 1 Fetch --> 2 Filter --> 3 Match --> 4 Classify --> 5 Propose --> user accepts or not
```

1. **Fetch.** The first check uses `messages.list` with a search query, going
   back as far as the earliest application, at most 120 days and 500 messages.
   After that, `history.list` from the stored `history_id` returns only what is
   new.
2. **Filter.** A Gmail search fetches only matching messages, never the whole
   inbox: senders at known hiring systems (greenhouse.io, lever.co, ashbyhq.com,
   myworkday.com, workablemail.com, smartrecruiters.com, icims.com and so on),
   the company domains of the user's own applications, and subject words like
   "interview", "your application", "assessment", "offer". Job-alert digests,
   newsletters and the Promotions and Social tabs are excluded.
3. **Match** by rules, with no model. Candidates are the user's applications in
   `saved`, `queued`, `applied`, `interviewing` or `offer`. Strong signals: the
   sender's domain is the company's, a link names the job's board, the company
   is in the sender's name or the subject. A title match breaks ties. If several
   jobs at one company tie, the proposal asks the user to pick. If none match,
   the email is unmatched.
4. **Classify**, rules first. Hiring-system emails are templates, so subject
   patterns decide most. When the rules cannot decide, or there is a date to
   read, one model call through Scout's model chain returns the kind, company,
   title and any date as a schema. Before that call the identity seam removes
   the user's name, email, phone and links, quoted replies and signatures are
   cut, and the text is cut to 2,000 characters. An attached calendar invite is
   read directly with no model. A daily cap (`services/usage.py`) bounds model
   use. With Ollama as the model, nothing leaves the user's machine.
5. **Propose, then apply.** Every result becomes an `application_events` row
   with status `proposed`. Stages move forward on their own only. A late
   "thanks for applying" after an interview adds a timeline entry and proposes no
   stage change. An email that changes no stage is filed onto its application
   when it arrives. Only one that would move the stage, or that matched no job,
   waits for review. Every email stays in the Inbox as a record.

Planned event columns: `gmail_message_id` (unique per applicant, so a message is
never read twice), `received_at`, `sender_domain`, and `subject` cut to 200
characters. **The email body is never stored.** Dismissed and unmatched items
are deleted after 30 days.

### The schedule

A user's own stack checks its connection about every 15 minutes with a timer
inside the stack, as the job feed does (`docs/job-pipeline.md`), plus a Check
now button limited to once a minute. Push notifications through Google Pub/Sub
need a public endpoint, so they do not suit a stack on a home network.

### Privacy rules

- No log line may print an email's subject, body or the token. SQLAlchemy runs
  with `hide_parameters=True`.
- Gmail data is used only for the tracker. The model sees an email only after
  the identity seam, and only the model the user configured. Do not send email
  text to a hosted model whose terms allow training on it.
- Tokens and email data never leave the user's own stack.

## Open questions

1. **Company domains.** `job_postings` has `company_domain`, filled by the
   scraper when it finds a site. Matching still needs a fallback for jobs
   without one.
2. **Applications made outside HireLoop.** A confirmation for a job HireLoop
   has could create the application. One it does not have would need a new kind
   of application with no `job_id`. Added jobs (`adr/0008-unlisted-job-postings.md`)
   may cover it.
3. **Google Calendar.** Built (2027-01-01): `google-calendar.md`. An interview
   found in an email has no time of its own yet, so it stays out.
