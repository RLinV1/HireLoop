# 2026-12-16: Auto Apply's queue tabs keep to their job

Raymond: "Keep working on auditing and fixing any problems with hireloop", "Fix or improve anything and open prs".

## What we found

- `queue.filled` took one report per tab, so the last frame to report set the tab's state. A careers page's own small form could turn a tab Ready after the embedded hiring form had reported Needs you.
- `queue.loaded` filled any page an open queue tab loaded. With Auto Apply's `https://*/*`, following a link from a queue tab put the applicant's details into another site's form.
- `clearSession` left `queueTabs` and `queueClosed` behind, so the next person to sign in had the earlier person's tabs refilled with their data and saw their closed jobs.

## What changed

- Each frame's counts are kept on the tab under `frames` (Chrome's frame id); the state comes from their sum. A page the tab fills afresh clears them.
- A queue tab keeps `sites`: its form's site, the first page it lands on, and any hiring system's site it reaches. Other pages are not filled. A site is the host's last two labels, or three under `co.uk`-style names; no public suffix list.
- `clearSession` clears both keys and the tabs' badges.

## Left for later

- A queue tab that moves to a site it may not fill keeps its last mark; it does not change to Needs you.

## Checked

- `npm test` (284 pass) and `npm run lint` in `extension/`. With the source changes taken out, four of the five new tests fail.
