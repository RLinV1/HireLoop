# 2026-12-12: job-alert email escaping, ATS phone, profile null

## What changed

- The job-alert digest escapes a posting's title, company, tags and letter
  tile, and shows a logo only from an `https://` address.
- The ATS score no longer reads digits inside an email or a link as a phone
  (same fix `resume_contact.py` got earlier today).
- PATCH profile refuses `"job_alerts_enabled": null` with a 422 instead of a
  500.

## Decisions

- An 11-digit run such as `20231234567` still reads as a phone: the pattern
  allows a one-digit country code with no separators (`16315550100`), and
  telling them apart would need more than a regex.

## Left

- Smaller items from the same review, not fixed here: `site_accounts` edit
  can 500 on a rename race to the same login; `queries/apply_reports.py`
  pages by `created_at` alone with no `id` tiebreaker; a whitespace-only
  cover letter saved through the connector is stored as "".

## Pick up

`cd backend && uv run pytest tests/test_job_alerts.py tests/test_ats_score.py tests/test_profile.py`.
