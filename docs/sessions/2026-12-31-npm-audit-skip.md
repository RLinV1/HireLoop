# A skip list for the npm audit

- Issue #701: the docs and `ci.yml` disagreed on whether the audits block a
  merge. They do: `main` requires them (the desktop one aside).
- They stay required. Until now npm had no way to let one advisory through; the
  npm audit now takes `SKIP_UNTIL`, like the Python one
  (`docs/ci.md`, "Skipping one advisory for a while"). The list is empty.
- Nothing is left open. To make the audits report only, take them out of the
  `Main checks` ruleset on GitHub.
