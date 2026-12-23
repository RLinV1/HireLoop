# 2026-12-22: pypdf upgrade for CVE-2026-150312

Branch `fix/backend-pypdf-advisory`.

## What changed

- A new advisory, CVE-2026-150312 against pypdf 6.21.4 (fixed in 7.2.0), failed the required Python audit on every pull request, right after the Pillow skip (#217) merged.
- pypdf 7.4.1 in the lock; `pyproject.toml` says `>=7.2.0,<7.4.2`.

## Decisions

- Not 7.4.2: it changed pypdf's layout-mode text state, which `services/pdf_spaces.py` reads, and 5 of 16 tests in `tests/test_pdf_spaces.py` fail on it. 7.2.0, 7.3.0, 7.4.0 and 7.4.1 all pass the PDF tests.

## Left

- Check `pdf_spaces.py` against pypdf 7.4.2 or newer before raising the cap.
