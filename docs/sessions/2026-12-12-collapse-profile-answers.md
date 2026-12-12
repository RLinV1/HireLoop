# 2026-12-12: Profile answer sections open collapsed

Raymond (screenshot of Application Answers): "why not collapsed?", then
"work authorization too".

## What changed
- `application-questions.tsx`: every card opens closed. Work Authorization
  has a chevron action and a "Show and edit your answers" link; the
  self-identification card keeps its eye and privacy line.
- `application-answers.tsx`: `Group` is a disclosure row (name, Answered /
  Not answered from the saved answers, chevron). Fields stay mounted with
  `hidden`, so unsaved picks survive closing and Save sends them. Groups are
  one column of rows now, not the two-column grid.

## Decisions
- Earlier the same day "the work stuff ... collapsed" was read as
  onboarding's resume check (PR #73); that stays. This change is what he
  meant.

## Left
- Not checked in a browser here (the page needs the signed-in stack). Look
  at My Profile after the next stack start.
