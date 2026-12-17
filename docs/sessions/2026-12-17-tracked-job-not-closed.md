# 2026-12-17: tracked job said its posting had closed

**What changed:** the application page's Overview tab for a job with no
description now says "closed" only when the tracker's `open` is false.
Otherwise it says HireLoop has no description and links to the posting
(`postingHref`, from `continueLinkOf`). The header status follows `open`.
`noDescription` in `applications/[jobId]/no-description.ts` decides, with a test.

**Why:** a tracked or link-added job is not LISTED, so `GET /jobs/{id}` is 404
and the page took every 404 for a closed posting.

**Decisions:** company name "Arkbluecross" not changed. It is the extension's
`guessJob` taking the Workday host's first label when the page has no
`og:site_name`; no cheaper true name is sent. The backend does not match a
tracked job to a scraped posting of the same URL.

**Left:** a real company name for Workday tracks (e.g. from the page's own
text); "Post date not listed" stays, since the extension sends no date.

**Pick up:** `frontend/src/app/(seeker)/applications/[jobId]/page.tsx`.
