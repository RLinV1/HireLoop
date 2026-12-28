# A full disk stopped the live site's deploys

- **What happened:** the deploy of `fb28c34b` failed at the image pull with "no space left on device". Docker's 40 GB disk was 98% full with about 45 old versions. The site kept running the version before.
- **Why:** the cleanup kept 7 days of images and ran only after a deploy that worked.
- **Fix:** both `deploy.sh` scripts clear images no container uses before the pull. The running version is never cleared.
- **Rollback:** the version just before is still on the disk after a deploy. An older one is pulled from the registry.
