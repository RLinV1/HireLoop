# Sign-up email confirmation is opt-in

- Raymond asked for confirmation to be off unless `.env` turns it on. The
  Compose stack and the example file now default to `AUTH_AUTOCONFIRM=true`.
- The live site runs the same base Compose file, so the AWS and Google Cloud
  host files default the setting to `false`. A new `.env` copied from the
  example says `true`, so both cloud guides say to change it.
- An existing `.env` keeps its own value. Nothing changes on a running install.
- Checked on 2026-12-22: all three Compose configurations with the setting
  unset, and `selfhost/smoke_test.py` with confirmation on (17 of 17). The run
  with confirmation off is the one the pull request reports from 2026-12-19.
