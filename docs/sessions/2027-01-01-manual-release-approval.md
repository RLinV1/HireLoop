# Releases wait for Raymond's approval (2027-01-01)

- **Before:** the Release workflow merged and released the pending version every Monday.
- **Now:** the Monday run only runs the release pull request's checks. Raymond approves by running the Release workflow from the Actions tab, which merges and releases.
- **Decision:** a run by hand is the approval, not a GitHub environment with a required reviewer. A run waiting for a reviewer holds the workflow's `release` concurrency group, so pushes to `main` would stop updating the release pull request until someone answered.

## Left

- Nothing tells Raymond that a release is ready: the Monday run leaves a notice on its own page only.
- The Monday path has not run on GitHub yet; the first one is 2027-01-04.
