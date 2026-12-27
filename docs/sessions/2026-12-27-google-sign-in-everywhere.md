# Google sign-in: Settings and the extension

- Raymond turned on Google sign-in for the live site today. The invite list still applies to it.
- Settings now knows when a Google account has set a password. GoTrue has no flag for it, so `password_set` in the user's metadata records it (`frontend/src/lib/has-password.ts`). A password set before this change still shows "Not set" until it is set again.
- Connecting a Google account with another email needed `GOTRUE_SECURITY_MANUAL_LINKING_ENABLED`, which the stack never set.
- The extension shows Continue with Google where the server has it. It opens the website, since only the website can take Google's answer.
- Not tried with a real Google account: that needs a person.
