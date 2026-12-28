# Workday picks that show late, skills under a longer name, and Autofill with Resume

## Why

On Cerity Partners' Workday (2026-12-27) a school and a major were picked, but Workday showed them after more than 0.8 seconds. The extension then searched again and marked both "No option clearly matches". It also skipped "Apache Cassandra" for the saved skill "Cassandra", and left the resume out of the Autofill with Resume step.

## What Changes

- A pick has up to 4 seconds to show, and a box that already holds an answer is never searched again.
- A skill also matches the same product's fuller name: "Apache Cassandra", "Amazon Web Services (AWS)", "React.js", "Node JS".
- Workday's Autofill with Resume step gets the resume.

## Impact

- `extension/src/content/workday.js`, `scan.js`, `matcher.js`.
