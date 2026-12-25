# Follow-up suggestions

Issue #328. Home and the Tracker name one quiet application at a time, the
longest wait first.

**Before deploying:** apply migration `e5a1c7d3b896`. It was checked offline
only. The profile and the Tracker both read its columns.

Decisions:
- Quiet means still in Applied, with no event added or dated since it was sent.
- Applications sent over 90 days ago are left out, so old ones do not pile up.
- The note is a fixed text, not AI: it cannot invent anything.
- Copying the note settles the suggestion, as Dismiss does.
- On Home it shares the range switch's row, so Home still fits one screen.
