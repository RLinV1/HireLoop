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

**A switch in the panel holds for that tab only.** The service worker keeps
`{kind, id, name}` per tab in `chrome.storage.session` (pages cannot read
it) and drops it when the tab closes. The resume file, the ATS score and the
popup's score all read it. Switching re-attaches the file to every resume
field the fill already dealt with.

## Which posting a page belongs to

`queries/autofill.posting_for_page` matches the page's address to a
posting's `apply_url` (`services/autofill.page_url_candidates`): the page
and each shorter path above it, down to two path segments, each with and
without a leading locale segment such as `/en-US/`. That reaches a Workday
posting (`https://acme.wd5.myworkdayjobs.com/careers/job/X_R1`) from its
application steps (`.../en-US/careers/job/X_R1/apply/applyManually`). Only
a posting the Jobs page lists or the user tracks matches; the longest
address wins.

The page address always comes from Chrome (`sender.url`), never from the
page's message.

## The score

`POST /autofill/ats-score` calls the same code as
`POST /applicants/{id}/ats-score`. A listed posting is scored by id (its
cached keywords; Get AI suggestions caches what the model reads). A tracked
one is scored from its saved title and description. With no match, the
page's title and visible text are used. An application form usually holds no
description, so the panel then says so instead of scoring keywords: open
the posting page and press Fill there, or save the job in HireLoop.

## Still open

- When no posting matches, the score could reuse a description the
  extension saw on the posting page earlier in the same tab.
- Matching is by address only; a company's own careers page that embeds
  another hiring system's form matches nothing.
