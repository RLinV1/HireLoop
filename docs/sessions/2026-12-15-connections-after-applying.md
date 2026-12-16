# 2026-12-15: Possible Connections after applying

**What changed.** The web app shows Possible Connections only once the
applicant has applied, on the job's Company tab and on the application's page.
`GET /jobs/{id}/connections`, the note and the people search also read a job
the applicant tracks that the Jobs page doesn't list. `POST
/autofill/connections` is gone.

**Decisions.** Connections belong after the application, not beside the form.
A tracked job is readable by its own applicant only; anyone else gets a 404.

**Left.** Merge this after the pull request that takes the section out of the
extension. An older extension that still asks the removed route shows an error
in that section and fills forms as before.
