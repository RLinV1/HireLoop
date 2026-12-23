# 2026-12-23: desktop, caught up with the website

Branch `feat/desktop-website-parity`, stacked on `feat/desktop-linux-build`.
Raymond (Dec 23): "keep workiing to make sure you're up to date with the app".

## Looked through

The website and extension changes since Dec 15 (git log of `frontend/`,
`extension/`, `backend/app/routers`). Most are the website itself, which the
HireLoop tab shows as it is, or the extension. Two reach the app's own
screens: the Tracker folding Saved into In Progress (#150) and the job
card's site name (#201).

## What changed

- Statistics: In progress = in_progress + saved; no Saved row.
- Card: "Posted today · Greenhouse" (`jobSite`, http and https only, as the
  web spec says a posting with no usable link shows no site).

## Tests

- 67 unit, 15 e2e locally; stack test counts In progress with saved.
