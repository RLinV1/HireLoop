# Workday jobs read badly from the resume

- **Done:** with Replace What the Site Filled In on, a Work Experience panel that matches no saved job becomes the next saved job without a panel (Raymond's report, 2026-12-31: "IntelHawk - Software Developer" at Clearwater Analytics stayed).
- **Cause:** HireLoop replaced a panel only when its company matched a saved job. Workday had put the employer in the title and another employer in the company box.
- **Decided:** overwrite wins over anything Workday put in a job panel (Raymond's call, 2026-12-31). This reverses the 2026-12-30 rule that an unmatched job panel stays. A panel the person typed in still stays, and so do unmatched schools and websites.
- **Risk:** a real job that Workday read from the resume but that is not saved in HireLoop is replaced while a saved job has no panel. Each box is marked to check and names what was there.
- **Open:** checked on the mock Workday page only. HireLoop never presses Delete, so a panel left over once every saved job has one stays.
