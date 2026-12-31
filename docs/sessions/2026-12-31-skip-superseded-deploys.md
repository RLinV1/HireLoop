# 2026-12-31: Fewer deploys when many pull requests merge at once

- **Done:** both deploy workflows skip a commit when a newer CI run on `main` has passed, is running or is waiting (`docs/ci.md`, "Skipped deploys").
- **Why:** 42 merges on 2026-12-30 and 2026-12-31 made 15 deploys. With the check, about 4.
- **Decided (Raymond):** deploys stay automatic. The required reviewer on the `production` environment was turned on and off again the same day: a deploy waiting for approval blocks every newer one.
- **Decided:** no fixed 5-minute wait. GitHub's environment wait timer does not restart on a new commit, and CI's own 9 to 18 minutes already collects the merges.
- **Decided:** compare CI runs, not the tip of `main`, because the weekly release commit starts no CI.
- **Known limit:** if the newer commit then fails CI, nothing deploys until the next green run or a deploy by hand.
- **Left:** the check runs for the first time on the merge after this one's CI; look at the "Is a newer commit on its way?" job after a few quick merges.
