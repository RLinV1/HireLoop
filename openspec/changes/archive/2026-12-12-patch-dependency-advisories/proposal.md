## Why

`pip-audit` on `backend/uv.lock` reports 65 known advisories in five packages
the API installs: pillow 12.3.0 (42, fixed in 13.0.0), pypdf 6.19.0 (18, fixed
by 6.21.4), certifi, dnspython and opentelemetry-api. Pillow reads uploaded
avatars and pypdf reads uploaded resumes, so both see files a user sends.

## What Changes

- pillow 12.3.0 to 13.0.0, pypdf 6.19.0 to 6.21.4 (held below 7), certifi,
  dnspython and opentelemetry-api to their fixed releases.
- The extension's dev-only `playwright-core` moves to 1.66.0, inside its
  existing range.
- `backend/CLAUDE.md` gains the audit command and the reason pypdf stays on 6.
- Next.js is not changed here; its upgrade is a separate pull request.

## Impact

- `backend/pyproject.toml`, `backend/uv.lock`, `extension/package-lock.json`,
  `backend/CLAUDE.md`. No behavior change is intended.
