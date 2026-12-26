# The extension signs in through the website (2026-12-26)

**Asked:** Raymond wants Google, LinkedIn and GitHub sign-in to work in the
extension and to sign in to the apps themselves, one pull request per part.

**Changed:** Sign In on the Website in the popup, the reworded Connect page
(`/app-sign-in`), and the `hireloop://` link the apps will use. It reuses the
one-time code routes that were already in the API (`docs/auth.md`).

**Decisions:** the password form stays. The extension still talks only to the
server the user picked and that server's website.

**Left:** Android and iPhone, then Windows and Mac. No real Google, LinkedIn or
GitHub sign-in was tried: the live site has no provider keys yet.
