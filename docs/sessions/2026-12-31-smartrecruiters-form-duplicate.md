# A SmartRecruiters form joins its own job (2026-12-31)

Raymond's Tracker showed "Computer Associate - Software - Level I" at City of New York and "Computer Associate (Software), Level I" at "Oneclick Ui".

- **Cause:** the form's address is `/oneclick-ui/company/<company>/publication/<id>`, with no posting number. The extension sends the posting's address when the page names it. When it does not, or from an older version, the server could not tell that the form was the listed job and added a second one.
- **Fix:** `services/form_copies.py` compares the company in the form's address and the title with the listed jobs that person tracks. Exactly one match is merged through `merge_jobs`, so the form's link leads to the kept job from then on and an admin can restore it.
- **Why only a job the person tracks:** City of New York posts many jobs with one civil service title. Title and company alone could join two different openings.
- **Decision (Raymond's call):** the company job board's copy always comes first. That rule already held between boards and lists; a form added by hand now never stands beside a listed job.

## Left

- The database tests were not run on this machine (no Postgres); GitHub runs them.
- Raymond's own pair joins in the first jobs round after the deploy, an hour or more after he last filled it.
- Two listed copies that one person has both In Progress still wait until one moves on (`move_applications`).
