# Coverage tool advisories (2026-12-25)

- **What:** c8 (added in #408) brought glob 13 and minimatch 10 through
  test-exclude, which opened Dependabot alerts 59 to 64 in `extension/` and
  `desktop/`. Both folders now override them to glob 15 and minimatch 11.
- **Why an override:** c8 12 and test-exclude 8 are the newest releases, and
  test-exclude asks for the older majors, so no plain update exists.
- **Checked:** `npm audit` finds nothing in either folder, and c8 still lists
  files that no test loads.
- **Left:** Pillow's alert 1 has no fixed release and stays open.
- **Pick up:** drop the overrides once `npm audit` is clean without them.
