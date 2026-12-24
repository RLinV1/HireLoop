# 2026-12-24: the new user path

A made-up new user went through the running app: sign-up, onboarding, resume,
Home, Jobs, search, Tracker, Experiences and Profile.

## Found and fixed

- A reload during onboarding lost every answer. They now live in a session
  store that sign-out clears (`onboarding/applicant/draft.ts`).
- The first resume was "read by rules only". `.env.example` shipped
  `RESUME_MODEL_WAIT_SCALE=1` from 2026-12-10 to 2026-12-12, and at 1 the
  reading gave up after 10 s, which also cancelled the model's load, so it
  never loaded. A 1 now counts as unset for the stack's Ollama.
- Home's Top Matches ignored the saved Job Preferences. The tile and View All
  now open the same list.
- Cover letters printed the sign-in email though the resume had filled a
  contact email (`services/identity.py`).
