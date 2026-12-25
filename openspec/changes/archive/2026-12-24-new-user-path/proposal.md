# New user path

## Why

Walking the app as a new user found four breaks. Reloading during onboarding
lost every answer. The first resume was read by rules, not by the local model,
on stacks whose `.env` holds the first template's `RESUME_MODEL_WAIT_SCALE=1`:
the 10 s wait ended before the model had loaded. Home's Top Matches ignored the
preferences just picked, so someone after full-time software jobs saw
internships at a steel company first. Cover
letters printed the sign-in email, not the contact email her resume gave.

## What changes

- Onboarding keeps its answers in the tab until they are saved or the user signs out. Work permission answers are never kept in the browser.
- Its location and link boxes start with what the profile holds.
- A wait scale of 1 counts as unset for the stack's Ollama.
- Home's matches are the ones the saved Job Preferences keep, by the Jobs page's own filters. The Excellent Matches tile and View All open the Jobs page under them.
- Emptying a location or link box in onboarding clears it on the profile.
- Cover letters print the contact email, else the sign-in one.
- "Authorized to work for any employer without restriction" is answered No for someone who needs sponsorship, not Yes.
