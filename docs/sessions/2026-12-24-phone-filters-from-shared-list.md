# The phone apps read the website's filters

## Changed

- Android and iPhone draw their Filters, Date Posted chips and card names from `GET /app-contract`. A new choice on the website reaches both with no app change.
- The deck gained Job Site, Other Roles and a maximum pay.
- `shared/parity-cases.json` is run by Android, iPhone and the website.

## Decisions

- `DeckFilters` holds the picks by query name in place of one field per filter, so a new filter needs no code.
- The iPhone's copies are generated Swift files. A bundled resource would need changes in the package and the Xcode project.
- A new kind of filter still needs both apps. Until then they skip it.

## Checked

- Android's core tests (89) and the website's example test ran locally. The Android screens, and all of the iPhone app, are built and tested only in CI.

## Left

- The phones leave out a fact a posting doesn't state. Since #314 the website's cards say "Workplace not listed" in grey.
- `port-sync` has not run on a real website change yet.
