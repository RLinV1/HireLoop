# The extension's resume and ATS score

On a job application page the extension's review panel shows which resume
the form gets, lets the user view or switch it, and shows its ATS score
(`ats_score.md`) for the job.

## Which resume a form gets

`services/autofill.pick_resume`, used by `GET /autofill/resumes` and
`GET /autofill/me`:

1. The built resume tailored to the saved posting this page belongs to.
2. Else the starred resume (`applicant_profiles.default_resume_id` or
   `default_built_resume_id`; at most one is set).
3. Else the newest upload with a stored file, else the newest built resume.

Uploads without a stored file are never offered. A built resume is sent as a
PDF rendered on request (`GET /autofill/resumes/built/{id}/file`, 503 when
Tectonic cannot make it).

**A pick holds for that tab only.** The service worker keeps
`{kind, id, name}` per tab in `chrome.storage.session` (pages cannot read
it) and drops it when the tab closes. Three places set it:

- the side panel's **Resume and ATS score** box, before a fill (the panel
  draws it from the tab's address and title, `extension/src/popup/sidebar.js`);
- the review panel's switch, after one; switching re-attaches the file to
  every resume field the fill already dealt with;
- Auto Apply, when the queue opens a job whose application names a resume
  picked on Up Next (`sent_resume`), before the tab is filled
  (`extension/src/queue.js`, `resumeOf`).

The resume file, the fill's data, the AI's answers, the ATS score and the
side panel's home score all read it.

## What the AI reads

The AI writes a form's answers from the same resume the form gets
(`services/picked_resume.py`, shared with `GET /autofill/me`): its own
entries and skills, as the fill uses them. The service worker sends the
tab's resume (picked, else the one `/autofill/me` answered) with each
request:

- `POST /autofill/draft` takes `resume_kind`, `resume_id` and `page_url`;
  with none named, the server picks from the page as `/me` does.
- `POST /autofill/claude/requests` takes `resume_kind` and `resume_id`,
  kept on the form (`claude_requests`, only when the resume is the
  applicant's). `get_pending_questions` gives Claude each form's `resume`
  (name and experience), and the writing rules say to write from it. With none
  named, or one deleted since, it is the resume `/me` would pick for the page.
  `get_my_profile` still gives the whole profile.

An uploaded resume with no entries of its own uses shared experiences and skills.
An answer already in a box stays after a switch; the button drafts from the
resume the tab has when it is pressed.

## View

**View** in the panel opens the resume file itself, with no web sign-in. The
side panel asks the service worker (`resumeFile`, side panel only), which
reads `GET /autofill/resumes/{kind}/{id}/file` with the extension's own token.
A PDF opens in a new tab; any other file (a Word upload) downloads. The blob
address is dropped after a minute (`src/popup/resume-view.js`).

## Which posting a page belongs to

`queries/autofill.posting_for_page` matches the page's address to a
posting's `apply_url` (`services/autofill.page_url_candidates`): the page
and each shorter path above it, down to two path segments, each with and
without a leading locale segment such as `/en-US/`. That reaches a Workday
posting (`https://acme.wd5.myworkdayjobs.com/careers/job/X_R1`) from its
application steps (`.../en-US/careers/job/X_R1/apply/applyManually`). Only
a posting the Jobs page lists or the user tracks matches; the longest
address wins.

When no address matches, `queries/applications.same_job_where` compares what
the two links name, for the apply link and the form link:

- **A job id in the path** (`services/job_links.posting_name`, and the
  Greenhouse, Eightfold and Workday rules beside `same_job_where`). Lever,
  Ashby, Rippling, Pinpoint, Workable, SmartRecruiters, Jobvite, Paylocity and
  Amazon ids are unique everywhere. Oracle, iCIMS, JazzHR, BambooHR, TikTok
  and Google ids, and those on a company's own careers site (SuccessFactors,
  TalentBrew, DirectApply, Phenom, iCIMS), count only with the host. An id keeps its letter
  case: Jobvite and JazzHR tell jobs apart by it.
  SmartRecruiters' application page (`/oneclick-ui/...`) names no such id, so
  the extension reads the posting's number from the page and sends the
  posting's own address instead (`postingOf` in `background.js`).
- **No job id in the path** (`same_page`: BrassRing, IBM): the same host and
  path, and the same job in the query. Tracking and language parts of a query
  are ignored; `?icims=1`, which HireLoop's scraper adds, is one.

A new hiring system needs a line in `job_links.py` and a pair of its links in
`tests/test_job_links.py`. A Jobright listing links to jobright.ai, not the
employer, so no rule here can match it to the employer's page.

The page address always comes from Chrome (`sender.url`), never from the
page's message.

## The score

`POST /autofill/ats-score` calls the same code as
`POST /applicants/{id}/ats-score`. A listed posting is scored by id (its
cached keywords; Get AI suggestions caches what the model reads), and so is a
job the user added with a description. Any other tracked one is scored from its saved title and description. With no match, the
page's title and visible text are used. An application form usually holds no
description, so the panel then says so instead of scoring keywords: open
the posting page and press Fill or Add to Tracker there, or save the job in
HireLoop. A job the user added is scored from their own title and description,
else the page's text.

## Filling from the resume

`GET /autofill/me?page_url=&resume_kind=&resume_id=` answers the
applicant's data as the resume the form gets shows it (the named one when it
is theirs, else the pick above). Raymond asked for this on 2026-12-12: the
fill should match the starred resume, not what was typed in HireLoop.

- **An upload's header wins.** `services/resume_contact.read_contact` reads
  the lines above the first section heading (at most 8): the name (a
  2-4 word line, no digits or "@", title-cased when all caps), email, phone,
  a "City, ST" place, LinkedIn, GitHub and one other website. Each one it
  finds replaces the profile's; the rest stay the profile's. `from_resume`
  lists what was replaced. A phone it takes that is written with its own
  code ("+44 ...", "0044 ...") clears the saved `phone_country`, so the code
  is read from that number instead.
- **A built resume keeps the profile's details**, because its header prints
  the profile's.
- **The bank follows the selected resume** (`bank_for_resume`). An upload
  uses its own experiences and skills plus the applicant's shared entries.
  A built resume uses what it shows, in order, and falls back to the bank
  when it has no entries. `bank_from_resume` indicates that the bank was scoped.
- **Application answers are always the profile's**: work authorization,
  sponsorship, EEO, address, how you heard.

The service worker asks for the tab's resume and page and caches one copy by
that key. A switch in the panel blanks every text field the old resume
filled that nobody has changed, then fills again. Workday's repeated
job and school panels already added are not redone.

## Still open

- A cover letter the server writes (`POST /autofill/cover-letter`) still
  reads the whole bank, not the tab's resume.

- When no posting matches, the score could reuse a description the
  extension saw on the posting page earlier in the same tab.
- A header laid out in two columns or as an image can give no name; the
  profile's is used then.
- Matching is by address only; a company's own careers page that embeds
  another hiring system's form matches nothing.
