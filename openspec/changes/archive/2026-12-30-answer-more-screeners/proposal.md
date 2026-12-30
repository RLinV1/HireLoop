# Answer more screening questions

## Why

The Screener Facts on My Profile were saved but the extension never read them, so a person who pressed None of These Apply still found "Do you have a relative that works for us?" empty. Forms also ask about being fired, outside work and criminal convictions, which HireLoop had no field for. A decline worded "Not Specified" was not recognized, and a Workday list that opened slowly left "Are you at least 18?" empty.

## What Changes

- The extension fills screening questions from the saved Screener Facts, and only from them.
- Three new facts: asked to leave a job, outside work, criminal record (fraud and tax fraud included).
- A saved Yes is marked to check. A saved criminal record Yes is left to the person.
- "Not Specified" counts as declining. A list with no way to decline says so.
- A list button waits up to about three seconds longer for its options.

## Impact

`extension/src/content/` (matcher, fill, options, profile), the answers schema and My Profile. No migration: the answers are stored as JSON.
