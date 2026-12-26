## Why

On a computer set to dark, sign-up is white and onboarding right after it is dark. Raymond asked for light by default, and for onboarding to match the landing and sign-in pages.

## What Changes

- With no pick, a browser draws the website light. System and Dark stay in the account menu.
- Onboarding stays light whatever the pick.
- Inside HireLoop's phone and desktop apps, no pick still follows the device, as the apps' own screens do.

## Impact

`frontend/src/lib/theme.ts`, the account menu and onboarding. System is now a stored pick. Someone who picked System before had nothing stored, so they see light until they pick it again.
