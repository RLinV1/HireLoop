# 2026-12-30: Import applications from a CSV

Issue 575. The browser reads the file and sends one job at a time through Add Job's route, then the stage route with `applied_on`, so an import follows every rule Add Job does.

- A row matches a tracked application by company and title, whatever its link, since Simplify and Huntr often keep their own link. The server also matches by link. Two real openings with the same title at one company count as one; add the second with Add Job.
- "Withdrawn" becomes Rejected: the Tracker has no withdrawn stage.
- Dates are month first unless one in the column has a day over 12 in front.
- The column names are guessed from each site's words. No real export from Simplify, Huntr or Teal was tried.

Left: rows with no link cannot be added, because an application needs a job link.
