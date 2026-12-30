# Suggest the home address, each box narrowing the others

## Why

The Address boxes on My Profile were plain text. A wrong ZIP, city or county saved there goes into every application the extension fills. Raymond asked for them to complete to the right answer, with the ZIP as the most specific: once it is chosen, the street, city and county offered are the ones in it.

## What Changes

- Street Address, City, ZIP and County suggest as the user types. Each offers only what fits the other boxes, and a pick fills the others in.
- A whole US ZIP, typed or picked, fills City and County.
- ZIPs, cities and counties come from a GeoNames list in the repo. Streets come from the US Census Bureau's free lookup, sent from the API, with `ADDRESS_LOOKUP=0` to turn it off.
- Anything typed can still be saved.

## Impact

Backend (`POST /places/address`, `data/zips.tsv`, no migration), website, privacy page, self-hosting settings. The phone and desktop apps show the website's page.
