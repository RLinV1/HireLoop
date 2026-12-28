# Auto Apply presses Sign In once

- **Change:** `pressSignIn` (`extension/src/content/submit.js`), allowed by `signInPress` (`extension/src/background.js`) only in a queue tab, with Create Accounts for Me on.
- **Why once:** repeated presses with a wrong password can lock an account. `signInPressed` in session storage holds one entry for each site and login. A fill past the sign-in clears it.
- **Not tried** on a real site's sign-in.
