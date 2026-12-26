## Why

The coverage tool c8, added in #408, brings glob 13 and minimatch 10 through test-exclude. Both have known advisories (Dependabot alerts 59 to 64). Dependabot could not update them itself, because test-exclude asks for the older majors.

## What Changes

- The extension and the desktop app override test-exclude's glob to 15.0.14 or newer and minimatch to 11.0.27 or newer, as the desktop app already does for its build tools.

## Impact

- Developer tools only. Nothing the extension or the desktop app ships changes.
