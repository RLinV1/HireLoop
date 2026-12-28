# Lowercase company names, Dean's List and more skills are read from a resume

## Why

Three real resumes showed what the reading still lost: a company whose name starts lowercase joined the job above it, "Dean's List" between bars was dropped, a certification's own code was saved as its issuer, and common tools were missing from the skills catalog.

## What Changes

- A line such as "iBright Consulting  Brooklyn, NY" starts its own job.
- "Dean's List 4x" between bars on a school's line is saved as its honors.
- "GIAC Security Essentials, GSEC" keeps its code in the name, with GIAC as the issuer.
- The skills catalog gains ChatGPT, OpenAI, Codex, Gemini, AI agents, Quarkus, DataGrip, SonarQube and MinIO.
- Two skills with a full stop typed for the comma ("MongoDB. Visual Studio") are read as two.

## Impact

- `backend/app/utils/resume_parser.py`, `backend/app/services/bank_import.py`, `backend/app/models/dto.py`, `backend/data/skills.txt`
- The ATS score and missing skills use the same catalog, so they now find these names in job postings too.
