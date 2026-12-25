# US towns named like cities abroad (#334)

## Changed

`location_resolver.py`: "Liverpool, New York, USA" now gives New York only.

## Decisions

- A segment naming the USA drops the cities abroad from its readings. A city of a million people or more stays when the segment also names another US city, so the list "London, Berlin, New York, USA" keeps all three.
- Without "USA", a US state takes in a town known only abroad, under a million people. Bigger names keep the list reading ("London, New York"), as "Perth, WA" already did.
- Only names written before the USA are settled by it ("US, London" is two places), and a name that is itself a country, state or region stays ("Mexico, USA").
- Accepted miss: "Helsinki, New York" and "Frankfurt, New York" (cities under a million, no separator that says it is a list) read as New York only.
- Only the USA settles a segment. Other countries all file under `ZZ`, and dropping cities for them would lose US places from mixed lists.

## Stored rows

No migration. Each import re-reads every listing in the feed and rewrites its places and label. Jobs no longer in the feed, or whose location came only from their page, keep the old rows.
