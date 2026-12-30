# Loosen the home page's headings

## Why

The home page looked cramped. Its large headings set letters so close that the
gaps between words almost closed ("wholejob", "inone loop"), and the hiring
systems section had far less space around it than every other section.

## What Changes

- Marketing headings, the hero loop's lines, the feature panels' names and the
  reviews use looser letter and word spacing, and slightly taller lines.
- The hiring systems section gets the same space above and below as its
  neighbours, and more room between its names.

## Impact

- Affected specs: landing-page
- Affected code: `frontend/src/app/(landing)`. The type scale is shared, so the
  other marketing pages and the sign-in card's heading loosen too.
