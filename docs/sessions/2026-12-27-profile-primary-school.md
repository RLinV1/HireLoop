# My Profile shows the primary resume's school

- The profile card picked the school with the latest end date from any resume. It now takes the primary resume's latest school first (`shownSchool` in `frontend/src/lib/school-year.ts`), and its class year comes from that same school.

**Decided:** Raymond wants the primary resume to always win. The latest school of all resumes shows only when the primary resume lists none, or no resume is primary. The extension already fills from the primary resume unless another is picked or tailored to the job.

**Left:** job match scores still read the graduation date from every resume (`expected_graduation` in `backend/app/services/matching/bank_input.py`), as they do titles and skills.
