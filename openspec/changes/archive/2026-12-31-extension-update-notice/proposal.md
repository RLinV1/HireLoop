# Say in the extension when a new version is out

## Why

An extension loaded from the release zip never updates itself, and nothing told the person that a newer one was out. Raymond asked for a notice.

## What Changes

- The website answers `GET /api/extension-version` with the newest released version, from the GitHub check it already makes.
- The side panel asks for it each time it opens and, when it is newer, names both versions with a Get the Update button that opens the Set Up the Extension page.

## Impact

Extension and website. No migration, no new outside call and no new Chrome permission.
