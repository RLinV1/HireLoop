# Application Submitted opens at once

- **Done:** the pop-up opens when the page confirms the submit, then says whether the server recorded it (Raymond's report, 2026-12-31: it came very late on a Workday application).
- **Cause:** it waited for the server to save the job, the answers and the resume, and for Chrome's "page finished loading". After a full-page submit HireLoop also looked only at load, 5 seconds and 15 seconds.
- **Decided:** a failed save now shows in the pop-up; before, nothing opened. A pop-up the site's own page change would wipe opens again for a minute, unless the person closed it.
- **Also:** a title with a coded `&amp;` now shows `&`.
- **Open:** tested with a mock page and a slow mock server, not on a real Workday submit. The company still shows as "Mtb", because Workday's address is all HireLoop has there.
