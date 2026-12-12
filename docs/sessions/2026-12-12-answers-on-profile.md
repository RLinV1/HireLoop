# 2026-12-12: Application answers moved to My Profile

## What changed

- Raymond asked to edit the standard application answers on his Profile
  page, not under Auto Apply. Work Authorization, Application Answers and
  Voluntary Self-Identification are now cards on `/profile`, under Contact &
  Links, Job Preferences and Top Skills
  (`frontend/src/app/(seeker)/profile/answer-cards.tsx`,
  `profile-answers.tsx`; the two card components moved from
  `auto-apply/info/` to `profile/`).
- Application Info keeps Answer Bank and Files. Its tab, the desktop page's
  in-app forward and the bare `/auto-apply/info` now open Answer Bank.
- The three old part addresses forward to `/profile#section-<card>`
  (`MOVED_PARTS` in `auto-apply/info/sections.ts`); the card scrolls into
  view once it streams in.
- Application Info's leave guard (`auto-apply/info/unsaved.tsx`) takes a
  `root` and guards My Profile's answer cards too.
- OpenSpec change `move-application-answers-to-profile` (new `profile`
  capability).

## Decisions

- No data model or API change. The extension and the Claude connection read
  the same answers through the same endpoints.
- The answer cards sit below what an employer sees, so the profile still
  opens on the name and links.
- The Answer Bank stays in Application Info: it is the extension's store of
  written answers, not a fact about the user.

## Still open

- The thread "Show resume and ATS score in extension" changes where
  autofill takes resume facts from. It does not touch these cards.

## How to pick up

- `frontend/docs/screens.md` (My Profile, Application Info) and the
  convention in `frontend/CLAUDE.md` describe the split.
