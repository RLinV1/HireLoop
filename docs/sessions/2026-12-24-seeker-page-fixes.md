# 2026-12-24: signed-in page fixes (dark tooltip, web-only links, one connection)

An audit of the signed-in pages (Jobs, Tracker, Auto Apply, Companies,
Settings, Resumes) and the API routes behind them.

## What changed

- **Dark theme:** the Home page's Waiting tooltip was `bg-ink text-white`.
  `--color-ink` is near white in dark, so the tooltip was white on white. It
  is now `bg-inverse text-on-inverse`, as the toast is. CompanyTile's `deep`
  tone had the same pairing (design kit only) and got the same fix.
  `frontend/src/lib/dark-labels.test.ts` fails on any `.tsx` line outside
  the landing pages and the design kit that pairs `bg-ink` with
  `text-white` or `text-on-brand`.
- **Stored links:** `frontend/src/lib/web-href.ts` (`webHref`) returns a
  stored address only when it is http or https. The tracker's events
  (`applications/tracked.ts`, so the application page and the Calendar)
  and the Passwords page's sign-in link go through it. The API's
  `clean_sign_in_url` keeps only http and https too. Today every write path
  already checks (EventCreate's validator, `site_of`), so this is a
  backstop for rows written another way, such as the Gmail reader that
  will file emails (`queries/tracker.py`, `file_email`, not called yet).
- **LinkedIn import:** "1 connections" now reads "1 connection"
  (`connectionCount` in `lib/known-people.ts`).

## Audit notes (no change needed)

- Every route under `/applicants/{applicant_id}/...` takes
  `owned_applicant`, `token_applicant` or `assert_applicant_owns`, except
  GET `/applicants/{id}/avatar`, which is open to any signed-in account on
  purpose (its comment says so). Child rows (events, tailor runs, Claude
  requests, site accounts, uploads) are checked against the applicant.
- The Companies page's numbers, its redirect past the last page and the
  API's `page`/`page_size` bounds agree.

## Left

- Auto Apply's Up Next shows "Choose Resume" on every row when the resume
  lists fail to load, though the run still sends the default resume.
