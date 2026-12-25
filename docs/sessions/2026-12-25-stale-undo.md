# Phones: a saved Undo lasts a day

Issue #350. Reading the job again on Undo needs a call that can fail in the
middle of an Undo, so the saved Undo now simply ends a day after the deck last
changed. Unsent swipes have no such limit: they are the user's own choices.

Left: nothing.
