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
- The extension read "authorized to work for any employer without restriction"
  as plain work authorization, so someone who needs sponsorship got a Yes. It
  now takes both answers (`ANY_EMPLOYER` in `matcher.js`).

## Checked, no change needed

- The local model wrote a letter in 40 s (27 s of it loading) and tailored a
  resume in 13 s. The letter's fact check caught a made-up "Senior".
- On a real Ashby form, with every send blocked, the extension filled 6 of 8
  answers and attached the resume tailored for that job.

## Left

- The daily digest still ignores Job Preferences apart from hidden sites.
- `form-safety.test.js` takes over 100 s on this Windows machine; CI runs it.
