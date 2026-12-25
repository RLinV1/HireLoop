# Starting an application (2026-12-25)

## What changed

- A queued job on Auto Apply has a Start Applying button in its Status cell and menu. The cell was blank, and the user could not tell how to start the job.
- Apply Now, Apply Manually and Tailor's Open the Application put the job In Progress on the Tracker at the click, through the new `POST /jobs/{id}/started`.

## Decisions

- The lists hear of the new stage only when Did You Apply? closes. An in progress job leaves the feed, and its card holds the dialog, so telling them at the click would close the dialog.
- The route is separate from `POST /jobs/added-by-link` with `started`, which finds a job by its link and can add one. Here the job is already listed.

## What is left

Nothing.
