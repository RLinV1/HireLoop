## Why

My Profile's answer cards opened as full forms. Application Answers alone ran
nine groups of questions down the page, and Work Authorization another nine
pickers. Raymond asked for them collapsed by default, opened with a click to
fix an answer.

## What Changes

- Work Authorization starts closed: its heading and "N of M answered" show,
  and a chevron (or "Show and edit your answers") opens the form.
- Application Answers lists its groups (Availability, Start Window,
  Relocation, ...) as rows, each closed, with "Answered" or "Not answered"
  and a chevron. A click opens that group's fields. Unsaved picks are kept
  while a group is closed, and Save still sends them.
- Voluntary Self-Identification keeps its eye button and stays hidden by
  default, as before.

## Capabilities

### Modified Capabilities

- `profile`: the answer cards open collapsed.

## Impact

`frontend/src/app/(seeker)/profile/application-questions.tsx` and
`application-answers.tsx`. No API or schema change.
