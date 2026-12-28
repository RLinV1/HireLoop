# Select the resume sent, from the Tracker

- Raymond asked to select which resume went with an application, change it later, and get back to the application from the Tracker.
- The list and the cards show Select where no resume is recorded. The application's page has Select Resume or Change Resume. It is the "Did You Apply?" picker and the same API calls; no migration.
- The list has an Application column, the cards an Open link and the page an Open Application link: the job's apply link, in a new tab.
- "No resume recorded" in Replies by Resume opens the Tracker at `?resume=none`.

**Decided:** nothing is picked at first when no resume is recorded, so a guess is never saved. A resume picked long after applying shows the day of the application. A pick that was replaced is hidden on the page, but its record stays in the database.

**Known limit:** the copy kept is the resume as it is on the day it is picked, not as it was when it was sent. The dialog says so.

**Not looked at** in a running app.
