# Match an Ashby or Lever form to its job

## Why

Ashby and Lever show a posting at one link and its form at that link plus
`/application` or `/apply`. HireLoop matched links whole, so filling a form
for a saved or queued job added a second job to the Tracker, with no
description, instead of moving the first one to In Progress.

## What Changes

- The link rule drops Ashby's `/application` and Lever's `/apply`, so the two
  links name the same job. Other sites' links are compared as before.

## Impact

- `backend/app/queries/applications.py` (`_bare_link`, `bare_link`), which the
  extension's routes and the feed import share
- Copies added before this fix stay until the user removes them
