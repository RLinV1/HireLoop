# A full disk stopped the live site's deploys

- **What happened:** the deploy of `fb28c34b` failed at the image pull with "no space left on device". Docker's 40 GB disk was 98% full with about 45 old versions. The site kept running the version before.
- **Why:** the cleanup kept 7 days of images and ran only after a deploy that worked.
- **Fix:** both `deploy.sh` scripts clear images no container uses before the pull. The running version is never cleared.
- **Also:** #502 and #503 merged minutes apart, each with a migration on `f1c6a9e3d852`, so `main` had two Alembic heads. `c5f1a8d3e726` merges them. Each pull request passed alone, since a green check does not rerun when `main` moves.
- **Rollback:** the version just before is still on the disk after a deploy. An older one is pulled from the registry.
