## Why

"Liverpool, New York, USA" was read as two places, Great Britain and New York State, so the job matched a UK filter (issue #334). "New York" is a city too, and it was not let qualify a town it has no record of.

## What Changes

- A state whose name is also a city qualifies a town before it that the data knows only abroad, unless that town has a million people or more ("London, New York" stays two places).
- A location that names the USA is never read as a city abroad.

## Impact

`backend/app/services/location_resolver.py` and its tests. No API change, no migration. The next import re-reads every listing in the feed and corrects its stored places.
