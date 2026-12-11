# Proposal

## Why

After PR #39 the Release workflow failed with "The template is not valid ...
Error reading JToken from JsonReader": GitHub evaluated `fromJSON()` on the
empty release pull request output while building the merge step's env.

## What Changes

- The merge step gets the raw JSON in `PR_JSON` and reads the number and title
  with `jq`, so an empty output no longer breaks the run.
- Checked with actionlint.

Pull request: `fix(release): read the release pull request with jq`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The `releases` spec is unchanged; this makes the workflow meet it.

## Impact

- `.github/workflows/release.yml` only.
