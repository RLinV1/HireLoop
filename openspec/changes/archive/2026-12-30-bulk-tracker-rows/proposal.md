## Why

Status and Delete on a selection sent one request for each row, one after another, so 50 rows took 50 round trips (issue 579).

## What Changes

- Two API routes take up to 200 rows: one sets stages, one deletes
- The Tracker uses them, and Undo does too

## Impact

`routers/tracker.py`, the Tracker's selection bar. No migration. The one-row routes stay. Port sync: the phone apps do not change many rows; Windows and Mac show the website.
