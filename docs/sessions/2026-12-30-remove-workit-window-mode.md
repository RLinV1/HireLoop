# 2026-12-30: Remove the mode for WorkIt's desktop window

What changed: the website no longer looks for WorkIt's `WorkItAutoApply` user agent. The mode, its messages to that app, `/dev/app-host` and their tests are gone.

Decisions: no HireLoop app sends that user agent (checked in `desktop/`, `android/` and `ios/`), so nothing changes for a user. `app-session` stays: it is a separate sign-in hand-over.

Left: many comments in `components/` and `shared-ui/` still say a part is shared with "HireLoop Auto Apply's window".
