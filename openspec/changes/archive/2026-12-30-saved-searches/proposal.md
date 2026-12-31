## Why

The address bar was the only way to keep a set of filters (issue 576).

## What Changes

- A Saved Searches button in the filter row lists, saves, replaces and deletes named sets of filters
- The API keeps up to 30 for each applicant

## Impact

New table `saved_searches` (migration `c63f9e1a4b70`, row-level security on, no policies), three routes, the Jobs page's filter row. Port sync: the phones have no filter row; Windows and Mac show the website.
