## 1. Which buttons can work

- [x] 1.1 Failing tests, then `lib/sign-in-providers.ts` (settings to two flags, failure message)
- [x] 1.2 `lib/sign-in-providers-server.ts`: read `/auth/v1/settings` with a 2 s limit, keep it 60 s, both on when unreadable
- [x] 1.3 `GET /api/sign-in-providers` for the prerendered marketing pages

## 2. Draw only those buttons

- [x] 2.1 `/login` and `/signup` (`components/auth-alternatives.tsx`): one button, or none with no divider
- [x] 2.2 Marketing sign-up pair (`ProviderGate` in `social-sign-up.tsx`)
- [x] 2.3 Settings > Security rows
- [x] 2.4 The `/login` failure message names the providers shown

## 3. Docs and checks

- [x] 3.1 Update `frontend/docs/auth.md` and `selfhost/supabase/README.md`; add the session note
- [x] 3.2 Run lint, format check, type check and tests in `frontend/`
