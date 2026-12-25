# Onboarding asked for a resume again after a reload (issue #333)

## What changed

The resume step opens on the account's newest resume, with Replace Resume. "Yes, I have one" is kept in the onboarding draft.

## Decisions

- The server page reads the resume lists, not browser storage: it also covers a new tab or a later sign-in, and the first paint needs no storage.
- The upload answer is only in the tab, so the resume step stays invisible until the draft is read, to avoid a flash of the question.
- A picked file and its unsaved reading are lost on reload. Nothing was saved, so the step opens on the upload again.

## Left

Not tried in a running app.
