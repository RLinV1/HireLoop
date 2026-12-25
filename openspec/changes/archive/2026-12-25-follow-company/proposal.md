## Why

Someone waiting for one company to open a role has to keep checking its page.
(Issue #326.)

## What Changes

- Follow / Following on a company's page and its directory card.
- A Followed filter in the Companies directory, kept in the URL.
- When a followed company posts a new job that fits the Job Preferences, one
  notice in the bell, and an email when New Matches is on.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `company-directory`: following companies and notices about their new jobs.

## Impact

New table `company_follows` (migration `a9c4e2f7b1d8`), three endpoints and a
`followed` parameter on `GET /companies`. The `jobs` service sends the notices
and now needs `WEB_URL`, `SES_FROM_EMAIL` and `AWS_REGION`. No new outbound
destination or dependency.
