# 2026-12-31: one daily cap for every Gmail notice

## What changed

- `gmail.notify` takes one `GMAIL_NOTICE` from the daily cap before it sends from the user's own Gmail. `POST .../gmail/notify` already took it, so it passes `counted=True` and is not counted twice. The server-sender path keeps its own `SERVER_NOTICE` cap.
- `finish failed` reads the stage first and emails only on a move into needs_you, as `fill` does.

## Decisions

- The 2026-12-31 audit also flagged that turning off Suggest Stage Changes leaves Fill Verification Codes on. That is on purpose: they are two separate switches (`test_patch_needs_permission_and_touches_one_switch`). Left as is.

## Pick up

`tests/test_gmail.py`: `test_finish_and_fill_emails_take_from_the_same_cap`, `test_finish_and_fill_schedule_the_right_notices`.
