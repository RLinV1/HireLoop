## Why

CVE-2026-150312 was published against pypdf 6.21.4, which the backend uses
to read uploaded resumes, and the required Python audit failed on every pull
request again. pypdf 7.2.0 fixes it.

## What Changes

- pypdf 7.4.1 in the lock, `>=7.2.0,<7.4.2` in `pyproject.toml`. 7.4.2
  changed the layout-mode text state `services/pdf_spaces.py` reads, and
  `tests/test_pdf_spaces.py` fails on it; 7.2.0 to 7.4.1 pass.
- `backend/CLAUDE.md`: the new hold and how to lift it.

## Capabilities

None: a dependency upgrade with no change in behaviour.

## Impact

- `backend/pyproject.toml`, `backend/uv.lock`, `backend/CLAUDE.md`.
