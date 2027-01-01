## Why

Opening a job you already applied to looks the same as opening a new one, so it is easy to spend time applying twice. Raymond asked for the extension to say so, as Simplify does.

## What Changes

- `POST /autofill/applied` answers the applicant's own application on exactly the job at an address, once applied or later.
- A hiring system's page for such a job gets a small, closable notice in its bottom left corner, and the panel shows the same line.
- The extension sends the address of a hiring system's job page without a press. The privacy policy and store listing say so.

Pull request: `feat(extension): say when a job was already applied to`.

What's New: Already applied. The browser extension now tells you when you open a job you have applied to, with the date and a link to your Tracker.

## Impact

One new API route, no migration, no new permission or host. A server without the route is asked once and the extension stays quiet. The Android, iPhone, Windows and Mac apps do not call the route.
