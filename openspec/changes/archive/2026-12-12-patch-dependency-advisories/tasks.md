## 1. Backend

- [x] 1.1 Raise pillow to 13.0.0 and pypdf to 6.21.4 (below 7) in `pyproject.toml`
- [x] 1.2 Upgrade pillow, pypdf, certifi, dnspython and opentelemetry-api in `uv.lock`
- [x] 1.3 `pip-audit` on the new lock reports no known advisories
- [x] 1.4 `uv run pytest` passes against a test Postgres

## 2. Extension

- [x] 2.1 Update `playwright-core` within its range; `npm test` passes

## 3. Docs

- [x] 3.1 Note the audit command and the pypdf hold in `backend/CLAUDE.md`
