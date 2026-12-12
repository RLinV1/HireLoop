# Tasks

## 1. API

- [x] 1.1 `pick_resume` (tailored, starred, newest upload, built) and `page_url_candidates` in `services/autofill.py`, with unit tests
- [x] 1.2 `resume_rows`, `posting_for_page`, `upload_path` in `queries/autofill.py`
- [x] 1.3 `GET /autofill/resumes`, `GET /autofill/resumes/{kind}/{id}/file`, `POST /autofill/ats-score`; `/autofill/me` uses the new pick
- [x] 1.4 Database tests (`tests/test_autofill_resumes.py`); route listed in `tests/test_model_sizes.py`

## 2. Extension

- [x] 2.1 Service worker: resume list, per-tab choice in session storage, file by kind, ATS score with the page address from Chrome
- [x] 2.2 Panel "Resume and ATS score" box; the switch re-attaches the file
- [x] 2.3 Popup scores the tab's resume
- [x] 2.4 Unit tests (`test/resume-panel.test.js`) and the Chromium run (`npm run test:browser`)

## 3. Docs

- [x] 3.1 `docs/extension-resume.md`, `docs/ats_score.md`, `extension/README.md`, root `CLAUDE.md` doc list, session note
