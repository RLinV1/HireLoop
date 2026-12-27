## Why

The website's role lists followed a fixed order that put a long run of
engineering roles first, so people in other fields had to scroll past them. The
phone apps already sorted by open postings, so the two did not match
(RLinV1/HireLoop#429, part 4).

## What Changes

- The API lists Software Engineer first, then the other roles by their number
  of open postings, most first. Roles with equal counts go A to Z.
- The phone apps keep the API's order and no longer sort roles themselves.

## Capabilities

### New Capabilities

- `role-lists`: the order of roles wherever the website and the apps list them.

### Modified Capabilities

## Impact

`GET /jobs/facets` and `GET /jobs/roles` return roles in a new order; their
fields are the same. No database change. The desktop app shows the website, so
it follows.
