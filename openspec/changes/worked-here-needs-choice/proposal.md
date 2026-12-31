# "Have you worked here before?" waits for the user's choice

## Why

On Workday HireLoop answered No to "Have you worked here before?" for people who had never chosen an answer, and the panel said the No was "as set in HireLoop". The website showed neither option picked while the extension treated that as on. The choices, Yes and No under `Answer No to "Have you worked here before?"`, also read backwards: picking No to say "I have not worked here" told HireLoop to leave the question blank.

## What Changes

- With no saved choice, the question is left blank and listed under Needs You. HireLoop answers No only after the user picks Answer No on My Profile.
- The switch an older panel kept no longer counts for this question. It was on unless turned off, so it does not show a choice.
- The website's choices read Answer No and Leave It for Me. The stored values keep their meaning: `yes` is Answer No.
- Filling in skills stays on until the user picks No, and the website shows Yes picked until then. Showing it saves nothing.

## Impact

`extension/src/` (fill, main, background), My Profile's By Site part. No API change and no migration. Extension 0.18 and 0.19 never read the saved answer, so they keep the old default until they update.
