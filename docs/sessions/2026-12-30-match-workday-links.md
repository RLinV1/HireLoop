# Workday jobs are recognised in any form of their link

- Raymond saw Add to Tracker on an M&T Bank job the Jobs page lists. The list had `/campus/job/...`; Workday opens the same job at `/en-US/Campus/job/...` and `.../apply/...`.
- `workday_job` in `backend/app/queries/applications.py` names a job by host, career site and id. The panel's check, saving by link, tracking and the feed import all use it.
- The site stays part of the name, and so does a `-1` after the id: the same opening on two of a company's sites still counts as two jobs, so the wrong one is never marked applied.
- The panel's title no longer starts with `XMLNAME`.

**Left:** other hiring systems (Oracle, iCIMS and others) still match by address only, apart from Greenhouse and Eightfold.
