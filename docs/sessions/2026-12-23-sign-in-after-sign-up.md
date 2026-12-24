# 2026-12-23: sign in right after sign-up, and a password eye

Raymond asked why sign-up ends on "You Can Sign In Now" when email confirmation is off, and where the eye icon is.

- `signup/actions.ts` signs in with the typed password when the API says no confirmation email was sent. `/login` and sign-up share `lib/password-sign-in.ts`.
- A taken email still answers 201 (no account list to read from the API). The sign-in then fails and the page says to use the existing account's password. On such a stack `/login` already told the two apart, so nothing new is given away.
- `TextField` with `type="password"` draws `PasswordBox`, so a new password box gets the eye by itself.
