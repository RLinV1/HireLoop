# GitHub and LinkedIn sign-in

- /login and /signup can show GitHub beside Google and LinkedIn. The Compose
  stack now takes LinkedIn and GitHub settings (`selfhost/supabase/README.md`).
- All three are off until their keys are set, and each button stays hidden
  until then. The marketing pages keep only Google and LinkedIn, because
  Raymond asked for sign-up and sign-in only.
- Left: the live site needs an app with each provider and its keys in the
  `.env`. No real LinkedIn or GitHub sign-in has been tried yet.
