# Fill uses the answers saved in HireLoop now

## Why

Raymond changed his city from BROOKLYN to Brooklyn on My Profile, and Fill kept BROOKLYN on Workday. A page that was almost filled also took a long time to finish.

## What Changes

- Pressing Fill reads the saved answers from HireLoop each time. It used a copy up to two minutes old.
- A box the site filled with the same words in other capitals takes the saved spelling and is marked to check. Email addresses and links are left alone. What the person typed stays, and Replace What the Site Filled In still turns this off.
- After a search in a Workday list, HireLoop goes on as soon as Workday has picked the answer. It waited for a new list until four seconds had passed.

## Impact

`extension/src/content/` (fill, main, workday). One more request to HireLoop for each press of Fill. No API change and no migration.
