# Phones: a saved swipe never overrides a later change

Issue #349. The deck deals only jobs with no application, so if one has an
application at the next launch, either the swipe had arrived or the user
changed the job elsewhere. Both apps now read it first and leave it alone.

Left: a job queued by the swipe and then taken off the queue on the website has
no application row, which looks the same as a swipe that never arrived, so it
is queued again. Telling them apart needs the server to remember removals.
