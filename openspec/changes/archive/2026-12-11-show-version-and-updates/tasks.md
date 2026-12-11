# Tasks

## 1. Web app

- [x] 1.1 Add `version-compare.ts` with its test; verify `node --experimental-strip-types --test src/lib/version-compare.test.ts` passes
- [x] 1.2 Add `update-check.ts` (12-hour cache, 3-second timeout, `UPDATE_CHECK=off`) and `version-note.tsx`; add a `footer` to the shared account menu; verify `npm run typecheck`, ESLint and Prettier pass
- [x] 1.3 Add `UPDATE_CHECK` to Compose and both `.env.example` files, a `NO-PHONE-HOME.md` line and the `frontend/CLAUDE.md` env row

## 2. Extension

- [x] 2.1 Show `v<manifest version>` in the popup header; verify `npm test` and `npm run lint` pass and a popup screenshot shows "HireLoop v0.1.0"

## 3. Docs

- [x] 3.1 Add "Where people see the version" to `docs/releases.md`
- [x] 3.2 Update the session note `docs/sessions/2026-12-11-releases.md`

## Workflow follow-up

- Archive in the same pull request with `openspec archive show-version-and-updates --yes`.
