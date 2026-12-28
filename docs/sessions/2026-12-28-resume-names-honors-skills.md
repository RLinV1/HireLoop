# Lowercase company names, Dean's List and more skills are read from a resume

- Checked HireLoop's own parser against three real resumes, line by line, and fixed what it lost: a company such as "iBright Consulting" joined the job above it, "Dean's List" between bars was dropped, a certification's code was saved as its issuer, and nine common tools were not in the skills catalog.

**Decided:** a lowercase name starts a job only with a capital second letter and a place after a gap, so a wrapped bullet that opens with "iOS app" stays a bullet.

**Left:** "eBay" with no place on its line is still missed. "Microsoft Office Suite: Excel" under another label is not read as Excel. "Honors B.S." is saved as "B.S.". The catalog's new names also count in the ATS score, so a posting from OpenAI shows "OpenAI" as a keyword.
