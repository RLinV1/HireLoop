# The Tracker tells jobs with the same title apart (2027-01-01)

Raymond tracked three Meow jobs all named "Software Engineer" and could not tell them apart.

- **Cause:** two causes. Meow posts that title more than once, and Simplify's list shortens another Meow title to it.
- **Here:** `applications/same-title.ts` finds tracked jobs of one company with one title and gives each a line with what differs: place, posting day, Posting Closed, then job ID. Facts are added only until no two read alike. All three views and the calendar's job picker show it. Titles take two lines in List View and Card View.
- **Decision:** the stored title never changes for this. It is the employer's own.
- **In the scraper:** a list's shortened title becomes the employer's in #786, a separate pull request.

## Left

- The application's own page and Auto Apply's lists do not show the line.
- The Android and iPhone apps are unchanged (Raymond's call, 2026-12-31: website first).
