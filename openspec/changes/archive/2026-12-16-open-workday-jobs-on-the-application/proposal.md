## Why

Auto Apply opened a Workday posting on its job description, not on its application, so nothing was filled. A Workday posting that no longer exists was not reported as closed. On a Workday application page, the extension read the page's header, which draws first, before Workday had drawn the application itself.

## What Changes

- Auto Apply opens a Workday posting on its application, at `/apply/applyManually`. A locale or query in the address stays. An address already inside the application is left alone.
- A Workday posting whose own address shows the page "The page you are looking for doesn't exist" is reported closed. Other Workday pages are not.
- On a Workday application page the extension waits up to 30 seconds for Workday to draw the application itself (`drawn` in `workday.js`) before it reads the page.
- The applicant still signs in or presses Create Account. The extension never does. Real Workday pages can show their own security check; HireLoop does not work around it.

## Impact

- `extension/src/queue.js`, `extension/src/content/job.js`, `workday.js` and `main.js`.
- No server change and no new permission.
