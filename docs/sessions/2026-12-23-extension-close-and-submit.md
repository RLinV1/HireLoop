# 2026-12-23: submitted tabs close, and the icon can be closed

- Raymond submitted an Auto Apply job. The server recorded it, but the tab stayed open and the sidebar still said 1.
- Nothing closed a submitted tab: `queue.closeApplied` now does, after four seconds so the confirmation can be read.
- The sidebar only read its count again after a change made in the same tab. It now also does so on a page change and on return to the tab.
- The X stores `"closed"` for the tab in `pagePanels`. The check that lets a framed panel talk to the worker tested only that the tab had an entry, so it now needs a boolean (`holdsPagePanel`).
- Not tested on a real employer's form: a person has to press Submit there.
