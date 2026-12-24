## Why

After the applicant submitted an Auto Apply job, its tab stayed open and the
sidebar still counted the job. The HireLoop icon on a page could be folded but
never closed.

## What Changes

- A queue tab closes by itself four seconds after its submit is recorded.
- The sidebar's Auto Apply count is read again on each page and when the applicant returns to the tab.
- An X on the icon, and in the panel on the page, closes HireLoop on that tab until the toolbar icon is pressed.

## Impact

The extension's queue, background worker and page panel, and `frontend/src/app/(seeker)/queue-badge.tsx`. No new permission or outbound call.
