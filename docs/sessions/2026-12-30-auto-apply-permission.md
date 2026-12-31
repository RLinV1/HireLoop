# Auto Apply asks once, then does every step (2026-12-30)

## Decisions (Raymond)

- Submit for Me and Submit Without Review read as the same thing, and creating accounts is part of applying. So Auto Apply does every step, and Submit for Me, on by default, is the only choice about it.
- People must allow it first. Asked how, he picked: ask once, then on. The question says how it works, lists what they allow, and points to Fill Verification Codes From Gmail for sites that email a code.
- A job that can't finish shows a notification in the app.

## What changed

- `auto_apply_settings.agreed_at` (migration `c9d4e7f1a263`). No row is filled in, so Auto Apply stops for current users until they agree.
- The server holds the rule: `next_application` answers null and `/autofill/me` says Submit for me is off without the permission. Installed extensions follow without an update.
- `submit_without_review` stays in the API, always equal to the permission, for installed extensions and apps. Its column is unused.
- `create_account_for_me` is now only the panel's Create Accounts and Sign In for Me, for pages the person fills.
- `app/auto_apply/notices.py` writes one bell notification for each job that stops, and marks it read when the job finishes. The bell reads again when a job's stage moves.

## Left

- Auto Apply still takes no Workday jobs (`NOT_YET` in `hosts.py`).
- Not seen in a real browser or phone. No real job was submitted.
