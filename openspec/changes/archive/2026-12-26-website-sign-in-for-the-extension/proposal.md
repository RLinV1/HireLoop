## Why

The extension's sign-in form takes only an email and password, so someone who signed up with Google, LinkedIn or GitHub had to set a password first. Raymond asked for those sign-ins to work in the extension and the apps.

## What Changes

- The extension's popup has Sign In on the Website. The website signs the person in, asks them to press Connect, and hands the extension a one-time code.
- The website page can also hand a code to an app through a `hireloop://` link. The apps use it in later pull requests.

## Impact

`/app-sign-in` and two `/apply-app` routes that were unused until now go live. No database change.
