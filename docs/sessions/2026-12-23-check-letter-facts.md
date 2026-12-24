# Checking local letters and notes for invented facts

## What changed

- A local cover letter and a contact note are checked with
  `backend/app/auto_apply/truth.py`; the screens list what no source holds.
- Review fixes: versions, IPs and long digit runs no longer crash the check;
  K, M, B, "six-month", years in words and "and a half" are read; more ways of
  saying "I did this" are seen; sentences about the company may rest on the
  posting; the letters list checks off the event loop.

## Decisions

- No migration: claims are computed when a letter is read. A pasted posting,
  notes and the base letter are not stored (`docs/cover_letters.md`).
- Words and K, M, B count only for letters and notes. Written answers and the
  answer bank check digits as before.
- No dismiss button.

## What is left

- The database tests run on GitHub only.
- Not tried against the running app or a model, and not seen in a browser.
- Vague amounts ("thousands of users") are not caught.
- Still passes when the posting holds the tool: "I helped the team migrate to
  Kubernetes", "I am an expert in Kafka", years with no ", I" after them.
- Honest lines it may list: "I have not used Kafka yet", "prepares me for the
  Kafka work". The extension shows no such list for a letter it attaches.

## How to pick up

`cd backend && uv run pytest tests/test_truth_check.py tests/test_truth_callers.py tests/test_cover_letters_unit.py tests/test_connections.py`
