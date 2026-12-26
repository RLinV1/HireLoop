# Phones: say when saved swipes were sent

Issue #348. The deck uses its existing message (Android's snackbar, the
iPhone's toast), so no new screen part. It counts only swipes the server took.

Left: once #349 merges, a swipe the server already had is no longer sent, so it
should no longer be counted either.
