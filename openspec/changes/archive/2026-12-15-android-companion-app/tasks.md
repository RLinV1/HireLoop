## 1. Server

- [x] 1.1 `pass_application` and `remove_skipped` queries, `pass_job` and `unpass_job` steps
- [x] 1.2 `POST` and `DELETE /applicants/{id}/applications/{job_id}/pass`
- [x] 1.3 Tests: the queries' SQL, the steps, the routes (owner only, errors)

## 2. Android app

- [x] 2.1 `core`: API client with token refresh, address check, swipe deck, statistics, card wording
- [x] 2.2 `app`: sign-in, swipe and statistics screens, encrypted session store
- [x] 2.3 Tests: `core` unit tests (API against a mock server, deck, statistics, address, wording)
- [x] 2.4 CI workflow: core tests and the debug APK artifact

## 3. Docs

- [x] 3.1 `android/CLAUDE.md`, `android/README.md`, root `CLAUDE.md`, `README.md`, `CONTRIBUTING.md`, `docs/ci.md`
- [x] 3.2 Session note in `docs/sessions/`
