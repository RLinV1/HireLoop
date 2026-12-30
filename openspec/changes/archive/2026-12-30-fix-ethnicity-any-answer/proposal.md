# Answer an ethnicity question for every saved answer

## Why

Raymond's screenshot showed "I identify my ethnicity as, Select all that apply" left empty with a red outline. Two causes: when a form keeps the "Select all that apply" hint with the boxes, the extension read the hint as the question; and a saved "decline" on a form with no such option was flagged even on an optional question. Raymond's call: it is up to each user what they save, and the fill respects it.

## What Changes

- A hint such as "Select all that apply" is never taken as the whole question: the words above it are read too.
- A saved decline with no such option leaves an optional question blank and unmarked. A required one still needs the user.
- Two or More Races with no such option stays with the user.

## Impact

Extension only (`scan.js`, `fill.js`).
