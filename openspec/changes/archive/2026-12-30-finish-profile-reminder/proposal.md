# Home reminds users to finish their profile

## Why

HireLoop fills applications from the profile, so a missing phone number or work authorization answer leaves fields empty on every one. Nothing on Home said the profile was unfinished.

## What Changes

- Home shows a reminder at its top while a basic is missing, with Finish, Remind Me Later (3 days) and Never Show.
- Home's profile card says Unfinished, with how many things are left and links to add them.

## Impact

`frontend/src/app/(seeker)/home/`. One cookie, set only when the user hides the reminder. No API change and no migration.
