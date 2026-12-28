# One way to sign the extension in

## Why

Raymond signed in on the website, the page said "Connected", and the panel still showed its sign-in form. The panel redrew only when the saved email changed, and Chrome's side panel did not listen at all. The form also offered three ways in, two of which opened the same page.

## What Changes

- The panel opens up as soon as the website signs it in.
- On the live server, Connect opens the website's sign-in in the same press, and the panel shows only Sign In on the Website.
- On any other server the panel asks only for that server's email and password. No Google button, and no trip to the live site.

## Impact

- `extension/src/popup/`, `extension/src/background.js`
