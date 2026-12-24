## Why

Each phone app typed the Jobs page's filters, limits and site names by hand. A
change on the website needed two more changes, and the apps fell behind: they
had no Source, Job Site or typed roles and no maximum pay, and they named a
posting's site in other words than the website.

## What Changes

- The Android and iPhone apps draw every filter `GET /app-contract` lists. They keep the last list they read, and ship with a copy.
- That adds Source, Job Site, Other Roles and a maximum pay to the deck's Filters.
- A card names where the posting came from and its site as the website does: "Simplify · Greenhouse".
- `shared/parity-cases.json` holds examples of the rules the apps work out themselves. Android, iPhone and the website run it.

## Impact

`android/`, `ios/`, `shared/`, one website test. No API change and no migration. Filters saved by an older app keep working.
