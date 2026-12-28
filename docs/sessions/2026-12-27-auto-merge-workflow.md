# Auto-merge on by default

- `auto-merge.yml` turns on squash auto-merge for the pull requests Raymond opens, and for nobody else's: his call. GitHub has no setting for this.
- It uses the secret `AUTO_MERGE_TOKEN`, not `GITHUB_TOKEN`: a merge made with that one starts no CI on `main`, so nothing would deploy.
- It never checks out or runs a pull request's code, and skips forks, other authors, drafts and the release pull request.
- Left: Raymond creates the token and saves it (`docs/ci.md`, "Auto-merge"). Until then the job only leaves a notice.
