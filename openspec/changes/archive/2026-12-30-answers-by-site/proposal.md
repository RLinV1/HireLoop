# Answers for one site live in HireLoop

## Why

Two answers for Workday (No to "Have you worked here before?" and Fill In My Skills) were switches in the extension's own Settings, shown only beside a Workday page. They were hard to find, stayed on one browser, and the panel did not say where to change any other answer.

## What Changes

- My Profile > Application Answers has a By Site part with a row for each site. Workday is the first, with both answers.
- The extension reads them from there. Its Settings link to them in place of the switches.
- Each question the panel lists after a fill has an Edit link to the place in HireLoop where its answer is changed.
- Nothing changes until an answer is saved: both stay on, and a switch turned off earlier stays off.

## Impact

`extension/src/` (panel, popup, fill, workday, profile), the answers schema and My Profile. No migration: the answers are stored as JSON.
