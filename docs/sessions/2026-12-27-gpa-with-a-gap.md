# A GPA the PDF draws with a gap is read whole

- A Word PDF drew "GPA: 3.45/4.00" as "3." and "45/4.00" with a small gap between. `gapped_words` (`backend/app/services/pdf_spaces.py`) added a space there, so onboarding saved 3.0 with no scale. The rule that never splits a number missed it, because "45/4.00" holds a slash. A gap after a decimal point or beside a slash in a number is now left out.

**Decided:** a year that ends a sentence ("in 2024. 15 members") still gets its space.

**Left:** the same kind of PDF puts two spaces between some words of a major, and the parser ends the field there ("Media &" for "Media & Communication Studies"). Coursework on the GPA's own line is not read either.
