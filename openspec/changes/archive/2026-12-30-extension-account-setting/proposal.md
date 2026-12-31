# Create accounts and sign in from the extension's own setting

## Why

The choice to let HireLoop press Create Account was only on the website, and Sign In was pressed only in tabs Auto Apply opened. A person who pressed Fill on a sign-in form still had to press Sign In.

## What Changes

- The panel's Settings has **Create Accounts and Sign In for Me**. It is the website's Create Accounts for Me setting, kept on the server.
- Sign In is pressed in any tab where the person pressed Fill, with the same guards as before.
- On Workday, HireLoop is ready to fill the next page before it presses, so a page that loads right after the press is filled.

## Impact

No API change and no migration. The privacy policy, the terms and the store listing say the new rule.
