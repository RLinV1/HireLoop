## Why

CI on `main` failed on 2026-12-27 because one extension test waited a fixed 20 ms for the panel to open and the runner was slower. Merges deploy by themselves, so a failed run holds back the live site.

## What Changes

- The extension's panel tests wait until the result they check is there, for up to 5 seconds, instead of a fixed 20 ms.
- A fixed wait stays only where a test checks that nothing happened.

## Impact

- Tests and docs only. The extension does not change.
