# A count-only read of the Auto Apply queue

Issue #358. `GET /applicants/{id}/applications/counts` counts the queued and
needs-you applications in the database. The desktop tray's
`GET /api/auto-apply-counts` and the sidebar's Auto Apply number both used to
load every queued application with its posting only to count them; now both
read this. The tray's answer keeps its shape.

Left: nothing.
