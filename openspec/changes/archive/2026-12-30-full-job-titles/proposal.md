## Why

When a page has no job heading yet, the extension reads the page title and kept only the part before the first dash. "Software Engineer - December 2026 Graduates" and "Software Engineer" at one company then looked like the same job on the Tracker.

## What Changes

- The title keeps the parts after a dash, except the company's name and words such as Careers.

## Impact

`titleFrom` in the extension. Jobs already tracked keep their short title.
