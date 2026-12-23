## 1. Server

- [x] 1.1 `auto_apply_settings` table with RLS, and `job_applications.ticked_consents` with its cap
- [x] 1.2 Settings read and write, owner only, defaults with no row
- [x] 1.3 `auto_apply` on `GET /autofill/me`
- [x] 1.4 `ticked` on the fill report, kept on the application and listed

## 2. Tests and docs

- [x] 2.1 Postgres tests for defaults, saving, the owner rule, the extension's copy and the ticked boxes
- [x] 2.2 Migration checked offline, `backend/CLAUDE.md`, session note
