# The phone apps sign in through the website (2026-12-26)

**Asked:** Raymond wants Google, LinkedIn and GitHub to sign in to the apps
themselves, one pull request per part. This is the phones' part.

**Changed:** Sign In on the Website on Android (the phone's browser and a
`hireloop://signed-in` link) and iPhone (`ASWebAuthenticationSession`). After
it, the Documents and Profile tabs are signed in through `/app-session`, the
hand-over the website already had.

**Decisions:** the password form stays. D28 still holds: a password session
can't be handed to the website, so those tabs keep the website's own sign-in.
Signing out inside a website tab signs the tab back in while the app is signed
in; the app's own Sign out ends both.

**Left:** Windows and Mac. No real provider sign-in was tried, and neither app
was run on a phone: CI builds them and runs the core tests.
