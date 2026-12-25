# 2026-12-24: The daily digest follows Job Preferences

**Changed:** `build_digest` (`backend/app/services/job_alerts.py`) picks its
matches through `preferred_filters` (`backend/app/routers/jobs.py`), the
filters Home's matches use. Before, only the hidden job sources applied, so the
digest could email a job the Jobs page would not show (issue 325).

**Also fixed:** one applicant's failure ended the daily run for everyone after
them, because the rollback expired the loaded profiles
(`scripts/send_job_alerts.py` now copies what it needs before the loop).

**Decision:** a day with no match inside the preferences sends no digest.

**Left:** Auto Apply's matches (`auto_apply/pipeline.py`) still apply only the
hidden sources and the filters the caller passes.
