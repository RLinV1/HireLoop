# The whole major and the coursework beside a GPA are read

- A Word PDF left two spaces beside "&" in a major, and the parser ended the major there. In a school's entry, a gap beside "&", "and", "of" or "in" is now one space (`_JOINING_GAP_RE` in `backend/app/utils/resume_parser.py`).
- Coursework was read only at a line's start. It is now read after a GPA on the same line too (`_COURSEWORK_AFTER_RE`), up to the next "|".

**Decided:** only a label with a colon counts beside a GPA, so a sentence that says "courses" is not taken for a list. The words match in lowercase only, so the state code "IN" before a date still ends its column.

**Left:** on the same kind of PDF, a job whose heading follows a wrapped bullet can be read as part of the job above it.
