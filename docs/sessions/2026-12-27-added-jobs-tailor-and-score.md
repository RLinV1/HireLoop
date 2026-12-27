# Tailor and score jobs you added, and save only the job's text

- Follow-up to RLinV1/HireLoop#452. Tailor My Resume and the ATS Score now work on a job the user added, on its Tracker page.
- `postings.for_resume` is the one way Tailor and the score load a job. An added job comes back as the user's own title, company and description, with its keywords kept on their application. Migration `c4d8f2a6b913` adds the two columns and must run before the new code.
- A tailored resume's card names the job as the user typed it. If they removed the job, it names nothing, since the title left on the shared posting is another user's.
- `/jobs/{id}` for an added job opens `/applications/{id}`, so no link had to change.
- Add to Tracker saves the job's own data when the page has it, else the page without menus, footers, forms and cookie notices.
- Text saved before this change is not cleaned up. Pressing Add to Tracker again replaces it.
- Left: one entry for a careers page and the form it embeds when their links share no job id.
