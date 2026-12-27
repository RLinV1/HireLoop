# The desktop app signs in with Google, LinkedIn and GitHub (2026-12-26)

**Asked:** Raymond wants these ways to sign in to work in the apps themselves,
one pull request per part. This is the Windows, Mac and Linux part, the last.

**Changed:** a provider button in the app opens the website's Connect page in
the browser, and Connect signs in the app's own window (`docs/auth.md`).

**Decisions:** the app still holds no token: the website's server makes the
trade at `/app-session`. A browser signed out of HireLoop shows its own sign-in
page first, so the person picks the provider there once more. `/app-session`
takes a verifier only from Electron, since anyone could otherwise mail a link
that signs a browser in to their own account.

**Left:** no real provider sign-in was tried, and nobody has pressed a
`hireloop://` link with the installed app on a real computer.
