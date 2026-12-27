# Add jobs by link, with their description

- Part 2 of RLinV1/HireLoop#429: Add Job on the Tracker, Add to Tracker in the extension, and the description saved with an added job.
- The description is on `job_applications`, one per user, since an added posting is shared (ADR 0008). Migration `b9e4c1a7d358` adds the column and must run before the new code.
- The latest description a user sends wins, so a bad one can be replaced. An add without one keeps it.
- The page score in the extension used the first user's title on a shared added job. It now uses the user's own.
- Fill's own tracking sends no description: the page's text then can hold self-identification answers.
- The extension sends the whole page's visible text, so menus and footers come with it.
- Left: Tailor and the website's ATS score on added jobs (they need a per-user keyword cache), and one entry for a careers page and the form it embeds when their links share no job id.
