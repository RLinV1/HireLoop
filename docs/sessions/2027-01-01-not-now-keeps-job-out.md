# Not Now leaves the job out of the queue (2027-01-01)

- Raymond pressed Not Now and the button still said Queued. The click queued the job and only then asked.
- `useAutoApply` and Add Jobs now ask first and queue after a yes. Add Jobs closes before the question opens, since a click in the question would count as outside that dialog. Its picks stay after Not Now.
- Jobs queued before stay and wait, with the notice over the queue.
- The website's experimental Swipe deck still queues without asking.
- Android and iPhone were not changed: app work waits for Raymond (2026-12-31).
