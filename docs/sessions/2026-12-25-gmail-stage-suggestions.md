# Suggested stage changes from Gmail

Issue #329, first step: confirmations and rejections. How it works and why is
in `docs/email_tracker.md`, "What HireLoop reads today".

**Before deploying:** apply migration `c1f7b4e8d295`. It was checked offline
only.

Decisions:
- `gmail.readonly`, since `gmail.metadata` allows no search and no text.
- Rules, not a model: hiring systems send templates, and no email text goes to
  a model.
- The suggestions sit on the Applications Tracker. The Inbox stays hidden.
- The timer runs in the API, which holds the encryption key. Each check is
  claimed in the database, so two API processes never read the same Gmail.

Left: it was tested against a stand-in for Gmail, never a real account.
Wordings the rules don't know are missed silently. Interviews, assessments and
offers are the next step.
