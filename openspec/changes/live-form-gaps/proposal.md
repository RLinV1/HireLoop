## Why

Runs of the extension against live application forms
(`extension/test/browser/live-forms.mjs`) showed places where a fill stalls,
asks for the wrong thing or names the wrong reason.

## What Changes

- A Greenhouse list is pressed open after one short wait instead of about
  1.4 seconds. Live, three runs each, page to report: bgeinc 21-23 s to
  18 s, samsungresearchamerica 29 s to 19-20 s, with the same picks.

- A school list is also searched by the short name ("Stony Brook"), falls
  back to its Other entry, and never takes a college for a university.

- Location preference lists are no longer answered with the applicant's
  address.

- Job alert boxes are not filled or counted.

- A statement to certify that names a supervisor is called a consent, not
  "About someone else".

- A long question beside a field keeps its start instead of its last 400
  characters.

- "(required)" in a label marks a field required, as `*` does.

- Paylocity's "Apply with resume" upload, which says it will automatically
  fill out the application, is left alone like other site autofill uploads.
- The live form runs answer a page's blocked fetches locally, still sending
  nothing out.

The Paylocity fill that never reported was not the extension's fault.
Paylocity's own script reloads the page when any fetch fails
(`"Failed to fetch" === t.message && window.location.reload()`), so the test
harness's aborted POSTs reloaded it in the middle of the fill. With those
fetches answered locally the same fill finishes in 7 seconds. No control in
the extension stalled, so no time limit was added.

## Capabilities

### Modified Capabilities

- `extension-autofill`: which fields are filled and how the rest are
  explained.
