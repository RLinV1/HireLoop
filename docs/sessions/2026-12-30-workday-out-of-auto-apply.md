# Workday left out of Auto Apply

- **Asked:** no Workday in Auto Apply yet, since it can't sign in, press emailed links and so on by itself.
- **Done:** `NOT_YET` in `backend/app/auto_apply/hosts.py` holds `workday`. The Auto Apply button, matches, batches, queueing and the extension's next job all read it. A Workday job queued earlier shows Apply Yourself in Up Next.
- **Why not the admins' off switch:** it also stops the extension's own Fill on Workday, which people use.
- **To bring it back:** take `workday` out of `NOT_YET` and put the Workday words back in Settings and on the home page.
