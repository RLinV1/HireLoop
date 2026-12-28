# No "Did You Apply?" with the extension

- **Change:** `askIfApplied` (`frontend/src/lib/ask-if-applied.ts`) decides from the extension's own answer. The three places that ask use it through `useStartApplying`'s `start`.
- **By hand:** I Already Applied in a job's ⋯ still opens the dialog.
- **Limit:** a submit the extension does not see leaves the job In Progress until the person marks it.
- **Checked:** unit test, type check of the changed files, ESLint and Prettier. Not clicked through in a browser.
