# 2026-12-30: Remove unused files

What changed: removed five starter SVGs in `frontend/public/`, `backend/app/scripts/engine_min_app.txt`, four unused glyphs and `SoonChip`. Updated zod and semver in the website's lockfile (`npm audit`).

Decisions: the archived Home and Auto Apply sections stay, as `frontend/docs/screens.md` says. The reading-set scripts stay: they made committed test data.

Left, found but not removed:

- The website's mode for WorkIt's own desktop window (`frontend/src/lib/workit-app.ts`, `workit-app-server.ts`, `components/workit-app.tsx`, `app/dev/app-host/`). No HireLoop app sends its `WorkItAutoApply` token.
- The `rules_tokens` and `rules_fetches` tables. Nothing writes the first since 2026-12-27; dropping them needs a migration.
- `answerIcon` and `ANSWER_GROUP_ICON` in the website's icons.
